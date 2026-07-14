import { create } from "zustand";
import type { LogEntry, LogLevel, TrafficPoint, TunnelStatus } from "@/types";
import { uid } from "@/lib/utils";
import { backend, type Metrics } from "@/lib/backend";
import { useProfilesStore } from "@/store/profiles";
import { useSettingsStore } from "@/store/settings";
import { useStreamsStore } from "@/store/streams";

/**
 * Стор туннеля. Управляет подключением через core-бэкенд (Wails) и принимает
 * статус/метрики/логи из событий tunnel:status / tunnel:metrics / tunnel:log.
 */
interface TunnelState {
  status: TunnelStatus;
  connectedAt: number | null;
  /** Текущий RTT (мс). */
  latency: number;
  totalUp: number;
  totalDown: number;
  traffic: TrafficPoint[];
  logs: LogEntry[];
  logFilter: LogLevel | null;

  connect: () => Promise<void>;
  disconnect: () => void;
  toggle: () => void;
  clearLogs: () => void;
  setLogFilter: (level: LogLevel | null) => void;
  pushLog: (level: LogLevel, msg: string) => void;
}

const MAX_TRAFFIC_POINTS = 60;
const MAX_LOGS = 500;

/** Приводит уровень из slog ("INFO"/"DEBUG"/...) к LogLevel. */
function normalizeLevel(level: string): LogLevel {
  const l = level.toLowerCase();
  if (l === "debug" || l === "info" || l === "warn" || l === "error") return l;
  if (l.startsWith("warn")) return "warn";
  if (l.startsWith("err")) return "error";
  return "info";
}

export const useTunnelStore = create<TunnelState>((set, get) => ({
  status: "disconnected",
  connectedAt: null,
  latency: 0,
  totalUp: 0,
  totalDown: 0,
  traffic: [],
  logs: [
    { id: uid("l_"), ts: Date.now(), level: "info", msg: "Готов к подключению. Выберите профиль." },
  ],
  logFilter: null,

  connect: async () => {
    const st = get().status;
    if (st === "connected" || st === "connecting") return;

    const profiles = useProfilesStore.getState();
    const profile = profiles.getById(profiles.activeId);
    if (!profile) {
      get().pushLog("error", "Профиль не выбран.");
      return;
    }
    if (!profile.key.trim()) {
      get().pushLog("error", "У профиля нет ключа подключения.");
      return;
    }

    const settings = useSettingsStore.getState();
    set({ status: "connecting", totalUp: 0, totalDown: 0, traffic: [] });
    get().pushLog("info", "Установка icmp-туннеля...");

    try {
      await backend.connect({
        link: profile.key.trim(),
        socksAddr: `${settings.listenAddr}:${settings.port}`,
        localDns: settings.localDns,
        systemProxy: settings.systemProxy,
        bypassList: settings.bypassList,
        debug: settings.debugLog,
      });
    } catch (e) {
      set({ status: "error" });
      get().pushLog("error", e instanceof Error ? e.message : String(e));
    }
  },

  disconnect: () => {
    backend.disconnect();
    get().pushLog("info", "Остановка туннеля...");
  },

  toggle: () => {
    const s = get().status;
    if (s === "connected" || s === "connecting") get().disconnect();
    else get().connect();
  },

  clearLogs: () => set({ logs: [] }),

  setLogFilter: (logFilter) => set({ logFilter }),

  pushLog: (level, msg) =>
    set((s) => ({
      logs: [...s.logs, { id: uid("l_"), ts: Date.now(), level, msg }].slice(-MAX_LOGS),
    })),
}));

/** Применяет снапшот метрик к стору туннеля. */
function applyMetrics(m: Metrics) {
  const point: TrafficPoint = { ts: Date.now(), up: m.rateUp, down: m.rateDown };
  useTunnelStore.setState((s) => ({
    latency: m.rttMs,
    totalUp: m.totalUp,
    totalDown: m.totalDown,
    traffic: [...s.traffic, point].slice(-MAX_TRAFFIC_POINTS),
  }));
  useStreamsStore.getState().applyMetrics(m.streams);
}

// --- Подписка на события бэкенда (один раз на загрузку модуля) ---
backend.onStatus((status, error) => {
  const store = useTunnelStore.getState();
  if (status === "connected") {
    useTunnelStore.setState({ status, connectedAt: Date.now() });
    store.pushLog("info", "Туннель установлен. Mixed proxy готов.");
  } else if (status === "disconnected") {
    useTunnelStore.setState({ status, connectedAt: null, latency: 0 });
    useStreamsStore.getState().reset();
    store.pushLog("info", "Туннель остановлен.");
  } else if (status === "error") {
    useTunnelStore.setState({ status, connectedAt: null });
    useStreamsStore.getState().reset();
    if (error) store.pushLog("error", error);
  } else {
    useTunnelStore.setState({ status });
  }
});

backend.onMetrics(applyMetrics);

backend.onLog((level, msg) => {
  useTunnelStore.getState().pushLog(normalizeLevel(level), msg);
});
