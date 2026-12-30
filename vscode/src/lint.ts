// 근거: 데이터의 since · legacy.ts · 설치된 .d.ts. 근거가 없으면 표시 제외
import type { Library } from "../../src/types/item";
import { effectiveRule, legacyRules, type LegacyRule, type LegacyStatus } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import { OPTION_SCOPES, type OptionEntry } from "./options";
import { mask, scanObjects, type KeyAt, type Scope } from "./context";
import type { TypedLib, TypeKeys } from "./types";
import type { TypeNote } from "./builtin";
import { LEGACY_EN } from "../../src/data/legacy-en";
import { isEnglish, tr } from "./messages";
import { defaultPropsEdits, type FixEdit } from "./reactFix";
import { shownVersion } from "./vendor";

export type Severity = "warning" | "info";
/** edits: 여러 곳을 함께 바꾸는 수정 */
export type Fix = { title: string; text: string; edits?: FixEdit[] };

export type Finding = {
  start: number;
  end: number;
  severity: Severity;
  code: string;
  message: string;
  deprecated?: boolean;
  /** 아직 동작하는 코드: 에디터는 취소선만, CLI · 훅은 숨김 */
  quiet?: boolean;
  /** 설치된 .d.ts 기준이라 TypeScript 파일에서는 중복 */
  fromInstalledTypes?: boolean;
  docsUrl?: string;
  fix?: Fix;
};

export type LintLang = "js" | "jsx" | "scss" | "css";

export type LintEnv = {
  lang: LintLang;
  /** 모르면 생략: 옛 문법은 최신 기준, 버전 검사는 제외 */
  installed?: Partial<Record<Library, string>>;
  types?: Partial<Record<TypedLib, TypeKeys>>;
  /** 내장 공식 타입을 쓸 때의 메시지 · 세기 */
  typeNotes?: Partial<Record<TypedLib, TypeNote>>;
  /** upgradeOnly 규칙 포함 */
  upgrading?: boolean;
};

export const LIB_LABEL: Record<Library, string> = { swiper: "Swiper", gsap: "GSAP", lenis: "Lenis", jquery: "jQuery", react: "React", sass: "Sass", tailwind: "Tailwind CSS", next: "Next.js" };

