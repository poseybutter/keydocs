// AI 코드 검사: 옛 문법 · 버전 안 맞음 · 설치된 타입에 없는 옵션 · 오타 의심. vscode 모듈 없이 글자만 보고 판단해요 (vitest로 테스트)
// 근거는 keydocs 데이터(since) · src/data/legacy.ts(공식 문서 확인) · 프로젝트에 설치된 .d.ts 세 가지뿐. 근거 없으면 안 띄워요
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
/** edits: 여러 곳을 같이 바꿔야 하는 수정 (없으면 밑줄 자리를 text로) */
export type Fix = { title: string; text: string; edits?: FixEdit[] };

export type Finding = {
  start: number;
  end: number;
  severity: Severity;
  /** 규칙 id (legacy) 또는 "unknown-option" · "typo" · "version" */
  code: string;
  message: string;
  /** VS Code에서 취소선 (deprecated · 옛 문법) */
  deprecated?: boolean;
  docsUrl?: string;
  fix?: Fix;
};

/** 파일 종류: js(ts 포함) · jsx(tsx) · scss · css(Tailwind만) */
export type LintLang = "js" | "jsx" | "scss" | "css";

export type LintEnv = {
  lang: LintLang;
  /** 프로젝트에 설치된 버전. 모르면 비워요 (옛 문법은 최신 기준으로 보고, 버전 검사는 안 함) */
  installed?: Partial<Record<Library, string>>;
  /** 설치된 .d.ts에서 읽은 옵션 키 (없으면 builtin.ts의 내장 공식 타입) */
  types?: Partial<Record<TypedLib, TypeKeys>>;
  /** types가 내장 공식 타입일 때 메시지 · 세기 (없으면 설치된 타입) */
  typeNotes?: Partial<Record<TypedLib, TypeNote>>;
  /** 버전 올리기 계획: upgradeOnly 규칙도 */
  upgrading?: boolean;
};

export const LIB_LABEL: Record<Library, string> = { swiper: "Swiper", gsap: "GSAP", lenis: "Lenis", jquery: "jQuery", react: "React", sass: "Sass", tailwind: "Tailwind CSS" };

