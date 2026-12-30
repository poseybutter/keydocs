import type { KeyCombo, Os } from "../types/item";
import { keys } from "./keys";

/** 메모 표기: [[shift+F2]] 공통 키 · [[alt+↓|ctrl+shift+W]] OS별 키 · [[mac:fn+→]] 한쪽 OS · `백틱` 코드 */
// [[mod+]]]처럼 ]가 키인 경우 포함
const CODE_RE =
  /\[\[(.+?)\]\](?!\])|`([^`]+)`|(?<![\w$.])(?:[A-Za-z_$][\w$]*(?:[./][\w$-]+)+(?:\(\))?|\.[a-z][\w-]*(?:\(\))?|[a-z]+(?:-[a-z0-9]+)+|[a-z]+[A-Z][A-Za-z0-9]*|[\w$]+\(\))/g;

// camelCase지만 코드가 아닌 이름
const NOT_CODE = new Set(["jQuery", "iOS", "iPhone", "iPad", "macOS", "IntelliJ"]);

export type Part = { text: string; code: boolean; keys?: InlineKeys };
export type InlineKeys = { combo: KeyCombo; only?: Os };

function parseKeys(spec: string): InlineKeys {
  const m = /^(mac|win):(.+)$/.exec(spec);
  if (m) {
    const os = m[1] as Os;
    return { combo: keys(m[2]), only: os };
  }
  const [a, b] = spec.split("|");
  return { combo: keys(a, b) };
}

export function codeParts(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(CODE_RE)) {
    const token = m[2] ?? m[0];
    if (m[1] === undefined && m[2] === undefined && NOT_CODE.has(token)) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index), code: false });
    if (m[1] !== undefined) parts.push({ text: m[1], code: false, keys: parseKeys(m[1]) });
    else parts.push({ text: token, code: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), code: false });
  return parts;
}
