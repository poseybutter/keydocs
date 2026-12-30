import { allItems } from "../../src/data";
import { legacyRules } from "../../src/data/legacy";
import { compareVersions, parseRange } from "../../src/lib/version";
import { a11yFindings } from "./a11y";
import { withBuiltinTypes } from "./builtin";
import { applyRules, baselineVersions, type KeydocsConfig } from "./config";
import { withoutDisabled } from "./disable";
import { tr } from "./messages";
import { checkMixed, type Mixed } from "./mixed";
import { LIB_LABEL, lint, markupFindings, scriptOnly, type Finding, type LintLang } from "./lint";
import { nextFindings } from "./next";
import type { Project } from "./project";
import { tailwindFindings } from "./tailwind";
import { VULNERABLE, vulnerableFindings, withoutMarkupComments } from "./vulnerable";
import { scriptSrcsAt, shownVersion, VENDOR_LIBS, type Detected, type Found, type VendorLib } from "./vendor";

const EXT: Record<string, FileKind> = {
  ".js": { lang: "js" },
  ".mjs": { lang: "js" },
  ".cjs": { lang: "js" },
  ".ts": { lang: "js", ts: true },
  ".mts": { lang: "js", ts: true },
  ".cts": { lang: "js", ts: true },
  ".jsx": { lang: "jsx" },
  ".tsx": { lang: "jsx", ts: true },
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

export function langOf(path: string): FileKind | undefined {
  const name = path.toLowerCase();
  if (/\.min\.(js|css)$/.test(name) || name.endsWith(".d.ts")) return undefined;
  const ext = name.match(/\.[a-z]+$/)?.[0];
  const kind = ext ? EXT[ext] : undefined;
  if (name.endsWith(".module.css")) return { lang: "css", role: "module" };
  if (/(?:^|[\\/])tailwind\.config\.[cm]?[jt]s$/.test(name)) return { lang: "js", role: "config" };
  if (kind && /(?:^|[\\/])app[\\/](?:.*[\\/])?(?:page|layout|default|route)\.[jt]sx?$/.test(name)) return { ...kind, role: "app" };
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
  fix?: string;
  deprecated?: true;
  library?: string;
  version?: string;
  /** 버전을 찾은 곳 */
  basis?: { version: string; file: string; line?: number };
};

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
  resolveSrc?: (src: string) => Found | undefined;
  config?: KeydocsConfig;
  included?: string[];
  /** 옛 프로젝트의 모든 페이지에 표시되는 것 방지 */
  ownBaselineOnly?: boolean;
  mixed?: Mixed;
  upgrading?: boolean;
};

export type FileKind = { lang: LintLang; ts?: boolean; markup?: boolean; role?: "module" | "component" | "config" | "app" };

function behindFindings(text: string, resolveSrc: (src: string) => Found | undefined, config: KeydocsConfig | undefined, ownBaselineOnly = false): Finding[] {
  const out: Finding[] = [];
  for (const { src, start, end } of scriptSrcsAt(withoutMarkupComments(text))) {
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
      quiet: !own,
      message: own
        ? tr(`불러오는 버전(${loaded})이 keydocs.json에 정한 ${base}보다 낮습니다.`, `This page loads ${loaded}, which is older than the ${base} set in keydocs.json.`)
        : tr(
            `불러오는 버전(${loaded})이 keydocs 기준인 ${base}보다 낮습니다. 다른 버전을 기준으로 하려면 keydocs.json의 baseline에 적으세요.`,
            `This page loads ${loaded}, which is older than the keydocs baseline ${base}. To use another version, set baseline in keydocs.json.`
          ),
    });
  }
  return out;
}

const TYPE_CAUGHT = new Set(legacyRules.filter((r) => r.caughtByTypes).map((r) => r.id));
const LIB_OF = new Map(legacyRules.map((r) => [r.id, r]));

function shownByTypes(f: Finding, typed: Project["typed"] = {}): boolean {
  if (f.fromInstalledTypes) return true;
  const rule = TYPE_CAUGHT.has(f.code) ? LIB_OF.get(f.code)! : undefined;
  const version = rule && typed[rule.library];
  return !!version && compareVersions(version, rule.removedIn ?? rule.since) >= 0;
}

export function analyze(text: string, kind: FileKind, project: Project = {}, opts: CheckOptions = {}): Finding[] {
  const installed = { ...baselineVersions(opts.config?.baseline ?? {}), ...project.installed };
  const script = kind.markup ? scriptOnly(text) : text;
  const lintWith = (versions: typeof installed) => [
    ...(kind.lang === "css" ? [] : lint(script, withBuiltinTypes({ lang: kind.lang, ...project, installed: versions, upgrading: opts.upgrading }))),
    ...(kind.markup ? markupFindings(text, { lang: kind.lang, installed: versions }) : []),
    ...tailwindFindings(text, kind, versions.tailwind, opts.upgrading),
    ...nextFindings(text, kind, versions.next, project.nextConfig),
  ];
  const checked = checkMixed(lintWith(installed), opts.mixed ?? {}, (lib, version) => lintWith({ ...installed, [lib]: version }));
  const findings = kind.ts && opts.upgrading === undefined ? checked.filter((f) => !shownByTypes(f, project.typed)) : checked;
  if (kind.lang === "js" || kind.lang === "jsx") findings.push(...a11yFindings(text, script, opts.included));
  if (kind.lang !== "css" && kind.lang !== "scss" && opts.upgrading === undefined) findings.push(...vulnerableFindings(text, script, !!kind.markup, opts.resolveSrc));
  if (kind.markup && opts.resolveSrc) {
    const vulnerable = new Set(findings.filter((f) => f.code === VULNERABLE).map((f) => f.start));
    findings.push(...behindFindings(text, opts.resolveSrc, opts.config, opts.ownBaselineOnly).filter((f) => !f.quiet || !vulnerable.has(f.start)));
  }
  return withoutDisabled(text, applyRules(findings, opts.config?.rules ?? {}));
}

