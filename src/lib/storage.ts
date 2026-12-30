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

/** 시크릿 모드 · iframe의 localStorage 예외 처리 */
export function load<T>(key: string, fallback: T): T {
  // VS Code 사이드바는 globalState 사용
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

/** 확장 프로그램 팝업 여부 (chrome-extension:// 주소) */
export function isExtension(): boolean {
  return location.protocol === "chrome-extension:";
}

export function detectOs(): "mac" | "win" {
  const ua = navigator.userAgent;
  return /Mac|iPhone|iPad|iPod/.test(ua) ? "mac" : "win";
}
