//go:build linux

package main

import (
	"errors"
	"fmt"
	"net"
	"os"
	"os/exec"
	"syscall"
)

// elevatedMarker помечает уже перезапущенный после setcap процесс, чтобы не
// зациклить re-exec, если capability так и не появилась.
const elevatedMarker = "ICMPTUNNEL_ELEVATED"

// hasRawICMP проверяет, можем ли мы открыть raw ICMP-сокет — то же самое, что
// делает core в icmp.OpenSocket. Успех означает наличие cap_net_raw.
func hasRawICMP() bool {
	c, err := net.ListenPacket("ip4:icmp", "0.0.0.0")
	if err != nil {
		return false
	}
	_ = c.Close()
	return true
}

// setcapPath ищет бинарник setcap в типичных местах (PATH пользователя может
// не содержать /sbin).
func setcapPath() string {
	for _, p := range []string{"/usr/sbin/setcap", "/sbin/setcap", "/usr/bin/setcap", "/bin/setcap"} {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	if p, err := exec.LookPath("setcap"); err == nil {
		return p
	}
	return "setcap"
}

// ensureRawCapable гарантирует наличие cap_net_raw для raw ICMP-сокета. Вызывается
// по нажатию «Подключиться» (а не при старте), чтобы права запрашивались тогда,
// когда они реально нужны.
//
// GUI не запускается под root: если capability нет — через polkit (pkexec)
// однократно вешает file capability на сам бинарник (`setcap cap_net_raw+ep`),
// затем re-exec'ит себя обычным пользователем. Новый процесс наследует cap из
// файла. При успешном re-exec функция НЕ возвращается (процесс заменяется);
// пользователю нужно нажать «Подключиться» ещё раз в перезапущенном окне.
func ensureRawCapable() error {
	if hasRawICMP() {
		return nil
	}

	exe, err := os.Executable()
	if err != nil {
		return fmt.Errorf("не удалось определить путь к бинарнику: %w", err)
	}
	// Внутри AppImage os.Executable() возвращает путь во временном
	// squashfs-маунте (read-only) — setcap туда не запишет.
	// $APPIMAGE указывает на сам .AppImage-файл на диске.
	if appimage := os.Getenv("APPIMAGE"); appimage != "" {
		exe = appimage
	}

	if os.Getenv(elevatedMarker) == "1" {
		return errors.New("cap_net_raw не получен даже после setcap (файловая система без поддержки file caps?)")
	}

	// polkit-диалог: вешаем capability на бинарник.
	cmd := exec.Command("pkexec", setcapPath(), "cap_net_raw+ep", exe)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("не удалось выдать cap_net_raw через pkexec (отклонено или pkexec отсутствует): %w", err)
	}

	// Перезапускаем себя обычным пользователем — теперь бинарник несёт cap_net_raw.
	env := append(os.Environ(), elevatedMarker+"=1")
	if err := syscall.Exec(exe, os.Args, env); err != nil {
		return fmt.Errorf("re-exec после setcap не удался: %w", err)
	}
	return nil // недостижимо при успешном Exec
}
