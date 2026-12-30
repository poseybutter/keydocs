// 형식: keydocs-disable[-next-line|-line] [규칙…] [-- 이유]. 규칙 생략 시 전체
import type { FileKind } from "./check";

type Scope = "file" | number;
type Directive = { scope: Scope; rules: string[] };

/** 문자열 속 글자 제외를 위해 주석 기호 바로 뒤만 인정 */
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
  // JSX 태그 사이에서는 //가 화면에 표시됨
  if (kind.lang === "jsx" && line.trimStart().startsWith("<") && !/(?:[(,?:&|=]|=>|return)\s*$/.test(before)) return wrap("{/*", "*/}");
  if (kind.lang === "css") return wrap("/*", "*/");
  return wrap("//");
}
