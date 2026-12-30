// 함수 컴포넌트의 defaultProps → 매개변수 기본값
import { mask } from "./context";

export type FixEdit = { start: number; end: number; text: string };

/** 객체 · 배열 · 함수는 렌더마다 새로 생겨 useEffect 반복을 일으키므로 제외 */
const LITERAL = /^(?:"[^"\n]*"|'[^'\n]*'|-?\d+(?:\.\d+)?|true|false|null)$/;

function closing(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if ("{[(".includes(src[i])) depth++;
    else if ("}])".includes(src[i]) && --depth === 0) return i;
  }
  return -1;
}

function parts(masked: string, open: number, close: number): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let start = open + 1;
  let depth = 0;
  for (let i = start; i <= close; i++) {
    if (i === close || (masked[i] === "," && depth === 0)) {
      if (masked.slice(start, i).trim()) out.push({ start, end: i });
      start = i + 1;
    } else if ("{[(".includes(masked[i])) depth++;
    else if ("}])".includes(masked[i])) depth--;
  }
  return out;
}

/** 확실하지 않으면 undefined */
export function defaultPropsEdits(text: string, name: string): FixEdit[] | undefined {
  const masked = mask(text);
  const assigns = [...masked.matchAll(new RegExp(String.raw`\b${name}\.defaultProps\b`, "g"))];
  const heads = [...masked.matchAll(new RegExp(String.raw`(?:\bfunction\s+${name}|\bconst\s+${name}\s*=)\s*\(\s*\{`, "g"))];
  if (assigns.length !== 1 || heads.length !== 1) return undefined;

  const at = assigns[0].index;
  const lineStart = text.lastIndexOf("\n", at - 1) + 1;
  const open = /^\.defaultProps\s*=\s*\{/.exec(masked.slice(at + name.length));
  if (text.slice(lineStart, at).trim() || !open) return undefined;
  const bodyOpen = at + name.length + open[0].length - 1;
  const bodyClose = closing(masked, bodyOpen);
  const rest = /^[ \t]*;?[ \t]*(?:\r?\n|$)/.exec(text.slice(bodyClose + 1));
  if (bodyClose < 0 || !rest) return undefined;

  const patternOpen = heads[0].index + heads[0][0].length - 1;
  const patternClose = closing(masked, patternOpen);
  if (patternClose < 0) return undefined;
  const params = new Map(parts(masked, patternOpen, patternClose).map(({ start, end }) => [text.slice(start, end).trim(), start + text.slice(start, end).trimEnd().length]));

  const edits: FixEdit[] = [];
  for (const { start, end } of parts(masked, bodyOpen, bodyClose)) {
    const [, key, value] = /^\s*([A-Za-z_$][\w$]*)\s*:\s*([^]*?)\s*$/.exec(text.slice(start, end)) ?? [];
    const to = key && params.get(key);
    if (!to || !LITERAL.test(value)) return undefined;
    edits.push({ start: to, end: to, text: ` = ${value}` });
  }
  if (!edits.length) return undefined;
  const blank = /\n(\r?\n)$/.exec(text.slice(0, lineStart))?.[1].length ?? 0;
  return [...edits, { start: lineStart - blank, end: bodyClose + 1 + rest[0].length, text: "" }].sort((a, b) => a.start - b.start);
}
