import {
  LayoutDashboard,
  Users,
  Settings2,
  ScrollText,
  Shield,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusDot } from "@/components/ui";
import { useTunnelStore } from "@/store/tunnel";
import type { TunnelStatus } from "@/types";

export type Screen = "dashboard" | "profiles" | "stats" | "proxy" | "logs";

const NAV: Array<{ id: Screen; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Обзор", icon: LayoutDashboard },
  { id: "profiles", label: "Профили", icon: Users },
  { id: "stats", label: "Статистика", icon: Activity },
  { id: "proxy", label: "Настройки прокси", icon: Settings2 },
  { id: "logs", label: "Логи", icon: ScrollText },
];

const STATUS_META: Record<
  TunnelStatus,
  { label: string; tone: "ok" | "warn" | "danger" | "muted"; pulse: boolean }
> = {
  connected: { label: "Подключено", tone: "ok", pulse: true },
  connecting: { label: "Подключение…", tone: "warn", pulse: true },
  disconnected: { label: "Отключено", tone: "muted", pulse: false },
  error: { label: "Ошибка", tone: "danger", pulse: true },
};

export function Sidebar({
  active,
  onNavigate,
}: {
  active: Screen;
  onNavigate: (s: Screen) => void;
}) {
  const status = useTunnelStore((s) => s.status);
  const meta = STATUS_META[status];

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-surface">
      {/* Лого / бренд */}
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Shield size={20} />
        </div>
        <div className="leading-tight overflow-hidden">
          <div className="text-sm font-semibold text-fg">ICMProxy</div>
          <div className="text-[11px] text-muted">v0.1.0 · beta</div>
        </div>
      </div>

      {/* Навигация */}
      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV.map(({ id, label, icon: Icon }) => {
          const isActive = id === active;
          return (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-accent/10 text-accent"
                  : "text-muted hover:bg-surface-2 hover:text-fg"
              )}
            >
              <Icon size={18} className="shrink-0" />
              {label}
            </button>
          );
        })}
      </nav>

      {/* Статус внизу */}
      <div className="border-t border-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <StatusDot tone={meta.tone} pulse={meta.pulse} />
          <span className="text-xs font-medium text-fg">{meta.label}</span>
        </div>
      </div>
    </aside>
  );
}
