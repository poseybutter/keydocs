import type { KeyCombo, Os } from "../types/item";

const MODIFIERS = ["ctrl", "alt", "shift", "meta"] as const;
type Modifier = (typeof MODIFIERS)[number];

const isModifier = (t: string): t is Modifier =>
  (MODIFIERS as readonly string[]).includes(t);

export const OS_LABEL: Record<Os, string> = { mac: "Mac", win: "Windows" };
/** 표 열 순서는 항상 Mac → Windows. OS마다 순서가 바뀌면 헷갈려서 고정해요 */
export const OS_ORDER: Os[] = ["mac", "win"];

/** "mod"는 Mac에선 ⌘, Windows에선 Ctrl */
const MOD: Record<Os, Modifier> = { mac: "meta", win: "ctrl" };

/**
 * 차례로 누르는 키(한글 Ctrl+N 다음 T)는 단계 사이에 이 토큰을 끼워요.
 * 데이터에서는 "ctrl+N, T"처럼 쉼표 + 공백으로 나눠 써요 ("mod+shift+,"의 쉼표 키와 헷갈리지 않게 공백 필수)
 */
export const THEN = "then";

/** ["ctrl", "N", "then", "T"] → [["ctrl", "N"], ["T"]] */
export function steps(tokens: string[]): string[][] {
  const out: string[][] = [[]];
  for (const t of tokens) {
    if (t === THEN) out.push([]);
    else out[out.length - 1].push(t);
  }
  return out;
}

const joinSteps = (list: string[][]): string[] => list.flatMap((step, i) => (i ? [THEN, ...step] : step));

function parse(spec: string, os: Os): string[] {
  return joinSteps(spec.split(/,\s+/).map((step) => parseStep(step, os)));
}

function parseStep(spec: string, os: Os): string[] {
  return spec
    .split("+")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      const lower = t.toLowerCase();
      if (lower === "mod") return MOD[os];
      if (isModifier(lower)) return lower;
      return t.length === 1 ? t.toUpperCase() : t;
    });
}

/**
 * 데이터 작성용 헬퍼.
 *   keys("mod+shift+P")            → Mac ⌘⇧P / Win Ctrl+Shift+P
 *   keys("mod+N", "alt+Insert")    → OS마다 다를 때
 */
export function keys(spec: string, winSpec?: string): KeyCombo {
  return { mac: parse(spec, "mac"), win: parse(winSpec ?? spec, "win") };
}

