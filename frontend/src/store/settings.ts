import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ProxySettings, Theme } from "@/types";
import { applyTheme, getSystemTheme } from "@/lib/theme";
import { backend } from "@/lib/backend";

interface SettingsState extends ProxySettings {
  theme: Theme;
  /** Следовать системной теме. */
  followSystemTheme: boolean;

  setPort: (port: number) => void;
  setListenAddr: (addr: string) => void;
  toggleSystemProxy: (v?: boolean) => void;
  toggleAutoConnect: (v?: boolean) => void;
  toggleDebugLog: (v?: boolean) => void;
  toggleLocalDns: (v?: boolean) => void;
  addBypass: (domain: string) => void;
  removeBypass: (domain: string) => void;
  setBypassList: (list: string[]) => void;

  setTheme: (theme: Theme) => void;
  setFollowSystemTheme: (v: boolean) => void;
  /** Применяет текущую тему к DOM. */
  syncThemeToDom: () => void;
}

const DEFAULTS = {
  port: 1080,
  listenAddr: "127.0.0.1",
  // Системный прокси включён по умолчанию (см. правку дизайна №3).
  systemProxy: true,
  autoConnect: false,
  // Паттерны bypass — регулярные выражения (RE2, как на Go-стороне), матчатся
  // по имени хоста без порта.
  bypassList: ["^localhost$", "^127\\.0\\.0\\.1$", "^::1$", "\\.local$"],
  debugLog: false,
  // Локальный DNS: false = резолв на сервере через туннель (socks5h, по умолчанию),
  // true = резолв локально клиентом.
  localDns: false,
  theme: "dark" as Theme,
  followSystemTheme: true,
};

/** Преобразует старый glob-паттерн (`*.local`) в эквивалентный regexp. */
function globToRegex(p: string): string {
  const esc = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return `^${esc}$`;
}

function resolveTheme(s: { theme: Theme; followSystemTheme: boolean }): Theme {
  return s.followSystemTheme ? getSystemTheme() : s.theme;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,

      setPort: (port) => set({ port }),
      setListenAddr: (listenAddr) => set({ listenAddr }),
      toggleSystemProxy: (v) =>
        set((s) => ({ systemProxy: v ?? !s.systemProxy })),
      toggleAutoConnect: (v) =>
        set((s) => ({ autoConnect: v ?? !s.autoConnect })),
      toggleDebugLog: (v) => set((s) => ({ debugLog: v ?? !s.debugLog })),
      toggleLocalDns: (v) => set((s) => ({ localDns: v ?? !s.localDns })),

      addBypass: (domain) => {
        const cur = get().bypassList;
        if (cur.includes(domain)) return;
        const bypassList = [...cur, domain];
        set({ bypassList });
        backend.updateBypassList(bypassList);
      },
      removeBypass: (domain) => {
        const bypassList = get().bypassList.filter((d) => d !== domain);
        set({ bypassList });
        backend.updateBypassList(bypassList);
      },
      setBypassList: (list) => {
        set({ bypassList: list });
        backend.updateBypassList(list);
      },

      setTheme: (theme) => {
        set({ theme, followSystemTheme: false });
        get().syncThemeToDom();
      },
      setFollowSystemTheme: (followSystemTheme) => {
        set({ followSystemTheme });
        get().syncThemeToDom();
      },
      syncThemeToDom: () => applyTheme(resolveTheme(get())),
    }),
    {
      name: "icmptunnel.settings",
      version: 3,
      // v1 хранил glob-маски bypass — конвертируем их в regexp.
      // v3: по умолчанию включаем системный прокси (правка №3) и добавляем localDns.
      migrate: (persisted, version) => {
        const s = persisted as Partial<SettingsState>;
        if (version < 2 && Array.isArray(s.bypassList)) {
          s.bypassList = s.bypassList.map(globToRegex);
        }
        if (version < 3) {
          // Применяем новый дефолт системного прокси для существующих пользователей.
          if (s.systemProxy === undefined) s.systemProxy = true;
          if (s.localDns === undefined) s.localDns = false;
        }
        return s as SettingsState;
      },
      partialize: (s) => ({
        port: s.port,
        listenAddr: s.listenAddr,
        systemProxy: s.systemProxy,
        autoConnect: s.autoConnect,
        bypassList: s.bypassList,
        debugLog: s.debugLog,
        localDns: s.localDns,
        theme: s.theme,
        followSystemTheme: s.followSystemTheme,
      }),
    }
  )
);
