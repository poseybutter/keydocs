// 에이전트가 고친 줄만 검사 (기존 코드까지 고치는 것 방지)
import type { CheckResult } from "./check";

/** 형식: code.claude.com/docs/en/hooks */
export type HookInput = {
  cwd?: string;
  tool_name?: string;
  tool_input?: {
    file_path?: string;
    /** Write */
    content?: string;
    /** Edit */
    new_string?: string;
    /** MultiEdit */
    edits?: { new_string?: string }[];
  };
};

/** "all"은 파일 전체 */
export type Edited = { start: number; end: number }[] | "all";

/** 같은 글자가 여러 곳이면 모두 포함 */
export function editedRanges(input: HookInput, text: string): Edited {
  const ti = input.tool_input ?? {};
  const pieces = ti.edits ? ti.edits.map((e) => e.new_string ?? "") : ti.new_string !== undefined ? [ti.new_string] : undefined;
  if (!pieces) return "all";
  const out: { start: number; end: number }[] = [];
  for (const piece of pieces) {
    if (!piece.trim()) continue;
    for (let at = text.indexOf(piece); at !== -1; at = text.indexOf(piece, at + piece.length)) out.push({ start: at, end: at + piece.length });
  }
  return out;
}

const lineAt = (text: string, offset: number) => {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
};

export function onlyEdited(results: CheckResult[], text: string, edited: Edited): CheckResult[] {
  if (edited === "all") return results;
  // checkText와 같은 기준 (BOM 제외)
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const shift = body === text ? 0 : 1;
  const lines = edited.map((r) => ({ from: lineAt(body, r.start - shift), to: lineAt(body, Math.max(r.start, r.end - 1) - shift) }));
  return results.filter((r) => lines.some((l) => r.line <= l.to && r.endLine >= l.from));
}

export function hookMessage(file: string, results: CheckResult[]): string {
  const lines = results.map((r) => {
    const fix = r.fix !== undefined ? ` → ${r.fix}` : "";
    const docs = r.docsUrl ? ` (${r.docsUrl})` : "";
    return `- ${r.line}:${r.column} ${r.message}${fix} [${r.code}]${docs}`;
  });
  return [
    `keydocs 검수: ${file}에서 방금 고친 부분에 ${results.length}개. 근거는 공식 마이그레이션 문서 · 프로젝트에서 쓰는 라이브러리 버전 · 기준 버전(keydocs.json)`,
    ...lines,
    "해당 줄만 고치기 (다른 줄의 옛 코드는 건드리지 않기). 의도한 것이면 그대로 둬도 됨",
  ].join("\n");
}
