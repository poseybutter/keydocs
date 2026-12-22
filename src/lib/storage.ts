import { hostSave, hostState, isVscode } from "./host";

/**
 * 이름을 shortkit → keydocs로 바꾸면서 저장 키 접두사도 바뀌었어요.
 * 예전 키가 남아 있으면 새 키로 한 번 옮겨요 (즐겨찾기가 사라지지 않게). 새 키가 이미 있으면 그대로 둬요
 */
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
    /* 저장소를 못 쓰면 옮길 것도 없어요 */
  }
}

/** localStorage는 시크릿 모드나 iframe에서 throw할 수 있어서 감싸 둬요 */
export function load<T>(key: string, fallback: T): T {
  // VS Code 사이드바는 확장의 globalState에 저장 (lib/host.ts)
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
    /* 저장 못 해도 앱은 동작해요 */
  }
}

/**
 * 확장 프로그램 팝업으로 열렸는지. 팝업은 chrome-extension:// 주소로 열리고 웹은 http(s)라서 프로토콜로 구분해요.
 * (권한도 필요 없고, 인라인 스크립트 없이 main.tsx에서 바로 판별할 수 있어서)
 */
export function isExtension(): boolean {
  return location.protocol === "chrome-extension:";
}

export function detectOs(): "mac" | "win" {
  const ua = navigator.userAgent;
  return /Mac|iPhone|iPad|iPod/.test(ua) ? "mac" : "win";
}
