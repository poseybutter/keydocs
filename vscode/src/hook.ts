// AI 에이전트 훅(Claude Code PostToolUse)용: 에이전트가 방금 고친 부분만 검사해서 에이전트에게 돌려줄 글자 만들기.
// 옛 파일을 한 줄 고쳤는데 원래 있던 옛 코드 수백 개를 들이밀면 에이전트가 상관없는 코드까지 고치려 들어서, 고친 줄만 봐요.
// stdin 읽기 · 종료 코드는 cli.ts, 여기는 vitest로 테스트하는 순수 함수만
import type { CheckResult } from "./check";

/** Claude Code가 훅 stdin으로 주는 JSON 중 쓰는 것만 (code.claude.com/docs/en/hooks) */
export type HookInput = {
  cwd?: string;
  tool_name?: string;
  tool_input?: {
    file_path?: string;
    /** Write: 파일 전체 */
    content?: string;
    /** Edit: 바뀐 뒤 글자 */
    new_string?: string;
    /** MultiEdit */
    edits?: { new_string?: string }[];
  };
};

/** 고친 범위(글자 위치). "all"이면 파일 전체(새로 쓴 파일 · 모르는 도구) */
export type Edited = { start: number; end: number }[] | "all";

/** 고친 글자가 파일 어디에 들어갔는지. 같은 글자가 여러 번 있으면 전부 (어느 쪽인지 몰라서 덜 놓치는 쪽) */
export function editedRanges(input: HookInput, text: string): Edited {
  const ti = input.tool_input ?? {};
  const pieces = ti.edits ? ti.edits.map((e) => e.new_string ?? "") : ti.new_string !== undefined ? [ti.new_string] : undefined;
  if (!pieces) return "all";
  const out: { start: number; end: number }[] = [];
  for (const piece of pieces) {
    // 지우기만 한 경우(빈 글자)는 새로 들어온 코드가 없어요
    if (!piece.trim()) continue;
    for (let at = text.indexOf(piece); at !== -1; at = text.indexOf(piece, at + piece.length)) out.push({ start: at, end: at + piece.length });
  }
  return out;
}

/** 글자 위치 → 1부터 세는 줄 번호 */
const lineAt = (text: string, offset: number) => {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
};

/** 고친 줄에 걸친 결과만 */
export function onlyEdited(results: CheckResult[], text: string, edited: Edited): CheckResult[] {
  if (edited === "all") return results;
  // checkText는 BOM을 빼고 줄을 세서 같은 기준으로
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const shift = body === text ? 0 : 1;
  const lines = edited.map((r) => ({ from: lineAt(body, r.start - shift), to: lineAt(body, Math.max(r.start, r.end - 1) - shift) }));
  return results.filter((r) => lines.some((l) => r.line <= l.to && r.endLine >= l.from));
}

/** 에이전트에게 돌려줄 글자 (stderr → Claude가 읽고 고침) */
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
