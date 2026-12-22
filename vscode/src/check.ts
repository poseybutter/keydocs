// keydocs check 핵심: 파일 글자 + 프로젝트 정보 → 줄 · 칸 위치가 붙은 검사 결과, 사람용 · JSON 출력.
// 파일 읽기 · 폴더 돌기는 cli.ts (Node), 여기는 vitest로 테스트하는 순수 함수만
import { allItems } from "../../src/data";
import { compareVersions, parseRange } from "../../src/lib/version";
import { LIB_LABEL, lint, scriptOnly, type Finding, type LintLang } from "./lint";
import type { Project } from "./project";
import { scriptSrcsAt, shownVersion, VENDOR_LIBS, type Detected, type Found, type VendorLib } from "./vendor";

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

/**
 * 팀 기준 버전: keydocs 데이터의 library.versionRange 최솟값 (Swiper ">=14 <15" → 14, jQuery ">=3.7 <4" → 3.7).
 * 데이터를 그 버전 기준으로 관리하니까, 이보다 낮은 걸 새로 불러오면 문법 · 옵션이 데이터와 달라져요
 */
export const TEAM_BASELINE: Partial<Record<VendorLib, string>> = (() => {
  const out: Partial<Record<VendorLib, string>> = {};
  for (const i of allItems) {
    if (!("library" in i) || !i.library || !(VENDOR_LIBS as string[]).includes(i.library.name)) continue;
    const min = parseRange(i.library.versionRange)?.min;
    const lib = i.library.name as VendorLib;
    if (min && !out[lib]) out[lib] = min;
  }
  return out;
})();

export type CheckOptions = {
  /** 마크업의 <script src> → 라이브러리 버전 (CLI가 파일 이름 · 주석으로 알아냄). 있으면 팀 기준보다 낮은 버전도 검사 */
  resolveSrc?: (src: string) => Found | undefined;
};

/** <script src>로 팀 기준보다 낮은 버전을 불러오는 곳 (AI가 학습 시점 버전을 CDN으로 끌어오는 경우) */
function behindFindings(text: string, resolveSrc: (src: string) => Found | undefined): Finding[] {
  const out: Finding[] = [];
  for (const { src, start, end } of scriptSrcsAt(text)) {
    const found = resolveSrc(src);
    const base = found && TEAM_BASELINE[found.lib];
    if (!found || !base || compareVersions(found.version, base) >= 0) continue;
    out.push({
      start,
      end,
      severity: "info",
      code: "version-behind",
      message: `${LIB_LABEL[found.lib]} ${shownVersion(found.version)} 불러옴: 팀 기준 v${base}보다 낮음 (keydocs 데이터 · 같은 프로젝트의 다른 페이지와 문법 · 옵션이 다를 수 있음)`,
    });
  }
  return out;
}

/** 파일 하나 검사. 검사 안 하는 확장자면 빈 배열 */
export function checkText(file: string, raw: string, project: Project = {}, opts: CheckOptions = {}): CheckResult[] {
  const kind = langOf(file);
  if (!kind) return [];
  // BOM은 위치 계산에서 빼요 (첫 줄 칸이 하나씩 밀려서)
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const findings = lint(kind.markup ? scriptOnly(text) : text, { lang: kind.lang, ...project });
  if (kind.markup && opts.resolveSrc) findings.push(...behindFindings(text, opts.resolveSrc));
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

export type Summary = {
  files: number;
  warnings: number;
  infos: number;
  /** 외부 코드로 보고 건너뛴 파일 (라이선스 주석 · 라이브러리 예제 · 데모 페이지) */
  skipped?: string[];
};

export function summarize(results: CheckResult[], files: number, skipped: string[] = []): Summary {
  return {
    files,
    warnings: results.filter((r) => r.severity === "warning").length,
    infos: results.filter((r) => r.severity === "info").length,
    ...(skipped.length ? { skipped } : {}),
  };
}

/** 프로젝트 파일에서 찾은 기준 버전 한 줄 (결과가 왜 이렇게 나왔는지 설명용). 없으면 빈 글자 */
export function versionLine(detected: Detected = {}): string {
  const parts = Object.values(detected).map((e) => `${LIB_LABEL[e.lib]} ${shownVersion(e.version)}`);
  return parts.length
    ? `기준 버전: ${parts.join(" · ")} (페이지에서 불러오는 버전을 못 찾은 파일용 기본값. 페이지별 <script> · node_modules가 우선)`
    : "";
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
  if (sum.skipped?.length) {
    const shown = sum.skipped.slice(0, 5).join(", ");
    lines.push(`외부 라이브러리로 보고 건너뜀 ${sum.skipped.length}개 (라이선스 주석 · 라이브러리 예제 페이지): ${shown}${sum.skipped.length > 5 ? " …" : ""}`);
  }
  return lines.join("\n") + "\n";
}

/** 에이전트 · CI용 JSON */
export const formatJson = (results: CheckResult[], sum: Summary, detected: Detected = {}) =>
  JSON.stringify({ summary: sum, versions: detected, results }, null, 2) + "\n";
