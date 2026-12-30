// keydocs check 핵심: 파일 글자 + 프로젝트 정보 → 줄 · 칸 위치가 붙은 검사 결과, 사람용 · JSON 출력.
// 파일 읽기 · 폴더 돌기는 cli.ts (Node), 여기는 vitest로 테스트하는 순수 함수만
import { allItems } from "../../src/data";
import { compareVersions, parseRange } from "../../src/lib/version";
import { a11yFindings } from "./a11y";
import { withBuiltinTypes } from "./builtin";
import { applyRules, baselineVersions, type KeydocsConfig } from "./config";
import { withoutDisabled } from "./disable";
import { tr } from "./messages";
import { checkMixed, type Mixed } from "./mixed";
import { LIB_LABEL, lint, markupFindings, scriptOnly, type Finding, type LintLang } from "./lint";
import type { Project } from "./project";
import { tailwindFindings } from "./tailwind";
import { scriptSrcsAt, shownVersion, VENDOR_LIBS, type Detected, type Found, type VendorLib } from "./vendor";

/** 확장자 → 검사 언어. markup은 <script> 안만 (JSP · PHP 같은 서버 템플릿도 HTML처럼) */
const EXT: Record<string, FileKind> = {
  ".js": { lang: "js" },
  ".mjs": { lang: "js" },
  ".cjs": { lang: "js" },
  ".ts": { lang: "js" },
  ".mts": { lang: "js" },
  ".cts": { lang: "js" },
  ".jsx": { lang: "jsx" },
  ".tsx": { lang: "jsx" },
  ".scss": { lang: "scss" },
  ".css": { lang: "css" },
  ".html": { lang: "js", markup: true },
  ".htm": { lang: "js", markup: true },
  ".vue": { lang: "js", markup: true, role: "component" },
  ".svelte": { lang: "js", markup: true, role: "component" },
  ".jsp": { lang: "js", markup: true },
  ".php": { lang: "js", markup: true },
};

export const CHECK_EXTS = Object.keys(EXT);

