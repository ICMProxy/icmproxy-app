/**
 * Общие доменные типы приложения.
 *
 * Внимание: на данном этапе UI работает на моках, но типы здесь описаны так,
 * чтобы совпасть с будущим реальным бэкендом (Go + Wails bindings или HTTP).
 */

/** Статус туннеля. */
export type TunnelStatus = "disconnected" | "connecting" | "connected" | "error";

/** Уровень лога. */
export type LogLevel = "debug" | "info" | "warn" | "error";

/** Профиль подключения. Ключ — это полная ссылка icmptun://<token>@<server>#<label>,
 *  которая содержит ключи, адрес сервера и метку. */
export interface Profile {
  id: string;
  name: string;
  /** Полная ссылка подключения icmptun://… (источник правды). */
  key: string;
  /** Заметка пользователя. */
  note?: string;
  /** Когда создан/изменён (мс epoch). */
  updatedAt: number;
}

/** Настройки локального прокси и системной интеграции. */
export interface ProxySettings {
  /** Порт локального mixed-прокси. */
  port: number;
  /** Принудительно SOCKS5/HTTP-прокси на указанном интерфейсе. */
  listenAddr: string;
  /** Установить как системный прокси (ОС). */
  systemProxy: boolean;
  /** Автозапуск туннеля при старте приложения. */
  autoConnect: boolean;
  /** Список доменов/хостов, чьи TCP-стримы идут в обход туннеля. */
  bypassList: string[];
  /** DEBUG-логирование ядра (видны per-packet записи). */
  debugLog: boolean;
  /** Резолвить DNS локально клиентом (true) или на сервере через туннель (false, socks5h). */
  localDns: boolean;
}

/** Одна запись лога. */
export interface LogEntry {
  id: string;
  ts: number;
  level: LogLevel;
  msg: string;
}

/** Точка временного ряда (для спарклайна трафика). */
export interface TrafficPoint {
  ts: number;
  /** байт/с */
  up: number;
  down: number;
}

/** Тема оформления. */
export type Theme = "light" | "dark";

/**
 * TCP-стрим через туннель (для экрана «Статистика»).
 * Активные стримы показываются в начале; неактивные (closedAt !== null)
 * переносятся в конец списка и через короткую задержку удаляются.
 */
export interface TcpStream {
  id: string;
  /** Домен или IP:порт цели. */
  target: string;
  /** Активен ли стрим в данный момент. */
  active: boolean;
  /** Время создания (мс epoch). */
  startedAt: number;
  /** Время закрытия (мс epoch) или null, если активен. */
  closedAt: number | null;
  /** Суммарно отправлено байт. */
  totalUp: number;
  /** Суммарно получено байт. */
  totalDown: number;
  /** Текущая скорость отправки (байт/с) — для «живого» индикатора. */
  rateUp: number;
  /** Текущая скорость приёма (байт/с). */
  rateDown: number;
}
