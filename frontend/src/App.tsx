import { useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import type { Screen } from "@/components/layout/Sidebar";
import { Dashboard } from "@/screens/Dashboard";
import { Profiles } from "@/screens/Profiles";
import { ProxySettings } from "@/screens/ProxySettings";
import { Logs } from "@/screens/Logs";
import { Stats } from "@/screens/Stats";
import { useSettingsStore } from "@/store/settings";

function App() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const syncThemeToDom = useSettingsStore((s) => s.syncThemeToDom);
  const followSystemTheme = useSettingsStore((s) => s.followSystemTheme);

  // Применяем тему при старте и при смене системной темы.
  useEffect(() => {
    syncThemeToDom();
    if (!followSystemTheme) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => syncThemeToDom();
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [syncThemeToDom, followSystemTheme]);

  // Слушаем события от системного трея (передаются из Go-стороны).
  useEffect(() => {
    const onTray = (e: Event) => {
      const detail = (e as CustomEvent).detail as string;
      if (detail === "show") setScreen(screen); // просто фокусируем
      if (detail === "navigate:dashboard") setScreen("dashboard");
      if (detail === "navigate:logs") setScreen("logs");
    };
    window.addEventListener("app:tray", onTray as EventListener);
    return () => window.removeEventListener("app:tray", onTray as EventListener);
  }, [screen]);

  return (
    <div className="flex h-full w-full">
      <Sidebar active={screen} onNavigate={setScreen} />
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        <TopBar screen={screen} />
        <main className="flex-1 overflow-y-auto px-8 py-6">
          {screen === "dashboard" && <Dashboard onNavigate={setScreen} />}
          {screen === "profiles" && <Profiles />}
          {screen === "stats" && <Stats />}
          {screen === "proxy" && <ProxySettings />}
          {screen === "logs" && <Logs />}
        </main>
      </div>
    </div>
  );
}

export default App;
