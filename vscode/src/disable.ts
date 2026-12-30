// 주석으로 검사 끄기 (ESLint와 같은 모양): keydocs-disable-next-line · keydocs-disable-line · keydocs-disable(파일 전체).
// 뒤에 규칙 이름을 쓰면 그 규칙만, 안 쓰면 전부. "--" 뒤는 이유: // keydocs-disable-next-line jquery-bind -- 구형 플러그인
import type { FileKind } from "./check";

type Scope = "file" | number;
type Directive = { scope: Scope; rules: string[] };

/** 주석 기호 바로 뒤에 온 것만 (문자열 속 글자에 안 걸리게) */
const DIRECTIVE = /(?:\/\/|\/\*|<!--|<%--)[ \t]*keydocs-disable(-next-line|-line)?(?![\w-])([^\n]*)/g;

function lineOf(starts: number[], offset: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** 주석으로 끈 결과 빼기 */
export function withoutDisabled<T extends { start: number; code: string }>(text: string, findings: T[]): T[] {
  if (!findings.length || !text.includes("keydocs-disable")) return findings;
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);

  const directives: Directive[] = [...text.matchAll(DIRECTIVE)].map((m) => {
    const line = lineOf(starts, m.index);
    const rules = m[2]
      .split("--")[0]
      .replace(/\*\/.*$/, "")
      .split(/[\s,]+/)
      .filter((r) => /^[a-z][\w-]*$/i.test(r));
    return { scope: m[1] === "-next-line" ? line + 1 : m[1] === "-line" ? line : "file", rules };
  });
  const covers = (d: Directive, f: T) => (d.scope === "file" || d.scope === lineOf(starts, f.start)) && (!d.rules.length || d.rules.includes(f.code));
  return findings.filter((f) => !directives.some((d) => covers(d, f)));
}

/** 이 자리 위에 넣을 "다음 줄 끄기" 주석 한 줄 (들여쓰기 포함). 마크업 · JSX 태그 사이는 그 자리에 맞는 주석으로 */
export function disableComment(text: string, offset: number, code: string, kind: FileKind): { at: number; text: string } {
  const at = text.lastIndexOf("\n", offset - 1) + 1;
  const end = text.indexOf("\n", offset);
  const line = text.slice(at, end < 0 ? undefined : end);
  const indent = /^[ \t]*/.exec(line)![0];
  const body = `keydocs-disable-next-line ${code}`;
  const before = text.slice(0, at);
  const inScript = before.lastIndexOf("<script") > before.lastIndexOf("</script");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const wrap = (open: string, close = "") => ({ at, text: `${indent}${open} ${body}${close && ` ${close}`}${eol}` });

  if (kind.markup && !inScript) return wrap("<!--", "-->");
  // JSX 태그 사이에서는 // 가 화면에 글자로 나와요. 여는 괄호 · 화살표 바로 다음 줄은 아직 코드 자리
  if (kind.lang === "jsx" && line.trimStart().startsWith("<") && !/(?:[(,?:&|=]|=>|return)\s*$/.test(before)) return wrap("{/*", "*/}");
  if (kind.lang === "css") return wrap("/*", "*/");
  return wrap("//");
}