/** 다른 라이브러리의 같은 이름 메서드 제외용 */
const USES: Record<Library, RegExp> = {
  swiper: /swiper/i,
  gsap: /\b(?:gsap|TweenMax|TweenLite|TimelineMax|TimelineLite|ScrollTrigger)\b/,
  lenis: /lenis/i,
  jquery: /\bjQuery\b|\$\s*\(|\$\.[a-z]/,
  react: /["']react(?:-dom)?(?:\/[\w-]+)?["']|\bReact\b/,
  sass: /[\s\S]/,
  tailwind: /\bclass(?:Name|List)?\b|@apply\b|@tailwind\b|tailwindcss|corePlugins|safelist/,
  next: /["']next(?:\/[\w-]+)*["']/,
};

/** React 17+ JSX는 import가 없으므로 설치 여부로 판단 */
export function usesLibrary(lib: Library, text: string, { lang, installed }: LintEnv): boolean {
  if (lib === "sass") return lang === "scss";
  return USES[lib].test(text) || (lib === "react" && lang === "jsx" && installed?.react !== undefined);
}

export const STATUS_TEXT: Record<LegacyStatus, string> = { removed: "에서 삭제", deprecated: "부터 deprecated", legacy: "부터 옛 문법" };

const STATUS_EN: Record<LegacyStatus, string> = { removed: "Removed in", deprecated: "Deprecated since", legacy: "Legacy syntax since" };
const replaceTitle = (to: string) => tr(`${to}(으)로 바꾸기`, `Replace with '${to}'`);

const libOfScope = (scope: Scope) => scope.split(".")[0] as Library;

function applies(rule: LegacyRule, env: LintEnv, text: string): boolean {
  if (env.lang === "css" || (rule.upgradeOnly && !env.upgrading)) return false;
  const scss = rule.library === "sass";
  if (scss !== (env.lang === "scss")) return false;
  if (rule.jsxOnly && env.lang !== "jsx") return false;
  if (!usesLibrary(rule.library, text, env)) return false;
  const v = env.installed?.[rule.library];
  return v === undefined || compareVersions(v, rule.since) >= 0;
}

export function ruleFinding(rule: LegacyRule, start: number, end: number, fixText: string | undefined, env?: LintEnv): Finding {
  const { status, since } = effectiveRule(rule, env?.installed?.[rule.library]);
  return {
    start,
    end,
    // 삭제된 기능만 경고, 동작하는 옛 문법은 정보
    severity: status === "removed" ? "warning" : "info",
    code: rule.id,
    message: isEnglish()
      ? `${STATUS_EN[status]} ${LIB_LABEL[rule.library]} ${since}: ${LEGACY_EN[rule.id]}`
      : `${LIB_LABEL[rule.library]} ${since}${STATUS_TEXT[status]}: ${rule.message}`,
    deprecated: status !== "removed",
    quiet: status !== "removed",
    docsUrl: rule.docsUrl,
    fix: fixText === undefined ? undefined : { title: replaceTitle(fixText), text: fixText },
  };
}

type CodeRule = LegacyRule & { find: Extract<LegacyRule["find"], { code: RegExp }> };
const isCodeRule = (rule: LegacyRule): rule is CodeRule => "code" in rule.find;

/** text: 원본 · context: 라이브러리 사용 여부 확인용 */
function ruleMatches(rule: CodeRule, src: string, text: string, env: LintEnv, context: string): Finding[] {
  if (!applies(rule, env, context)) return [];
  // d 플래그: 그룹 위치 확인용
  const re = new RegExp(rule.find.code.source, rule.find.code.flags.replace(/[gd]/g, "") + "gd");
  return [...src.matchAll(re)]
    .filter((m) => !rule.test || rule.test(m, text))
    .map((m) => {
      const [start, end] = m.indices?.groups?.hit ?? [m.index, m.index + m[0].length];
      const fix = typeof rule.fix === "function" ? rule.fix(m, text) : rule.fix;
      const found = ruleFinding(rule, start, end, fix, env);
      const edits = rule.id === "react-default-props" ? defaultPropsEdits(text, m.groups!.name) : undefined;
      if (edits) {
        const moved = edits.flatMap((e) => (e.text ? [text.slice(0, e.start).match(/[\w$]+$/)![0] + e.text] : []));
        found.fix = { title: tr("매개변수 기본값으로 옮기기", "Move to default parameters"), text: `{ ${moved.join(", ")} }`, edits };
      }
      return found;
    });
}

function codeFindings(text: string, env: LintEnv): Finding[] {
  const masked = mask(text);
  const withStrings = mask(text, true);
  return legacyRules.filter(isCodeRule).flatMap((rule) => ruleMatches(rule, rule.find.strings ? withStrings : masked, text, env, withStrings));
}

/** https:// 가 주석으로 처리되므로 mask() 사용 금지 */
export function markupFindings(text: string, env: LintEnv): Finding[] {
  const blank = (s: string) => s.replace(/[^\n]/g, " ");
  const src = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, blank);
  return legacyRules.filter(isCodeRule).filter((rule) => rule.find.markup).flatMap((rule) => ruleMatches(rule, src, text, env, src));
}

/** 이웃 글자 교환도 거리 1 (dealy → delay) */
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** 4글자 이하는 실제 옵션과 혼동되어 제외 */
export function closest(key: string, candidates: Iterable<string>): string | undefined {
  const lower = key.toLowerCase();
  let best: string | undefined;
  let bestD = Infinity;
  for (const c of candidates) {
    if (c === key) return undefined;
    if (c.toLowerCase() === lower) return c;
    if (key.length < 5) continue;
    const d = distance(lower, c.toLowerCase());
    if (d < bestD) [best, bestD] = [c, d];
  }
  const limit = key.length >= 8 ? 2 : 1;
  return bestD <= limit ? best : undefined;
}

/** GSAP 트윈은 CSS 속성을 모두 허용하므로 제외 */
const TYPO_SCOPES = (scope: Scope) => scope !== "gsap";

function keyFindings(text: string, env: LintEnv): Finding[] {
  if (env.lang === "scss") return [];
  const typeScopes = (scope: Scope) => env.types?.[libOfScope(scope) as TypedLib]?.get(scope);
  const known = (scope: Scope) => OPTION_SCOPES.has(scope) || typeScopes(scope) !== undefined;
  const withStrings = mask(text, true);
  const keyRules = legacyRules.filter(
    (r): r is LegacyRule & { find: { scope: string; key: string } } => "scope" in r.find && applies(r, env, withStrings)
  );
  const out: Finding[] = [];
  for (const obj of scanObjects(mask(text), known)) {
    const lib = libOfScope(obj.scope);
    const entries = OPTION_SCOPES.get(obj.scope) ?? [];
    const typed = typeScopes(obj.scope);
    const installed = env.installed?.[lib];
    for (const key of obj.keys) {
      const rule = keyRules.find((r) => r.find.scope === obj.scope && r.find.key === key.name);
      if (rule) {
        out.push(ruleFinding(rule, key.start, key.end, typeof rule.fix === "string" ? rule.fix : undefined, env));
        continue;
      }
      const entry = entries.find((e) => e.key === key.name);
      if (entry) {
        const f = versionFinding(entry, key, lib, installed);
        if (f) out.push(typed && !env.typeNotes?.[lib as TypedLib] ? { ...f, fromInstalledTypes: true } : f);
        continue;
      }
      if (typed) {
        if (!typed.has(key.name)) out.push(unknownFinding(key, obj.scope, lib, installed, typed, env.typeNotes?.[lib as TypedLib]));
        continue;
      }
      if (!TYPO_SCOPES(obj.scope)) continue;
      const near = closest(key.name, entries.map((e) => e.key));
      if (near) {
        out.push({
          start: key.start,
          end: key.end,
          severity: "info",
          code: "typo",
          message: tr(
            `${LIB_LABEL[lib]} 옵션 ${near}의 오타? (설치된 타입을 못 읽어서 keydocs 데이터 기준)`,
            `Possible typo. Did you mean '${near}'? (based on keydocs data; installed ${LIB_LABEL[lib]} types could not be read)`
          ),
          fix: { title: replaceTitle(near), text: near },
        });
      }
    }
  }
  return out;
}

function versionFinding(e: OptionEntry, key: KeyAt, lib: Library, installed: string | undefined): Finding | undefined {
  const since = e.item.since?.replace(/^v/, "");
  if (!installed || !since || compareVersions(installed, since) >= 0) return undefined;
  return {
    start: key.start,
    end: key.end,
    severity: "warning",
    code: "version",
    message: tr(`${LIB_LABEL[lib]} ${shownVersion(installed)}에 없는 옵션 (${since}부터)`, `Not available in ${LIB_LABEL[lib]} ${shownVersion(installed)} (added in ${since})`),
    docsUrl: e.item.docsUrl,
  };
}

function unknownFinding(
  key: KeyAt,
  scope: Scope,
  lib: Library,
  installed: string | undefined,
  typed: Set<string>,
  note: TypeNote | undefined
): Finding {
  const near = closest(key.name, typed);
  const later = note?.later?.(scope, key.name);
  if (later) return { start: key.start, end: key.end, severity: note!.severity, code: "unknown-option", message: `${note!.label} (${later})` };
  const name = `${LIB_LABEL[lib]}${installed ? ` ${installed}` : ""}`;
  const what = note ? note.label : tr(`설치된 ${name} 타입에 없는 옵션`, `Option not found in the installed ${name} types`);
  return {
    start: key.start,
    end: key.end,
    severity: note?.severity ?? "warning",
    code: "unknown-option",
    fromInstalledTypes: !note,
    message: `${what}${near ? tr(`. ${near}의 오타?`, `. Did you mean '${near}'?`) : ""}`,
    fix: near ? { title: replaceTitle(near), text: near } : undefined,
  };
}

export function lint(text: string, env: LintEnv): Finding[] {
  const all = [...keyFindings(text, env), ...codeFindings(text, env)].sort((a, b) => a.start - b.start || b.end - a.end);
  return all.filter((f, i) => i === 0 || f.start >= all[i - 1].end || f.start !== all[i - 1].start);
}

/** <script> 밖을 공백으로 치환 (위치 유지) */
export function scriptOnly(text: string): string {
  let out = "";
  let at = 0;
  for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    const bodyStart = m.index! + m[0].indexOf(">") + 1;
    out += blankOut(text.slice(at, bodyStart)) + m[1];
    at = bodyStart + m[1].length;
  }
  return out + blankOut(text.slice(at));
}

const blankOut = (s: string) => s.replace(/[^\n]/g, " ");