/** 이 라이브러리를 쓰는 파일인지 (아니면 그 라이브러리 규칙은 안 봐요: 다른 코드의 .bind()에 안 걸리게) */
const USES: Record<Library, RegExp> = {
  swiper: /swiper/i,
  gsap: /\b(?:gsap|TweenMax|TweenLite|TimelineMax|TimelineLite|ScrollTrigger)\b/,
  lenis: /lenis/i,
  jquery: /\bjQuery\b|\$\s*\(|\$\.[a-z]/,
  react: /["']react(?:-dom)?(?:\/[\w-]+)?["']|\bReact\b/,
  sass: /[\s\S]/,
  tailwind: /\bclass(?:Name|List)?\b|@apply\b|@tailwind\b|tailwindcss|corePlugins|safelist/,
};

/** 새 JSX 방식(React 17+)은 import 없이도 React라서, React를 설치한 프로젝트의 .jsx · .tsx는 전부 */
export function usesLibrary(lib: Library, text: string, { lang, installed }: LintEnv): boolean {
  if (lib === "sass") return lang === "scss";
  return USES[lib].test(text) || (lib === "react" && lang === "jsx" && installed?.react !== undefined);
}

export const STATUS_TEXT: Record<LegacyStatus, string> = { removed: "에서 삭제", deprecated: "부터 deprecated", legacy: "부터 옛 문법" };

const STATUS_EN: Record<LegacyStatus, string> = { removed: "Removed in", deprecated: "Deprecated since", legacy: "Legacy syntax since" };
const replaceTitle = (to: string) => tr(`${to}(으)로 바꾸기`, `Replace with '${to}'`);

const libOfScope = (scope: Scope) => scope.split(".")[0] as Library;

/** 규칙이 이 파일 · 버전에 해당하는지 */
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
  // 설치 버전이 removedIn 이상이면 "삭제"로 (jQuery 3.2 deprecated → 4.0 삭제)
  const { status, since } = effectiveRule(rule, env?.installed?.[rule.library]);
  return {
    start,
    end,
    // 이미 삭제돼서 안 되는 것만 경고. 아직 동작하는 건(deprecated · 옛 문법) 정보: 옛 페이지에서 진짜 고장이 묻히지 않게
    severity: status === "removed" ? "warning" : "info",
    code: rule.id,
    message: isEnglish()
      ? `${STATUS_EN[status]} ${LIB_LABEL[rule.library]} ${since}: ${LEGACY_EN[rule.id]}`
      : `${LIB_LABEL[rule.library]} ${since}${STATUS_TEXT[status]}: ${rule.message}`,
    deprecated: status !== "removed",
    docsUrl: rule.docsUrl,
    fix: fixText === undefined ? undefined : { title: replaceTitle(fixText), text: fixText },
  };
}

type CodeRule = LegacyRule & { find: Extract<LegacyRule["find"], { code: RegExp }> };
const isCodeRule = (rule: LegacyRule): rule is CodeRule => "code" in rule.find;

/** 글자 규칙 하나를 src에서 찾기. text는 원래 글자 (test · fix가 봄), context는 라이브러리 흔적을 볼 글자 */
function ruleMatches(rule: CodeRule, src: string, text: string, env: LintEnv, context: string): Finding[] {
  if (!applies(rule, env, context)) return [];
  // d: 그룹 위치(indices)까지 → hit만 밑줄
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

/** 코드 글자 규칙 */
function codeFindings(text: string, env: LintEnv): Finding[] {
  const masked = mask(text);
  const withStrings = mask(text, true);
  return legacyRules.filter(isCodeRule).flatMap((rule) => ruleMatches(rule, rule.find.strings ? withStrings : masked, text, env, withStrings));
}

/**
 * 마크업 규칙(find.markup): HTML · JSP의 <script> · <style> · <!-- --> 밖 글자에서 (class 속성 같은 것).
 * JS 주석 처리(mask)는 https:// 같은 글자를 주석으로 잘못 볼 수 있어서 안 써요
 */
export function markupFindings(text: string, env: LintEnv): Finding[] {
  const blank = (s: string) => s.replace(/[^\n]/g, " ");
  const src = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, blank);
  return legacyRules.filter(isCodeRule).filter((rule) => rule.find.markup).flatMap((rule) => ruleMatches(rule, src, text, env, src));
}

/** 두 글자 거리 (편집 거리 + 이웃 글자 순서 바뀜도 1: dealy → delay) */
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

/**
 * 비슷한 이름 하나. 대소문자만 다르면 바로, 아니면 5~7글자 1자 · 8글자 이상 2자 차이까지.
 * 4글자 이하(loop · lerp)는 짧은 진짜 옵션과 헷갈려서 안 봐요
 */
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

/** 오타 검사를 하는 scope. GSAP 트윈 옵션은 CSS 속성을 아무거나 받아서 빼요 */
const TYPO_SCOPES = (scope: Scope) => scope !== "gsap";

/** 옵션 객체 키 검사 */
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
        if (f) out.push(f);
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

/** 설치된 버전보다 나중에 들어온 옵션 */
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
  // 나중 메이저에 있는 옵션이면 오타가 아니라 버전 문제
  if (later) return { start: key.start, end: key.end, severity: note!.severity, code: "unknown-option", message: `${note!.label} (${later})` };
  const name = `${LIB_LABEL[lib]}${installed ? ` ${installed}` : ""}`;
  const what = note ? note.label : tr(`설치된 ${name} 타입에 없는 옵션`, `Option not found in the installed ${name} types`);
  return {
    start: key.start,
    end: key.end,
    severity: note?.severity ?? "warning",
    code: "unknown-option",
    message: `${what}${near ? tr(`. ${near}의 오타?`, `. Did you mean '${near}'?`) : ""}`,
    fix: near ? { title: replaceTitle(near), text: near } : undefined,
  };
}

/** 파일 전체 검사. 위치 순, 같은 자리 중복은 하나만 */
export function lint(text: string, env: LintEnv): Finding[] {
  const all = [...keyFindings(text, env), ...codeFindings(text, env)].sort((a, b) => a.start - b.start || b.end - a.end);
  return all.filter((f, i) => i === 0 || f.start >= all[i - 1].end || f.start !== all[i - 1].start);
}

/** HTML · Vue · Svelte: <script> 안만 남기고 나머지는 공백 (글자 위치 그대로) */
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
