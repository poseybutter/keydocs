import type { KeyCombo, Os } from "../types/item";

const MODIFIERS = ["ctrl", "alt", "shift", "meta"] as const;
type Modifier = (typeof MODIFIERS)[number];

const isModifier = (t: string): t is Modifier =>
  (MODIFIERS as readonly string[]).includes(t);

export const OS_LABEL: Record<Os, string> = { mac: "Mac", win: "Windows" };
/** OS와 무관한 고정 열 순서 */
export const OS_ORDER: Os[] = ["mac", "win"];

const MOD: Record<Os, Modifier> = { mac: "meta", win: "ctrl" };

/** 차례로 누르는 키의 구분 토큰. 데이터 표기는 "ctrl+N, T" (공백 필수) */
export const THEN = "then";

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

/** keys("mod+N", "alt+Insert"): mod는 Mac ⌘ · Windows Ctrl, OS별로 다르면 두 번째 인자 */
export function keys(spec: string, winSpec?: string): KeyCombo {
  return { mac: parse(spec, "mac"), win: parse(winSpec ?? spec, "win") };
}

const LABEL: Record<Os, Record<Modifier, string>> = {
  mac: { ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘" },
  win: { ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" },
};

export function sortCombo(tokens: string[]): string[] {
  return tokens.includes(THEN) ? joinSteps(steps(tokens).map(sortStep)) : sortStep(tokens);
}

function sortStep(tokens: string[]): string[] {
  const mods = MODIFIERS.filter((m) => tokens.includes(m));
  const rest = tokens.filter((t) => !isModifier(t));
  // "shift+shift"처럼 같은 수정키 반복은 유지
  const dupMods = tokens.filter(isModifier).length > mods.length;
  return dupMods ? tokens : [...mods, ...rest];
}

const KEY_LABEL: Record<Os, Record<string, string>> = {
  mac: { Backspace: "⌫" },
  win: {},
};

export function labelOf(token: string, os: Os): string {
  return isModifier(token) ? LABEL[os][token] : (KEY_LABEL[os][token] ?? token);
}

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

/** 누른 순서와 무관한 비교용 문자열 */
export function comboId(tokens: string[]): string {
  return steps(tokens)
    .map((step) => Array.from(new Set(sortStep(step))).join("+"))
    .join(" ");
}

/** 차례로 누르는 키는 첫 단계만 비교 */
export function matchesCombo(tokens: string[], pressed: string[]): boolean {
  if (tokens.length === 0) return false;
  const target = comboId(pressed);
  return comboId(tokens) === target || comboId(steps(tokens)[0]) === target;
}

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

/** 키 조합이 아니면 null */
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

/** Mac ⌥ 조합에서 e.key가 특수문자로 바뀌므로 e.code 사용 */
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
  if (!main) return mods.length ? mods : null;
  return [...mods, main];
}