/** 파일 이름 → 검사 언어. 검사 안 하는 파일(.min.js 등)은 undefined */
export function langOf(path: string): FileKind | undefined {
  const name = path.toLowerCase();
  if (/\.min\.(js|css)$/.test(name) || name.endsWith(".d.ts")) return undefined;
  const ext = name.match(/\.[a-z]+$/)?.[0];
  const kind = ext ? EXT[ext] : undefined;
  if (name.endsWith(".module.css")) return { lang: "css", role: "module" };
  if (/(?:^|[\\/])tailwind\.config\.[cm]?[jt]s$/.test(name)) return { lang: "js", role: "config" };
  return kind;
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
 * keydocs 데이터 기준 버전: library.versionRange 최솟값 (Swiper ">=14 <15" → 14, jQuery ">=3.7 <4" → 3.7).
 * keydocs.json baseline이 없을 때 낮은 버전 경고 기준
 */
export const DATA_BASELINE: Partial<Record<VendorLib, string>> = (() => {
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
  /** 마크업의 <script src> → 라이브러리 버전 (CLI가 파일 이름 · 주석으로 알아냄). 있으면 기준보다 낮은 버전도 검사 */
  resolveSrc?: (src: string) => Found | undefined;
  /** keydocs.json (+ 에디터 설정): 기준 버전 · 규칙 */
  config?: KeydocsConfig;
  /** include한 파일들의 글자 (include.ts): 정지 버튼이 거기 있으면 인정 */
  included?: string[];
  /** 낮은 버전 알림을 사용자가 baseline을 정했을 때만 (에디터: 옛 버전 프로젝트의 모든 페이지가 칠해지지 않게) */
  ownBaselineOnly?: boolean;
  /** 버전이 다른 페이지들이 같이 쓰는 파일 (vendor.ts mixedOf): 그 버전 전부로 검사 */
  mixed?: Mixed;
  /** 버전 올리기 계획: 옛 버전에서 넘어올 때만 문제인 규칙도 (legacy.ts upgradeOnly) */
  upgrading?: boolean;
};

/** role: Tailwind 검사에서 자리를 가려요 (CSS 모듈 · .vue/.svelte · tailwind.config) */
export type FileKind = { lang: LintLang; markup?: boolean; role?: "module" | "component" | "config" };

/** <script src>로 기준보다 낮은 버전을 불러오는 곳 (AI가 학습 시점 버전을 CDN으로 끌어오는 경우) */
function behindFindings(text: string, resolveSrc: (src: string) => Found | undefined, config: KeydocsConfig | undefined, ownBaselineOnly = false): Finding[] {
  const out: Finding[] = [];
  for (const { src, start, end } of scriptSrcsAt(text)) {
    const found = resolveSrc(src);
    if (!found) continue;
    const own = config?.baseline[found.lib];
    const base = own ?? (ownBaselineOnly ? undefined : DATA_BASELINE[found.lib]);
    if (!base || compareVersions(found.version, base) >= 0) continue;
    const loaded = `${LIB_LABEL[found.lib]} ${shownVersion(found.version)}`;
    out.push({
      start,
      end,
      severity: "info",
      code: "version-behind",
      message: own
        ? tr(`${loaded} 불러옴: keydocs.json 기준 v${base}보다 낮음`, `Loads ${loaded}, which is below your baseline v${base}`)
        : tr(
            `${loaded} 불러옴: keydocs 기준 v${base}보다 낮음 (프로젝트 기준이 다르면 keydocs.json baseline에)`,
            `Loads ${loaded}, which is below the keydocs baseline v${base} (set baseline in keydocs.json if your project differs)`
          ),
    });
  }
  return out;
}

/** 글자 하나 검사 (CLI · 훅 · VS Code 확장 공용). 위치는 글자 번호 */
export function analyze(text: string, kind: FileKind, project: Project = {}, opts: CheckOptions = {}): Finding[] {
  // 기준 버전은 맨 아래: 페이지 · node_modules에서 실제로 찾은 버전이 우선
  const installed = { ...baselineVersions(opts.config?.baseline ?? {}), ...project.installed };
  const script = kind.markup ? scriptOnly(text) : text;
  /** 버전에 따라 달라지는 검사 */
  const lintWith = (versions: typeof installed) => [
    // 설치된 .d.ts가 없으면 내장 공식 타입 (그 버전 메이저, 버전 모르면 전부 합친 것)
    ...(kind.lang === "css" ? [] : lint(script, withBuiltinTypes({ lang: kind.lang, ...project, installed: versions, upgrading: opts.upgrading }))),
    ...(kind.markup ? markupFindings(text, { lang: kind.lang, installed: versions }) : []),
    ...tailwindFindings(text, kind, versions.tailwind, opts.upgrading),
  ];
  const findings = checkMixed(lintWith(installed), opts.mixed ?? {}, (lib, version) => lintWith({ ...installed, [lib]: version }));
  if (kind.lang === "js" || kind.lang === "jsx") findings.push(...a11yFindings(text, script, opts.included));
  if (kind.markup && opts.resolveSrc) findings.push(...behindFindings(text, opts.resolveSrc, opts.config, opts.ownBaselineOnly));
  return withoutDisabled(text, applyRules(findings, opts.config?.rules ?? {}));
}

/** 파일 하나 검사 → 줄 · 칸. 검사 안 하는 확장자면 빈 배열 */
export function checkText(file: string, raw: string, project: Project = {}, opts: CheckOptions = {}): CheckResult[] {
  const kind = langOf(file);
  if (!kind) return [];
  // BOM은 위치 계산에서 빼요 (첫 줄 칸이 하나씩 밀려서)
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const at = positioner(text);
  return analyze(text, kind, project, opts)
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

/** 프로젝트 파일에서 찾은 버전 한 줄 (결과가 왜 이렇게 나왔는지 설명용). 없으면 빈 글자 */
export function versionLine(detected: Detected = {}): string {
  const parts = Object.values(detected).map((e) => `${LIB_LABEL[e.lib]} ${shownVersion(e.version)}`);
  return parts.length
    ? `찾은 버전: ${parts.join(" · ")} (페이지에서 불러오는 버전을 못 찾은 파일용 기본값. 페이지별 <script> · node_modules가 우선)`
    : "";
}

/** 검사에 쓴 keydocs.json (출력 맨 위에 어떤 설정이 적용됐는지 보여 주려고) */
export type UsedConfig = { file: string } & KeydocsConfig;

/** keydocs.json 한 줄: "keydocs.json: 기준 Swiper 11 · jQuery 1.12 · 규칙 끔 version-behind" */
export function configLine(c: UsedConfig): string {
  const base = Object.entries(c.baseline).map(([lib, v]) => `${LIB_LABEL[lib as keyof typeof LIB_LABEL]} ${v}`);
  const off = Object.entries(c.rules).filter(([, v]) => v === "off").map(([id]) => id);
  const changed = Object.entries(c.rules).filter(([, v]) => v !== "off").map(([id, v]) => `${id}=${v}`);
  const parts = [
    base.length ? `기준 ${base.join(" · ")}` : "",
    off.length ? `규칙 끔 ${off.join(" · ")}` : "",
    changed.length ? `규칙 세기 ${changed.join(" · ")}` : "",
  ].filter(Boolean);
  return `${c.file}: ${parts.join(" / ") || "설정 없음"}`;
}

/** 맨 위 줄: 적용된 keydocs.json · 찾은 버전 */
function headLines(detected: Detected, configs: UsedConfig[]): string[] {
  const head = versionLine(detected);
  return [...configs.map(configLine), ...(head ? [head] : [])];
}

/** 맨 아래 줄: 개수 요약 · 건너뛴 외부 코드 (sum 기준) */
function tailLines(sum: Summary): string[] {
  const out = [sum.warnings + sum.infos === 0 ? `✓ 파일 ${sum.files}개 검사, 문제 없음` : `파일 ${sum.files}개 검사: 경고 ${sum.warnings}개 · 정보 ${sum.infos}개`];
  if (sum.skipped?.length) {
    const shown = sum.skipped.slice(0, 5).join(", ");
    out.push(`외부 라이브러리로 보고 건너뜀 ${sum.skipped.length}개 (라이선스 주석 · 라이브러리 예제 페이지): ${shown}${sum.skipped.length > 5 ? " …" : ""}`);
  }
  return out;
}

/** 같은 내용이 이만큼이면 사람용 출력에서 묶음 (version-behind · Sass @import가 결과를 덮어서) */
const GROUP_MIN = 10;
const GROUP_EXAMPLES = 3;

const severityText = (r: CheckResult) => (r.severity === "warning" ? "경고" : "정보");
const position = (r: CheckResult) => `${r.file}:${r.line}:${r.column}`;
const fixText = (r: CheckResult) => (r.fix !== undefined ? ` → ${r.fix}` : "");

/** 같은 규칙 · 메시지끼리 묶기: 적은 건 한 줄씩, 많은 건 곳 수 · 파일 수 · 예시 위치 */
function textLines(results: CheckResult[], all: boolean): string[] {
  const groups = new Map<string, CheckResult[]>();
  for (const r of results) {
    const key = `${r.severity}|${r.code}|${r.message}`;
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  const many = all ? [] : [...groups.values()].filter((g) => g.length >= GROUP_MIN);
  const grouped = new Set(many.flat());
  const lines = results.filter((r) => !grouped.has(r)).map((r) => `${position(r)}  ${severityText(r)}  ${r.message}${fixText(r)}  [${r.code}]`);
  // 경고 먼저, 같으면 많은 것 먼저
  many.sort((a, b) => Number(b[0].severity === "warning") - Number(a[0].severity === "warning") || b.length - a.length);
  for (const g of many) {
    const first = g[0];
    const byFile = new Map<string, CheckResult>();
    for (const r of g) if (!byFile.has(r.file)) byFile.set(r.file, r);
    // 바꿀 글자가 곳마다 다르면 적지 않음
    const fix = g.every((r) => r.fix === first.fix) ? fixText(first) : "";
    const examples = [...byFile.values()].slice(0, GROUP_EXAMPLES);
    lines.push(`${severityText(first)}  ${first.message}${fix}  [${first.code}]  ${g.length}곳 · 파일 ${byFile.size}개`);
    lines.push(...examples.map((r) => `    ${position(r)}`));
    lines.push(`    외 ${g.length - examples.length}곳`);
  }
  if (many.length) lines.push(`같은 내용 ${GROUP_MIN}곳 이상은 묶음 (전부 보기: --all)`);
  return lines;
}

/** 사람용 출력: 파일:줄:칸  경고  메시지  [규칙] (터미널 · 에디터가 파일 위치로 바로 이동) */
export function formatText(results: CheckResult[], sum: Summary, detected: Detected = {}, configs: UsedConfig[] = [], { all = false } = {}): string {
  const lines = textLines(results, all);
  return [...headLines(detected, configs), ...lines, ...tailLines(sum)].join("\n") + "\n";
}

/** 에이전트 · CI용 JSON */
export const formatJson = (results: CheckResult[], sum: Summary, detected: Detected = {}, configs: UsedConfig[] = []) =>
  JSON.stringify({ summary: sum, ...(configs.length ? { configs } : {}), versions: detected, results }, null, 2) + "\n";

/** GitHub Actions 메시지 글자: % · 줄바꿈 이스케이프 (속성 값은 : · ,도) */
const ghText = (s: string) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const ghProp = (s: string) => ghText(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

/**
 * GitHub Actions 출력: ::warning / ::notice → PR 화면 해당 줄에 표시.
 * 파일 경로는 저장소 맨 위 기준이어야 해서 저장소 맨 위에서 실행 (Actions 기본 작업 폴더)
 */
export function formatGithub(results: CheckResult[], sum: Summary, detected: Detected = {}, configs: UsedConfig[] = []): string {
  const lines = results.map((r) => {
    const props = [`file=${ghProp(r.file)}`, `line=${r.line}`, `col=${r.column}`, `endLine=${r.endLine}`, `endColumn=${r.endColumn}`, `title=${ghProp(`keydocs ${r.code}`)}`];
    const fix = r.fix !== undefined ? ` → ${r.fix}` : "";
    const docs = r.docsUrl ? ` (${r.docsUrl})` : "";
    return `::${r.severity === "warning" ? "warning" : "notice"} ${props.join(",")}::${ghText(r.message + fix + docs)}`;
  });
  // 요약 · 적용된 설정은 사람이 읽는 줄로 (Actions 로그에 그대로)
  return [...headLines(detected, configs), ...lines, ...tailLines(sum)].join("\n") + "\n";
}