const LABEL: Record<Os, Record<Modifier, string>> = {
  mac: { ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘" },
  win: { ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" },
};

/** 수정키를 ⌃ ⌥ ⇧ ⌘ 순서로 정렬, 일반 키는 원래 순서 유지 (차례로 누르는 키는 단계마다) */
export function sortCombo(tokens: string[]): string[] {
  return tokens.includes(THEN) ? joinSteps(steps(tokens).map(sortStep)) : sortStep(tokens);
}

function sortStep(tokens: string[]): string[] {
  const mods = MODIFIERS.filter((m) => tokens.includes(m));
  const rest = tokens.filter((t) => !isModifier(t));
  // "shift+shift"처럼 같은 수정키를 두 번 누르는 경우는 그대로 둬요
  const dupMods = tokens.filter(isModifier).length > mods.length;
  return dupMods ? tokens : [...mods, ...rest];
}

// 일반 키도 Mac 키보드에 적힌 기호로 (데이터는 그대로 "Backspace")
const KEY_LABEL: Record<Os, Record<string, string>> = {
  mac: { Backspace: "⌫" },
  win: {},
};

export function labelOf(token: string, os: Os): string {
  return isModifier(token) ? LABEL[os][token] : (KEY_LABEL[os][token] ?? token);
}

/** 검색용 텍스트: "cmd command ⌘ shift ⇧ p" */
const ALIAS: Record<Modifier, string> = {
  ctrl: "ctrl control ⌃",
  alt: "alt option opt ⌥",
  shift: "shift ⇧",
  meta: "cmd command ⌘ win",
};
export function comboText(tokens: string[]): string {
  return tokens
    .filter((t) => t !== THEN)
    .map((t) => (isModifier(t) ? ALIAS[t] : t))
    .join(" ")
    .toLowerCase();
}

/** 비교용 문자열. 누른 순서와 상관없이 같은 조합이면 같은 값 */
export function comboId(tokens: string[]): string {
  return steps(tokens)
    .map((step) => Array.from(new Set(sortStep(step))).join("+"))
    .join(" ");
}

/**
 * "키로 찾기" 비교. 차례로 누르는 키는 첫 단계만 맞아도 보여줘요
 * (Ctrl+N을 누르면 한글의 Ctrl+N 다음 T·I·P… 가 다 나와요)
 */
export function matchesCombo(tokens: string[], pressed: string[]): boolean {
  if (tokens.length === 0) return false;
  const target = comboId(pressed);
  return comboId(tokens) === target || comboId(steps(tokens)[0]) === target;
}

// 검색어 → 수정키. "⌘ + N", "ctrl+shift+v", "⌘⇧P", "shift cmd p" 다 같은 식으로 읽어요
const MOD_ALIAS: Record<string, Modifier> = {
  "⌘": "meta", cmd: "meta", command: "meta", meta: "meta", win: "meta",
  "⌥": "alt", opt: "alt", option: "alt", alt: "alt",
  "⇧": "shift", shift: "shift",
  "⌃": "ctrl", ctrl: "ctrl", control: "ctrl",
};
const KEY_ALIAS: Record<string, string> = {
  enter: "Enter", return: "Enter", tab: "Tab", esc: "Esc", space: "Space",
  backspace: "Backspace", delete: "Delete", del: "Delete", home: "Home", end: "End",
  up: "↑", down: "↓", left: "←", right: "→",
};

/**
 * 검색어가 키 조합처럼 생겼으면 토큰으로. 아니면 null
 * (수정키가 하나 이상 있거나 F1~F12 하나일 때만. "cmd"만 치면 수정키만이라 null)
 */
export function parseComboQuery(query: string): string[] | null {
  const parts = query
    .toLowerCase()
    .replace(/([⌘⌥⇧⌃])/g, " $1 ")
    .split(/[\s+]+/)
    .filter(Boolean);
  if (parts.length === 0) return null;
  const mods: Modifier[] = [];
  const rest: string[] = [];
  for (const p of parts) {
    if (MOD_ALIAS[p]) mods.push(MOD_ALIAS[p]);
    else rest.push(p);
  }
  if (rest.length !== 1) return null;
  const r = rest[0];
  const fkey = /^f([1-9]|1[0-2])$/.test(r);
  const main = fkey ? r.toUpperCase() : (KEY_ALIAS[r] ?? (r.length === 1 ? r.toUpperCase() : null));
  if (!main || (mods.length === 0 && !fkey)) return null;
  return [...mods, main];
}

const CODE_MAP: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Slash: "/",
  Backslash: "\\",
  Period: ".",
  Comma: ",",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Semicolon: ";",
  Quote: "'",
  Enter: "Enter",
  Space: "Space",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  PageUp: "PageUp",
  PageDown: "PageDown",
  Home: "Home",
  End: "End",
};

/**
 * e.key 대신 e.code를 써요.
 * Mac에서 ⌥+L을 누르면 e.key는 "¬"가 되지만 e.code는 항상 "KeyL"이에요.
 */
export function keyFromCode(code: string): string | null {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return code.slice(6);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  return CODE_MAP[code] ?? null;
}

type KeyLike = Pick<KeyboardEvent, "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">;

export function comboFromEvent(e: KeyLike): string[] | null {
  const mods: string[] = [];
  if (e.ctrlKey) mods.push("ctrl");
  if (e.altKey) mods.push("alt");
  if (e.shiftKey) mods.push("shift");
  if (e.metaKey) mods.push("meta");
  const main = keyFromCode(e.code);
  if (!main) return mods.length ? mods : null; // 수정키만 누른 상태 (Figma ⌥ 간격 보기 등)
  return [...mods, main];
}
