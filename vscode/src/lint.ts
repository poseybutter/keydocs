import type { Library } from "../../src/types/item";
import { effectiveRule, legacyRules, type LegacyRule } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import { OPTION_SCOPES, type OptionEntry } from "./options";
import { mask, scanObjects, type KeyAt, type Scope } from "./context";
import type { TypedLib, TypeKeys } from "./types";
import type { TypeNote } from "./builtin";
import { legacyText } from "../../src/lib/legacyText";
import { isEnglish, tr } from "./messages";
import { defaultPropsEdits, type FixEdit } from "./reactFix";
import { shownVersion } from "./vendor";

export type Severity = "warning" | "info";
export type Fix = { title: string; text: string; edits?: FixEdit[] };

export type Finding = {
  start: number;
  end: number;
  severity: Severity;
  code: string;
  message: string;
  deprecated?: boolean;
  /** 에디터는 취소선만, CLI와 훅은 숨김 */
  quiet?: boolean;
  fromInstalledTypes?: boolean;
  docsUrl?: string;
  fix?: Fix;
  library?: Library;
  /** 검사에 쓴 버전 */
  version?: string;
};

export type LintLang = "js" | "jsx" | "scss" | "css";

export type LintEnv = {
  lang: LintLang;
  installed?: Partial<Record<Library, string>>;
  types?: Partial<Record<TypedLib, TypeKeys>>;
  typeNotes?: Partial<Record<TypedLib, TypeNote>>;
  upgrading?: boolean;
};

export const LIB_LABEL: Record<Library, string> = { swiper: "Swiper", gsap: "GSAP", lenis: "Lenis", jquery: "jQuery", react: "React", sass: "Sass", tailwind: "Tailwind CSS", next: "Next.js" };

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

/** React 17+는 import 없이 JSX 사용 */
export function usesLibrary(lib: Library, text: string, { lang, installed }: LintEnv): boolean {
  if (lib === "sass") return lang === "scss";
  return USES[lib].test(text) || (lib === "react" && lang === "jsx" && installed?.react !== undefined);
}


const replaceTitle = (to: string) => tr(`'${to}'로 바꾸기`, `Replace with '${to}'`);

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
    severity: status === "removed" ? "warning" : "info",
    code: rule.id,
    message: legacyText(rule, { status, since }, isEnglish() ? "en" : "ko"),
    deprecated: status !== "removed",
    quiet: status !== "removed",
    docsUrl: rule.docsUrl,
    library: rule.library,
    version: env?.installed?.[rule.library],
    fix: fixText === undefined ? undefined : { title: replaceTitle(fixText), text: fixText },
  };
}

const isRemoved = (rule: LegacyRule, env: LintEnv) => {
  const v = env.installed?.[rule.library];
  return !!v && !!rule.removedIn && compareVersions(v, rule.removedIn) >= 0;
};

type CodeRule = LegacyRule & { find: Extract<LegacyRule["find"], { code: RegExp }> };
const isCodeRule = (rule: LegacyRule): rule is CodeRule => "code" in rule.find;

function ruleMatches(rule: CodeRule, src: string, text: string, env: LintEnv, context: string): Finding[] {
  if (!applies(rule, env, context)) return [];
  const re = new RegExp(rule.find.code.source, rule.find.code.flags.replace(/[gd]/g, "") + "gd");
  return [...src.matchAll(re)]
    .filter((m) => (!rule.test || rule.test(m, text)) && !(isRemoved(rule, env) && !env.upgrading && rule.validAfterRemoval?.(m, text)))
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

/** https://가 주석으로 처리되어 mask() 사용 불가 */
export function markupFindings(text: string, env: LintEnv): Finding[] {
  const blank = (s: string) => s.replace(/[^\n]/g, " ");
  const src = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, blank);
  return legacyRules.filter(isCodeRule).filter((rule) => rule.find.markup).flatMap((rule) => ruleMatches(rule, src, text, env, src));
}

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

/** 4글자 이하는 실제 옵션과 헷갈림 */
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
            `혹시 ${near}인가요? 설치된 ${LIB_LABEL[lib]} 타입을 읽지 못해 자주 쓰는 옵션과 비교했습니다.`,
            `Did you mean '${near}'? The installed ${LIB_LABEL[lib]} types couldn't be read, so this was compared with commonly used options.`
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
    message: tr(`${LIB_LABEL[lib]} ${shownVersion(installed)}에는 없는 옵션입니다. ${since}부터 쓸 수 있습니다.`, `${LIB_LABEL[lib]} ${shownVersion(installed)} doesn't have this option. It was added in ${since}.`),
    docsUrl: e.item.docsUrl,
    library: lib,
    version: installed,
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
  if (later) return { start: key.start, end: key.end, severity: note!.severity, code: "unknown-option", message: `${note!.label} ${later}`, library: lib, version: installed };
  const name = `${LIB_LABEL[lib]}${installed ? ` ${installed}` : ""}`;
  const what = note ? note.label : tr(`설치된 ${name}에는 없는 옵션입니다.`, `The installed ${name} doesn't have this option.`);
  return {
    start: key.start,
    end: key.end,
    severity: note?.severity ?? "warning",
    code: "unknown-option",
    fromInstalledTypes: !note,
    library: lib,
    version: installed,
    message: `${what}${near ? tr(` 혹시 ${near}인가요?`, ` Did you mean '${near}'?`) : ""}`,
    fix: near ? { title: replaceTitle(near), text: near } : undefined,
  };
}

export function lint(text: string, env: LintEnv): Finding[] {
  const all = [...keyFindings(text, env), ...codeFindings(text, env)].sort((a, b) => a.start - b.start || b.end - a.end);
  return all.filter((f, i) => i === 0 || f.start >= all[i - 1].end || f.start !== all[i - 1].start);
}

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
