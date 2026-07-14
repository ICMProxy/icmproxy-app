/**
 * Утилиты для ссылки подключения icmptun://<token>@<server>#<label>.
 *
 * Полная ссылка (token содержит ключи) — единственный источник правды профиля.
 * Сервер/метка выводятся из ссылки для отображения; валидацию ключей выполняет
 * Go-сторона через ParseLink (pkg/keylink).
 */

const PREFIX = "icmptun://";

interface LinkParts {
  token: string;
  server: string;
  label: string;
}

/** Грубый разбор ссылки на части (без криптовалидации). */
export function splitLink(link: string): LinkParts | null {
  if (!link.startsWith(PREFIX)) return null;
  let rest = link.slice(PREFIX.length);

  let label = "";
  const hash = rest.indexOf("#");
  if (hash >= 0) {
    label = rest.slice(hash + 1);
    rest = rest.slice(0, hash);
  }

  const at = rest.lastIndexOf("@");
  if (at < 0) return null;
  return { token: rest.slice(0, at), server: rest.slice(at + 1), label };
}

/** Сервер (IP/хост) из ссылки или "" при нераспознанной ссылке. */
export function linkServer(link: string): string {
  return splitLink(link)?.server ?? "";
}

/** Метка из ссылки. */
export function linkLabel(link: string): string {
  return splitLink(link)?.label ?? "";
}

/** Возвращает копию ссылки с заменённым сервером. */
export function withServer(link: string, server: string): string {
  const p = splitLink(link);
  if (!p) return link;
  const label = p.label ? `#${p.label}` : "";
  return `${PREFIX}${p.token}@${server}${label}`;
}

/** Размер токена в байтах: clientID(8) + clientPriv(32) + serverPub(32). */
const TOKEN_BYTES = 8 + 32 + 32;

/** Декодирует base64url и возвращает длину в байтах, либо null при ошибке. */
function base64urlLen(token: string): number | null {
  try {
    let b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4;
    if (pad) b64 += "=".repeat(4 - pad);
    return atob(b64).length;
  } catch {
    return null;
  }
}

/**
 * Строгая валидация ссылки: схема, наличие сервера и токен, декодирующийся
 * ровно в 72 байта (как в pkg/keylink). Это тот же контракт, что проверяет
 * Go-сторона в ParseLink, но синхронно — для мгновенной обратной связи в форме.
 */
export function isValidLink(link: string): boolean {
  const p = splitLink(link.trim());
  if (!p || !p.server) return false;
  return base64urlLen(p.token) === TOKEN_BYTES;
}
