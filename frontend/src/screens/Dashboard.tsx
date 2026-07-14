import { useEffect, useState } from "react";
import {
  Power,
  ArrowUpRight,
  ArrowDownRight,
  Timer,
  Gauge,
  ChevronRight,
  Plus,
} from "lucide-react";
import { Card, CardHeader, CardTitle, Sparkline, StatusDot } from "@/components/ui";
import { Button } from "@/components/ui";
import { useTunnelStore } from "@/store/tunnel";
import { useProfilesStore } from "@/store/profiles";
import { useSettingsStore } from "@/store/settings";
import { formatBytes, formatDuration, formatRate } from "@/lib/utils";
import { linkServer } from "@/lib/link";
import type { Screen } from "@/components/layout/Sidebar";

export function Dashboard({ onNavigate }: { onNavigate: (s: Screen) => void }) {
  const status = useTunnelStore((s) => s.status);
  const toggle = useTunnelStore((s) => s.toggle);
  const latency = useTunnelStore((s) => s.latency);
  const connectedAt = useTunnelStore((s) => s.connectedAt);
  const totalUp = useTunnelStore((s) => s.totalUp);
  const totalDown = useTunnelStore((s) => s.totalDown);
  const traffic = useTunnelStore((s) => s.traffic);

  const activeProfile = useProfilesStore((s) => s.getById(s.activeId));
  const hasProfiles = useProfilesStore((s) => s.profiles.length > 0);
  const port = useSettingsStore((s) => s.port);
  const systemProxy = useSettingsStore((s) => s.systemProxy);

  // Тикающий аптайм.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (status !== "connected") return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const isOn = status === "connected";
  const isBusy = status === "connecting";
  const uptime = connectedAt && status === "connected" ? Date.now() - connectedAt : 0;

  const lastRate = traffic[traffic.length - 1];
  const downSeries = traffic.map((p) => p.down);
  const upSeries = traffic.map((p) => p.up);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Большая кнопка подключения */}
      <Card className="flex flex-col items-center gap-5 py-8">
        <div className="relative">
          {isOn && (
            <span className="absolute inset-0 -m-2 rounded-full bg-accent/20 animate-pulse-ring" />
          )}
          <button
            onClick={toggle}
            className={`relative flex h-28 w-28 items-center justify-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30 ${
              isOn
                ? "bg-accent text-accent-fg shadow-glow"
                : "bg-surface-2 text-muted border border-border hover:text-fg hover:border-accent/50"
            } ${isBusy ? "opacity-70" : ""}`}
            aria-label={isOn ? "Отключить" : isBusy ? "Отменить подключение" : "Подключиться"}
          >
            <Power size={44} strokeWidth={2.2} />
          </button>
        </div>

        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <StatusDot
              tone={isOn ? "ok" : isBusy ? "warn" : "muted"}
              pulse={isOn || isBusy}
            />
            <span className="text-base font-semibold text-fg">
              {isOn ? "Подключено" : isBusy ? "Подключение…" : "Отключено"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {isOn
              ? "Туннель активен"
              : isBusy
              ? "Установка соединения — нажмите, чтобы отменить"
              : "Нажмите кнопку, чтобы подключиться"}
          </p>
        </div>
      </Card>

      {/* Активный профиль */}
      <Card>
        <CardHeader>
          <CardTitle>Активный профиль</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => onNavigate("profiles")}>
            Управление <ChevronRight size={14} />
          </Button>
        </CardHeader>
        {activeProfile ? (
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-fg">{activeProfile.name}</div>
              <div className="mt-0.5 font-mono text-xs text-muted">
                {linkServer(activeProfile.key) || "ключ не задан"}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="rounded-lg bg-surface-2 px-2 py-1 font-mono">
                socks5://127.0.0.1:{port}
              </span>
              {systemProxy && (
                <span className="rounded-lg bg-accent/10 px-2 py-1 text-accent">
                  системный
                </span>
              )}
            </div>
          </div>
        ) : hasProfiles ? (
          <p className="text-sm text-muted">
            Профиль не выбран. Выберите его на вкладке «Профили».
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <p className="text-sm text-muted">
              Нет ни одного профиля. Создайте первый, чтобы подключиться.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate("profiles")}
            >
              <Plus size={15} /> Добавить профиль
            </Button>
          </div>
        )}
      </Card>

      {/* Метрики */}
      <div className="grid grid-cols-2 gap-4">
        <MetricCard
          icon={<Gauge size={16} />}
          label="Задержка"
          value={isOn ? `${latency} ms` : "—"}
          tone="accent"
        />
        <MetricCard
          icon={<Timer size={16} />}
          label="Время сессии"
          value={isOn ? formatDuration(uptime) : "—"}
          tone="muted"
        />
      </div>

      {/* Трафик */}
      <Card>
        <CardHeader>
          <CardTitle>Трафик</CardTitle>
          {isOn && lastRate && (
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1 text-muted">
                <ArrowUpRight size={13} className="text-accent" />
                {formatRate(lastRate.up)}
              </span>
              <span className="flex items-center gap-1 text-muted">
                <ArrowDownRight size={13} className="text-accent" />
                {formatRate(lastRate.down)}
              </span>
            </div>
          )}
        </CardHeader>

        <div className="mb-3 grid grid-cols-2 gap-4">
          <TrafficStat label="Отправлено" total={totalUp} series={upSeries} />
          <TrafficStat label="Получено" total={totalDown} series={downSeries} />
        </div>

        {isOn ? (
          <Sparkline data={downSeries} className="w-full" height={64} />
        ) : (
          <div className="flex h-16 items-center justify-center text-xs text-muted/60">
            Подключитесь, чтобы видеть трафик
          </div>
        )}
      </Card>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "accent" | "muted";
}) {
  return (
    <Card className="py-4">
      <div className="flex items-center gap-2 text-muted">
        <span className={tone === "accent" ? "text-accent" : ""}>{icon}</span>
        <span className="text-xs">{label}</span>
      </div>
      <div className="mt-2 font-mono text-2xl font-semibold text-fg">{value}</div>
    </Card>
  );
}

function TrafficStat({
  label,
  total,
  series,
}: {
  label: string;
  total: number;
  series: number[];
}) {
  const current = series[series.length - 1] ?? 0;
  return (
    <div>
      <div className="label">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-mono text-lg font-semibold text-fg">
          {formatBytes(total)}
        </span>
        <span className="text-[11px] text-muted">{formatRate(current)}</span>
      </div>
    </div>
  );
}
