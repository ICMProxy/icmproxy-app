import { useState } from "react";
import {
  Globe,
  Shield,
  Info,
  Save,
  Server,
  Bug,
  Network,
} from "lucide-react";
import { Card, CardHeader, CardTitle, Toggle, Chip, Button, Field, Input, Textarea } from "@/components/ui";
import { useSettingsStore } from "@/store/settings";
import { useProfilesStore } from "@/store/profiles";
import { isValidPort, isValidRegex } from "@/lib/utils";
import { linkServer, isValidLink, withServer } from "@/lib/link";

export function ProxySettings() {
  const port = useSettingsStore((s) => s.port);
  const listenAddr = useSettingsStore((s) => s.listenAddr);
  const systemProxy = useSettingsStore((s) => s.systemProxy);
  const autoConnect = useSettingsStore((s) => s.autoConnect);
  const debugLog = useSettingsStore((s) => s.debugLog);
  const localDns = useSettingsStore((s) => s.localDns);
  const bypassList = useSettingsStore((s) => s.bypassList);

  const setPort = useSettingsStore((s) => s.setPort);
  const setListenAddr = useSettingsStore((s) => s.setListenAddr);
  const toggleSystemProxy = useSettingsStore((s) => s.toggleSystemProxy);
  const toggleAutoConnect = useSettingsStore((s) => s.toggleAutoConnect);
  const toggleDebugLog = useSettingsStore((s) => s.toggleDebugLog);
  const toggleLocalDns = useSettingsStore((s) => s.toggleLocalDns);
  const addBypass = useSettingsStore((s) => s.addBypass);
  const removeBypass = useSettingsStore((s) => s.removeBypass);

  const activeProfile = useProfilesStore((s) => s.getById(s.activeId));
  const updateProfile = useProfilesStore((s) => s.updateProfile);

  // Локальные состояния для формы «до сохранения».
  const [draftPort, setDraftPort] = useState(String(port));
  const [draftAddr, setDraftAddr] = useState(listenAddr);
  const [saved, setSaved] = useState(false);
  const [bypassInput, setBypassInput] = useState("");

  const handleSavePort = () => {
    const num = Number(draftPort);
    if (!isValidPort(num)) return;
    setPort(num);
    setListenAddr(draftAddr.trim() || "127.0.0.1");
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  // Regexp чувствителен к регистру — не приводим к нижнему регистру.
  const bypassTrimmed = bypassInput.trim();
  const bypassValid = bypassTrimmed === "" || isValidRegex(bypassTrimmed);

  const handleAddBypass = (pattern: string) => {
    const p = pattern.trim();
    if (p && isValidRegex(p)) {
      addBypass(p);
      setBypassInput("");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Активный профиль: сервер и ключ */}
      <ActiveProfileCard
        profile={activeProfile}
        onSave={(key) => activeProfile && updateProfile(activeProfile.id, { key })}
      />

      {/* Локальный прокси */}
      <Card>
        <CardHeader>
          <CardTitle>Локальный прокси</CardTitle>
        </CardHeader>
        <p className="mb-4 text-xs text-muted">
          Mixed-прокси (SOCKS5 + HTTP CONNECT) listens на этом адресе.
          Приложения подключаются к нему для маршрутизации трафика через туннель.
        </p>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Адрес" className="col-span-2">
            <Input
              value={draftAddr}
              onChange={(e) => setDraftAddr(e.target.value)}
              placeholder="127.0.0.1"
            />
          </Field>
          <Field label="Порт">
            <Input
              type="number"
              min={1}
              max={65535}
              value={draftPort}
              onChange={(e) => setDraftPort(e.target.value)}
            />
          </Field>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <div className="font-mono text-xs text-muted">
            socks5://{draftAddr || "127.0.0.1"}:{draftPort}
          </div>
          <Button variant="primary" size="sm" onClick={handleSavePort}>
            {saved ? <Save size={14} /> : undefined}
            {saved ? "Сохранено" : "Применить"}
          </Button>
        </div>
      </Card>

      {/* Системные настройки */}
      <Card>
        <CardHeader>
          <CardTitle>Система</CardTitle>
        </CardHeader>

        <div className="space-y-4">
          <ToggleRow
            icon={<Globe size={16} />}
            label="Установить как системный прокси"
            description="Настроить ОС на использование этого прокси по умолчанию для всех приложений"
            checked={systemProxy}
            onChange={toggleSystemProxy}
          />
          <div className="border-t border-border" />
          <ToggleRow
            icon={<Shield size={16} />}
            label="Автоподключение при запуске"
            description="Автоматически устанавливать туннель при старте приложения"
            checked={autoConnect}
            onChange={toggleAutoConnect}
          />
          <div className="border-t border-border" />
          <ToggleRow
            icon={<Network size={16} />}
            label="Локальный DNS"
            description="Резолвить домены локально (клиентом). Выключено — DNS уходит через туннель и резолвится сервером (socks5h, не утекает). Применяется при следующем подключении."
            checked={localDns}
            onChange={toggleLocalDns}
          />
          <div className="border-t border-border" />
          <ToggleRow
            icon={<Bug size={16} />}
            label="Отладочное логирование"
            description="DEBUG-уровень: видны отправка/приём каждого ICMP-пакета. Применяется при следующем подключении."
            checked={debugLog}
            onChange={toggleDebugLog}
          />
        </div>
      </Card>

      {/* Список обхода */}
      <Card>
        <CardHeader>
          <CardTitle>Список обхода</CardTitle>
        </CardHeader>

        <div className="flex items-start gap-2 rounded-xl bg-accent/5 border border-accent/20 px-3 py-2.5 mb-4">
          <Info size={15} className="mt-0.5 shrink-0 text-accent" />
          <p className="text-[11px] leading-relaxed text-muted">
            TCP-стримы к хостам, совпадающим с этими регулярными выражениями
            (RE2), пойдут напрямую в обход туннеля. Матчинг по имени хоста без
            порта — например <code className="text-accent">{"\\.local$"}</code> или{" "}
            <code className="text-accent">{"^example\\.com$"}</code>.
          </p>
        </div>

        {bypassList.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted/70">
            Список пуст. Добавьте домены, которые не должны идти через туннель.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bypassList.map((d) => (
              <Chip key={d} onRemove={() => removeBypass(d)}>
                <span className="font-mono">{d}</span>
              </Chip>
            ))}
          </div>
        )}

        {/* Быстрый inline-ввод */}
        <div className="mt-4 flex gap-2">
          <Input
            placeholder="^example\.com$ или \.local$"
            value={bypassInput}
            onChange={(e) => setBypassInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddBypass(bypassInput);
              }
            }}
            className="flex-1 font-mono"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleAddBypass(bypassInput)}
            disabled={!bypassTrimmed || !bypassValid}
          >
            Добавить
          </Button>
        </div>
        {!bypassValid && (
          <p className="mt-2 text-xs text-danger">Некорректное регулярное выражение</p>
        )}
      </Card>

    </div>
  );
}

