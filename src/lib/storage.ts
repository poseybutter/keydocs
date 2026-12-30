import { hostSave, hostState, isVscode } from "./host";

/** 이전 이름(shortkit)의 저장값 이전 */
const LEGACY_KEYS = ["tool", "keymap", "scope", "favs"];
export function migrateStorage(from = "shortkit:", to = "keydocs:"): void {
  try {
    for (const k of LEGACY_KEYS) {
      const old = localStorage.getItem(from + k);
      if (old === null) continue;
      if (localStorage.getItem(to + k) === null) localStorage.setItem(to + k, old);
      localStorage.removeItem(from + k);
    }
  } catch {
  }
}

/** 시크릿 모드에서 localStorage 오류 */
export function load<T>(key: string, fallback: T): T {
  if (isVscode()) {
    const v = hostState()[key];
    return v === undefined ? fallback : (v as T);
  }
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  if (isVscode()) return hostSave(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}

export function isExtension(): boolean {
  return location.protocol === "chrome-extension:";
}

/** jQuery에서 JavaScript로 옮긴 항목 */
const MOVED = ["const-let", "method-short", "template", "destructuring", "spread-config", "default-param", "optional"];
export const loadFavs = (): string[] =>
  load<string[]>("keydocs:favs", []).map((id) => (MOVED.some((m) => id === `jquery-${m}`) ? id.replace("jquery-", "js-") : id));

export function detectOs(): "mac" | "win" {
  const ua = navigator.userAgent;
  return /Mac|iPhone|iPad|iPod/.test(ua) ? "mac" : "win";
}