export function checkText(file: string, raw: string, project: Project = {}, opts: CheckOptions = {}): CheckResult[] {
  const kind = langOf(file);
  if (!kind) return [];
  // BOM 제외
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
        ...(f.quiet ? { deprecated: true as const } : {}),
        ...(f.library && f.version ? { library: f.library, version: f.version } : {}),
      };
    })
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

export type Summary = {
  files: number;
  warnings: number;
  infos: number;
  hidden?: number;
  skipped?: string[];
};

export function summarize(results: CheckResult[], files: number, skipped: string[] = [], hidden = 0): Summary {
  return {
    files,
    warnings: results.filter((r) => r.severity === "warning").length,
    infos: results.filter((r) => r.severity === "info").length,
    ...(hidden ? { hidden } : {}),
    ...(skipped.length ? { skipped } : {}),
  };
}

export function versionLine(detected: Detected = {}): string {
  const parts = Object.values(detected).map((e) => `${LIB_LABEL[e.lib]} ${shownVersion(e.version)}`);
  return parts.length
    ? `찾은 버전: ${parts.join(" · ")} (페이지에서 불러오는 버전을 못 찾은 파일용 기본값. 페이지별 <script> · node_modules가 우선)`
    : "";
}

export type UsedConfig = { file: string } & KeydocsConfig;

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

function headLines(detected: Detected, configs: UsedConfig[]): string[] {
  const head = versionLine(detected);
  return [...configs.map(configLine), ...(head ? [head] : [])];
}

function tailLines(sum: Summary): string[] {
  const out = [sum.warnings + sum.infos === 0 ? `✓ 파일 ${sum.files}개 검사, 문제 없음` : `파일 ${sum.files}개 검사: 경고 ${sum.warnings}개 · 정보 ${sum.infos}개`];
  if (sum.hidden) out.push(`아직 동작하는 옛 문법 · 낮은 버전 ${sum.hidden}곳 숨김 (보기: --deprecated)`);
  if (sum.skipped?.length) {
    const shown = sum.skipped.slice(0, 5).join(", ");
    out.push(`외부 라이브러리로 보고 건너뜀 ${sum.skipped.length}개 (라이선스 주석 · 라이브러리 예제 페이지): ${shown}${sum.skipped.length > 5 ? " …" : ""}`);
  }
  return out;
}

const GROUP_MIN = 10;
const GROUP_EXAMPLES = 3;

const severityText = (r: CheckResult) => (r.severity === "warning" ? "경고" : "정보");
const position = (r: CheckResult) => `${r.file}:${r.line}:${r.column}`;
export const basisSuffix = (r: CheckResult) => (r.basis ? ` (${r.basis.version}: ${r.basis.file}${r.basis.line ? `:${r.basis.line}` : ""})` : "");
const fixText = (r: CheckResult) => (r.fix !== undefined ? ` → ${r.fix}` : "");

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
  const lines = results.filter((r) => !grouped.has(r)).map((r) => `${position(r)}  ${severityText(r)}  ${r.message}${fixText(r)}${basisSuffix(r)}  [${r.code}]`);
  many.sort((a, b) => Number(b[0].severity === "warning") - Number(a[0].severity === "warning") || b.length - a.length);
  for (const g of many) {
    const first = g[0];
    const byFile = new Map<string, CheckResult>();
    for (const r of g) if (!byFile.has(r.file)) byFile.set(r.file, r);
    const fix = g.every((r) => r.fix === first.fix) ? fixText(first) : "";
    const examples = [...byFile.values()].slice(0, GROUP_EXAMPLES);
    lines.push(`${severityText(first)}  ${first.message}${fix}  [${first.code}]  ${g.length}곳 · 파일 ${byFile.size}개`);
    lines.push(...examples.map((r) => `    ${position(r)}`));
    lines.push(`    외 ${g.length - examples.length}곳`);
  }
  if (many.length) lines.push(`같은 내용 ${GROUP_MIN}곳 이상은 묶음 (전부 보기: --all)`);
  return lines;
}

export function formatText(results: CheckResult[], sum: Summary, detected: Detected = {}, configs: UsedConfig[] = [], { all = false } = {}): string {
  const lines = textLines(results, all);
  return [...headLines(detected, configs), ...lines, ...tailLines(sum)].join("\n") + "\n";
}

export const formatJson = (results: CheckResult[], sum: Summary, detected: Detected = {}, configs: UsedConfig[] = []) =>
  JSON.stringify({ summary: sum, ...(configs.length ? { configs } : {}), versions: detected, results }, null, 2) + "\n";

/** 속성 값은 콜론, 쉼표도 이스케이프 */
const ghText = (s: string) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const ghProp = (s: string) => ghText(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

export function formatGithub(results: CheckResult[], sum: Summary, detected: Detected = {}, configs: UsedConfig[] = []): string {
  const lines = results.map((r) => {
    const props = [`file=${ghProp(r.file)}`, `line=${r.line}`, `col=${r.column}`, `endLine=${r.endLine}`, `endColumn=${r.endColumn}`, `title=${ghProp(`keydocs ${r.code}`)}`];
    const fix = r.fix !== undefined ? ` → ${r.fix}` : "";
    const docs = r.docsUrl ? ` (${r.docsUrl})` : "";
    return `::${r.severity === "warning" ? "warning" : "notice"} ${props.join(",")}::${ghText(r.message + fix + basisSuffix(r) + docs)}`;
  });
  return [...headLines(detected, configs), ...lines, ...tailLines(sum)].join("\n") + "\n";
}