/* ---------- Тогл-ряд ---------- */

function ToggleRow({
  icon,
  label,
  description,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-muted">{icon}</span>
        <div>
          <div className="text-sm font-medium text-fg">{label}</div>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

/* ---------- Активный профиль (сервер + ключ) ---------- */

function ActiveProfileCard({
  profile,
  onSave,
}: {
  profile?: import("@/types").Profile;
  onSave: (key: string) => void;
}) {
  const [draftServer, setDraftServer] = useState(profile ? linkServer(profile.key) : "");
  const [draftKey, setDraftKey] = useState(profile?.key ?? "");
  const [saved, setSaved] = useState(false);

  // Сброс черновиков при смене активного профиля.
  const [lastId, setLastId] = useState(profile?.id);
  if (profile?.id !== lastId) {
    setLastId(profile?.id);
    setDraftServer(profile ? linkServer(profile.key) : "");
    setDraftKey(profile?.key ?? "");
  }

  if (!profile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Активный профиль</CardTitle>
        </CardHeader>
        <p className="text-sm text-muted">
          Профиль не выбран. Выберите его на вкладке «Профили».
        </p>
      </Card>
    );
  }

  const keyTrimmed = draftKey.trim();
  const keyValid = isValidLink(keyTrimmed);
  // Итоговая ссылка: если сервер изменён — перезаписываем хост в ключе.
  const serverTrimmed = draftServer.trim();
  const finalKey =
    keyValid && serverTrimmed ? withServer(keyTrimmed, serverTrimmed) : keyTrimmed;
  const dirty = finalKey !== profile.key;

  const handleSave = () => {
    if (!keyValid || !dirty) return;
    onSave(finalKey);
    setDraftKey(finalKey);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Активный профиль</CardTitle>
        <span className="text-xs text-muted">{profile.name}</span>
      </CardHeader>

      <Field label="Сервер (IP/хост)">
        <Input
          value={draftServer}
          onChange={(e) => setDraftServer(e.target.value)}
          placeholder="203.0.113.10"
        />
      </Field>

      <Field label="Ключ" hint="Ссылка подключения icmptun://…" className="mt-3">
        <Textarea
          rows={3}
          value={draftKey}
          onChange={(e) => setDraftKey(e.target.value)}
          placeholder="icmptun://<token>@<server>#label"
          className="font-mono text-xs"
        />
      </Field>

      {keyTrimmed !== "" && !keyValid && (
        <p className="mt-2 text-xs text-danger">
          Неверная ссылка icmptun:// (проверьте токен и сервер)
        </p>
      )}

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-xs text-muted">
          <Server size={12} />
          {linkServer(finalKey) || "—"}
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleSave}
          disabled={!keyValid || !dirty}
        >
          {saved ? <Save size={14} /> : undefined}
          {saved ? "Сохранено" : "Применить"}
        </Button>
      </div>
    </Card>
  );
}
