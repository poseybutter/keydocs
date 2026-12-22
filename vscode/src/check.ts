// keydocs check 핵심: 파일 글자 + 프로젝트 정보 → 줄 · 칸 위치가 붙은 검사 결과, 사람용 · JSON 출력.
// 파일 읽기 · 폴더 돌기는 cli.ts (Node), 여기는 vitest로 테스트하는 순수 함수만
import { LIB_LABEL, lint, scriptOnly, type LintLang } from "./lint";
import type { Project } from "./project";
import { shownVersion, type Detected } from "./vendor";

/** 확장자 → 검사 언어. markup은 <script> 안만 (JSP · PHP 같은 서버 템플릿도 HTML처럼) */
const EXT: Record<string, { lang: LintLang; markup?: boolean }> = {
  ".js": { lang: "js" },
  ".mjs": { lang: "js" },
  ".cjs": { lang: "js" },
  ".ts": { lang: "js" },
  ".mts": { lang: "js" },
  ".cts": { lang: "js" },
  ".jsx": { lang: "jsx" },
  ".tsx": { lang: "jsx" },
  ".scss": { lang: "scss" },
  ".html": { lang: "js", markup: true },
  ".htm": { lang: "js", markup: true },
  ".vue": { lang: "js", markup: true },
  ".svelte": { lang: "js", markup: true },
  ".jsp": { lang: "js", markup: true },
  ".php": { lang: "js", markup: true },
};

export const CHECK_EXTS = Object.keys(EXT);

/** 파일 이름 → 검사 언어. 검사 안 하는 파일(.min.js 등)은 undefined */
export function langOf(path: string): { lang: LintLang; markup?: boolean } | undefined {
  const name = path.toLowerCase();
  if (/\.min\.(js|css)$/.test(name) || name.endsWith(".d.ts")) return undefined;
  const ext = name.match(/\.[a-z]+$/)?.[0];
  return ext ? EXT[ext] : undefined;
}

export type CheckResult = {
  file: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  severity: "warning" | "info";
  code: string;
  message: string;
  docsUrl?: string;
  /** 바로 바꿀 수 있는 글자 (에이전트 · 사람이 그대로 고칠 때) */
  fix?: string;
};

/** 글자 위치(offset) → 1부터 세는 줄 · 칸 */
function positioner(text: string) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return (offset: number) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, column: offset - starts[lo] + 1 };
  };
}

/** 파일 하나 검사. 검사 안 하는 확장자면 빈 배열 */
export function checkText(file: string, raw: string, project: Project = {}): CheckResult[] {
  const kind = langOf(file);
  if (!kind) return [];
  // BOM은 위치 계산에서 빼요 (첫 줄 칸이 하나씩 밀려서)
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const findings = lint(kind.markup ? scriptOnly(text) : text, { lang: kind.lang, ...project });
  const at = positioner(text);
  return findings
    .map((f) => {
      const s = at(f.start);
      const e = at(f.end);
      return {
        file,
        line: s.line,
        column: s.column,
        endLine: e.line,
        endColumn: e.column,
        severity: f.severity,
        code: f.code,
        message: f.message,
        docsUrl: f.docsUrl,
        fix: f.fix?.text,
      };
    })
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

export type Summary = { files: number; warnings: number; infos: number };

export function summarize(results: CheckResult[], files: number): Summary {
  return { files, warnings: results.filter((r) => r.severity === "warning").length, infos: results.filter((r) => r.severity === "info").length };
}

/** 프로젝트 파일에서 찾은 기준 버전 한 줄 (결과가 왜 이렇게 나왔는지 설명용). 없으면 빈 글자 */
export function versionLine(detected: Detected = {}): string {
  const parts = Object.values(detected).map((e) => `${LIB_LABEL[e.lib]} ${shownVersion(e.version)}`);
  return parts.length ? `기준 버전: ${parts.join(" · ")} (프로젝트 파일에서 찾음, node_modules가 있으면 그쪽 우선, 나머지는 최신 기준)` : "";
}

/** 사람용 출력: 파일:줄:칸  경고  메시지  [규칙] (터미널 · 에디터가 파일 위치로 바로 이동) */
export function formatText(results: CheckResult[], sum: Summary, detected: Detected = {}): string {
  const head = versionLine(detected);
  const lines = head ? [head] : [];
  for (const r of results) {
    const fix = r.fix !== undefined ? ` → ${r.fix}` : "";
    lines.push(`${r.file}:${r.line}:${r.column}  ${r.severity === "warning" ? "경고" : "정보"}  ${r.message}${fix}  [${r.code}]`);
  }
  lines.push(
    results.length === 0
      ? `✓ 파일 ${sum.files}개 검사, 문제 없음`
      : `파일 ${sum.files}개 검사: 경고 ${sum.warnings}개 · 정보 ${sum.infos}개`
  );
  return lines.join("\n") + "\n";
}

/** 에이전트 · CI용 JSON */
export const formatJson = (results: CheckResult[], sum: Summary, detected: Detected = {}) =>
  JSON.stringify({ summary: sum, versions: detected, results }, null, 2) + "\n";
