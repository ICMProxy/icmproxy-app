/**
 * Типизированная обёртка над Go-бэкендом (Wails bindings + события).
 *
 * В окне Wails доступны window.go (биндинги) и window.runtime (события). В чистом
 * браузере (vite dev без wails) их нет — тогда методы деградируют безопасно
 * (no-op / reject), чтобы UI не падал.
 */
import { EventsOn } from "../../wailsjs/runtime/runtime";
import {
  Connect,
  Disconnect,
  GetStatus,
  ParseLink,
  UpdateBypassList,
} from "../../wailsjs/go/main/App";
import type { main } from "../../wailsjs/go/models";
import type { TunnelStatus } from "@/types";

export type Metrics = main.MetricsDTO;
export type StreamMetric = main.StreamDTO;
export type LinkInfo = main.LinkInfo;
export type ConnectConfig = main.ConnectConfig;

/** Запущены ли мы внутри Wails (а не в чистом браузере). */
export function isWails(): boolean {
  return (
    typeof window !== "undefined" &&
    !!(window as any).go &&
    !!(window as any).runtime
  );
}

const noUnsub = () => {};

export const backend = {
  connect(cfg: ConnectConfig): Promise<void> {
    if (!isWails())
      return Promise.reject(new Error("Бэкенд недоступен (браузерный режим)"));
    return Connect(cfg);
  },

  disconnect(): Promise<void> {
    if (!isWails()) return Promise.resolve();
    return Disconnect();
  },

  parseLink(link: string): Promise<LinkInfo> {
    if (!isWails())
      return Promise.reject(new Error("Бэкенд недоступен (браузерный режим)"));
    return ParseLink(link);
  },

  getStatus(): Promise<string> {
    if (!isWails()) return Promise.resolve("disconnected");
    return GetStatus();
  },

  updateBypassList(list: string[]): Promise<void> {
    if (!isWails()) return Promise.resolve();
    return UpdateBypassList(list);
  },

  onStatus(cb: (status: TunnelStatus, error: string) => void): () => void {
    if (!isWails()) return noUnsub;
    return EventsOn("tunnel:status", (d: { status: string; error: string }) =>
      cb(d.status as TunnelStatus, d.error ?? "")
    );
  },

  onMetrics(cb: (m: Metrics) => void): () => void {
    if (!isWails()) return noUnsub;
    return EventsOn("tunnel:metrics", (d: Metrics) => cb(d));
  },

  onLog(cb: (level: string, msg: string) => void): () => void {
    if (!isWails()) return noUnsub;
    return EventsOn("tunnel:log", (d: { level: string; msg: string }) =>
      cb(d.level, d.msg)
    );
  },
};
