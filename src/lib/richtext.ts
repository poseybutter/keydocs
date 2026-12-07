import type { KeyCombo, Os } from "../types/item";
import { keys } from "./keys";

/**
 * 메모·팁 글을 "글자 / 코드 / 키" 조각으로 나눠요.
 * 키는 [[...]]로 감싸면 키캡으로 보여요 (글자로 "⌘⌥Enter"라고 쓰면 읽기 힘들어서):
 *   [[shift+F2]]              양쪽 같은 키
 *   [[mod+alt+Enter]]         keys()처럼 mod = Mac ⌘ / Windows Ctrl → Mac · Windows 둘 다 보여요
 *   [[alt+↓|ctrl+shift+W]]    OS마다 다를 때 (keys(a, b)와 같은 순서)
 *   [[mac:fn+→]] [[win:F5]]   한쪽 OS 키만
 * 데이터에 `백틱`으로 감싸면 무조건 코드, 그 밖에는 코드처럼 생긴 토큰만 골라요:
 *   a.b · a/b 경로, .class, 함수(), kebab-case, camelCase
 * 앞에 글자가 붙어 있으면 단어 중간이라 건너뛰어요 (IntelliJ → "ntelliJ" 같은 오탐 방지)
 */
// [[mod+]]]처럼 키가 ]일 수 있어서 닫는 ]] 뒤에 ]가 더 오면 한 칸 더 늘려요
const CODE_RE =
  /\[\[(.+?)\]\](?!\])|`([^`]+)`|(?<![\w$.])(?:[A-Za-z_$][\w$]*(?:[./][\w$-]+)+(?:\(\))?|\.[a-z][\w-]*(?:\(\))?|[a-z]+(?:-[a-z0-9]+)+|[a-z]+[A-Z][A-Za-z0-9]*|[\w$]+\(\))/g;

// camelCase처럼 보이지만 코드가 아닌 이름
const NOT_CODE = new Set(["jQuery", "iOS", "iPhone", "iPad", "macOS", "IntelliJ"]);

export type Part = { text: string; code: boolean; keys?: InlineKeys };
/** only가 있으면 그 OS 키만 */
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
