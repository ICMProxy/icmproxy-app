package main

import (
	"context"
	"errors"
	stdruntime "runtime"
	"sync"

	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"

	"ICMPTunnel/pkg/icmptunnel"
	"ICMPTunnel/pkg/keylink"
)

// App — корневая структура, методы которой биндятся во фронтенд (Wails bindings).
// Держит один активный туннель core-библиотеки и пробрасывает его события в JS
// через runtime.EventsEmit.
type App struct {
	ctx context.Context

	mu     sync.Mutex
	cli    *icmptunnel.Client
	cancel context.CancelFunc
}

// NewApp создаёт экземпляр приложения.
func NewApp() *App { return &App{} }

// startup вызывается при старте; контекст сохраняется для runtime-методов.
func (a *App) startup(ctx context.Context) { a.ctx = ctx }

// ---- Биндинги, доступные фронтенду ----

// AppInfo возвращает базовую информацию о сборке.
type AppInfo struct {
	Name    string `json:"name"`
	Version string `json:"version"`
	OS      string `json:"os"`
	Arch    string `json:"arch"`
}

// GetAppInfo — фронтенд может вызвать window.go.main.App.GetAppInfo().
func (a *App) GetAppInfo() AppInfo {
	return AppInfo{
		Name:    "ICMProxy",
		Version: "0.1.0",
		OS:      stdruntime.GOOS,
		Arch:    stdruntime.GOARCH,
	}
}

// LinkInfo — разобранная ссылка подключения для отображения и валидации.
type LinkInfo struct {
	ClientID uint64 `json:"clientId"`
	Server   string `json:"server"`
	Label    string `json:"label"`
}

// ParseLink валидирует и разбирает icmptun://-ссылку (reuse pkg/keylink).
// Возвращает ошибку, если ссылка некорректна.
func (a *App) ParseLink(link string) (LinkInfo, error) {
	id, _, _, server, label, err := keylink.Parse(link)
	if err != nil {
		return LinkInfo{}, err
	}
	return LinkInfo{ClientID: id, Server: server, Label: label}, nil
}

// ConnectConfig — параметры подключения, приходящие из фронтенда.
type ConnectConfig struct {
	Link        string   `json:"link"`
	SocksAddr   string   `json:"socksAddr"`
	LocalDNS    bool     `json:"localDns"`
	SystemProxy bool     `json:"systemProxy"`
	BypassList  []string `json:"bypassList"`
	Debug       bool     `json:"debug"`
}

// StreamDTO — снапшот активного стрима для фронтенда (up = tx, down = rx).
type StreamDTO struct {
	ID        uint16 `json:"id"`
	Target    string `json:"target"`
	StartedAt int64  `json:"startedAt"` // мс epoch
	TotalUp   uint64 `json:"totalUp"`
	TotalDown uint64 `json:"totalDown"`
	RateUp    uint64 `json:"rateUp"`
	RateDown  uint64 `json:"rateDown"`
}

// MetricsDTO — снапшот метрик туннеля для фронтенда.
type MetricsDTO struct {
	Status    string      `json:"status"`
	RTTms     int64       `json:"rttMs"`
	TotalUp   uint64      `json:"totalUp"`
	TotalDown uint64      `json:"totalDown"`
	RateUp    uint64      `json:"rateUp"`
	RateDown  uint64      `json:"rateDown"`
	Streams   []StreamDTO `json:"streams"`
}

func toMetricsDTO(m icmptunnel.Metrics) MetricsDTO {
	dto := MetricsDTO{
		Status:    string(m.Status),
		RTTms:     m.RTT.Milliseconds(),
		TotalUp:   m.TotalTx,
		TotalDown: m.TotalRx,
		RateUp:    m.RateTx,
		RateDown:  m.RateRx,
		Streams:   make([]StreamDTO, 0, len(m.Streams)),
	}
	for _, s := range m.Streams {
		dto.Streams = append(dto.Streams, StreamDTO{
			ID:        s.ID,
			Target:    s.Target,
			StartedAt: s.StartedAt.UnixMilli(),
			TotalUp:   s.TotalTx,
			TotalDown: s.TotalRx,
			RateUp:    s.RateTx,
			RateDown:  s.RateRx,
		})
	}
	return dto
}

// Connect устанавливает туннель по конфигурации. Неблокирующий: туннель крутится
// в отдельной горутине, события (статус/метрики/логи) приходят через
// runtime.EventsEmit. Повторный Connect при активном туннеле — ошибка.
func (a *App) Connect(cfg ConnectConfig) error {
	// Запрашиваем cap_net_raw именно сейчас (по нажатию «Подключиться»), вне
	// мьютекса — pkexec-диалог может блокировать надолго, а на Linux при первом
	// запуске тут происходит re-exec (функция не возвращается).
	if err := ensureRawCapable(); err != nil {
		return err
	}

	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cli != nil {
		return errors.New("туннель уже подключён")
	}

	cli, err := icmptunnel.NewClient(icmptunnel.Config{
		Link:        cfg.Link,
		SocksAddr:   cfg.SocksAddr,
		LocalDNS:    cfg.LocalDNS,
		SystemProxy: cfg.SystemProxy,
		BypassList:  cfg.BypassList,
		Debug:       cfg.Debug,
	})
	if err != nil {
		return err
	}

	cli.OnStatus(func(s icmptunnel.Status, statusErr error) {
		msg := ""
		if statusErr != nil {
			msg = statusErr.Error()
		}
		wruntime.EventsEmit(a.ctx, "tunnel:status", map[string]string{
			"status": string(s),
			"error":  msg,
		})
	})
	cli.OnMetrics(func(m icmptunnel.Metrics) {
		wruntime.EventsEmit(a.ctx, "tunnel:metrics", toMetricsDTO(m))
	})
	cli.OnLog(func(level, msg string) {
		wruntime.EventsEmit(a.ctx, "tunnel:log", map[string]string{
			"level": level,
			"msg":   msg,
		})
	})

	ctx, cancel := context.WithCancel(context.Background())
	a.cli = cli
	a.cancel = cancel
	go func() {
		_ = cli.Run(ctx)
		a.mu.Lock()
		a.cli = nil
		a.cancel = nil
		a.mu.Unlock()
	}()
	return nil
}

// Disconnect инициирует graceful shutdown активного туннеля. Идемпотентен.
// Работает и в состоянии «Подключение…»: отмена контекста прерывает handshake.
func (a *App) Disconnect() {
	a.mu.Lock()
	cli := a.cli
	cancel := a.cancel
	a.mu.Unlock()
	if cancel != nil {
		cancel()
	}
	if cli != nil {
		cli.Stop()
	}
}

// GetStatus возвращает текущий статус туннеля ("disconnected" если не подключён).
func (a *App) GetStatus() string {
	a.mu.Lock()
	cli := a.cli
	a.mu.Unlock()
	if cli == nil {
		return string(icmptunnel.StatusDisconnected)
	}
	return string(cli.GetStatus())
}

// GetMetrics возвращает текущий снапшот метрик (вариант поллинга).
func (a *App) GetMetrics() MetricsDTO {
	a.mu.Lock()
	cli := a.cli
	a.mu.Unlock()
	if cli == nil {
		return MetricsDTO{Status: string(icmptunnel.StatusDisconnected)}
	}
	return toMetricsDTO(cli.GetMetrics())
}

// UpdateBypassList горячо обновляет список regexp-паттернов bypass.
func (a *App) UpdateBypassList(patterns []string) error {
	a.mu.Lock()
	cli := a.cli
	a.mu.Unlock()
	if cli == nil {
		return nil
	}
	return cli.UpdateBypassList(patterns)
}
