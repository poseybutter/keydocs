// 압축된 jQuery 플러그인에서 삭제된 기능 찾기. 원본 239개의 검사 결과와 비교해 검증 (2026-12-30)
import { effectiveRule, legacyRules } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";

type MinRule = { code: string; find: RegExp; /** 플러그인이 직접 정의한 경우 제외 */ unless?: RegExp };

const RULES: MinRule[] = [
  { code: "jquery-and-self", find: /\.andSelf\(/ },
  // S.UA.browser.msie 같은 다른 객체 제외
  { code: "jquery-browser", find: /(?<![.\w$])(?:\$|jQuery|[A-Za-z])\.browser\.(?:msie|mozilla|webkit|opera)\b/, unless: /\.browser\s*=[^=]/ },
  { code: "jquery-live", find: /\)\.(?:live|die)\(["']/ },
  // .success(함수)와 함께 쓰인 .error(함수)는 $.ajax() 결과
  { code: "jquery-load-shorthand", find: /\)\.(?:load|unload|error)\(function\b/, unless: /\.success\(function\b/ },
  { code: "jquery-ajax-success", find: /\.success\(function\b[^]*?\)\.error\(function\b/, unless: /\$http\b/ },
  { code: "jquery-size", find: /\)\.size\(\)/, unless: /\bsize\s*[:=]\s*function/ },
  { code: "jquery-remove-attr-checked", find: /\.removeAttr\(["'](?:checked|selected)["']\)/ },
  { code: "jquery-ready-event", find: /\(document\)\.(?:on|bind)\(["']ready["']/ },
  { code: "jquery-hover-event", find: /\.(?:on|off|bind|unbind|live|delegate)\((?:["'][^"']*["'],)?["']hover["']/ },
  { code: "jquery-toggle-functions", find: /\)\.toggle\(function\b/ },
  { code: "jquery-toggle-class-boolean", find: /\.toggleClass\((?:!0|!1|true|false)?\)/ },
];

/** jQuery 4에서 삭제. now 외에는 인자 필수 (문자열 s.trim() 제외) */
const STATIC: Record<string, string> = {
  "jquery-is-array": "isArray",
  "jquery-parse-json": "parseJSON",
  "jquery-now": "now",
  "jquery-trim": "trim",
  "jquery-is-function": "isFunction",
  "jquery-unique": "unique",
  "jquery-is-numeric": "isNumeric",
  "jquery-is-window": "isWindow",
  "jquery-type": "type",
  "jquery-node-name": "nodeName",
  "jquery-camel-case": "camelCase",
};

/** 압축으로 바뀐 $의 이름 (a.fn.slick → a) */
const jqueryNames = (text: string) => [...new Set([...text.matchAll(/(?<![.\w$])([\w$]+)\.(?:fn\b|(?:Deferred|inArray)\()/g)].map((m) => m[1]).concat("$", "jQuery"))].map((n) => n.replace(/\$/g, "\\$&")).join("|");

/** 플러그인이 직접 정의한 $.이름 제외 */
function staticRules(text: string): MinRule[] {
  const names = jqueryNames(text);
  return Object.entries(STATIC).map(([code, name]) => ({
    code,
    find: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}\(${name === "now" ? "" : String.raw`(?!\))`}`),
    unless: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}=[^=]`),
  }));
}

export type MinFinding = { code: string; message: string; docsUrl: string };

/** 옛 이름을 의도적으로 가진 jQuery Migrate 제외 */
export const isMinifiedPlugin = (path: string, text: string): boolean => /\.min\.js$/i.test(path) && /\.fn\b/.test(text) && !/migrate/i.test(path.split(/[\\/]/).pop()!);

/** 합쳐진 다른 라이브러리의 주석을 피하기 위해 파일 이름과 일치할 때만 */
export function pluginVersion(path: string, text: string): string | undefined {
  const [, before, version] = /^\s*\/\*([^]{0,200}?)\bv?(\d+\.\d+(?:\.\d+)?)/i.exec(text) ?? [];
  const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const name = letters(path.split(/[\\/]/).pop()!.replace(/\.js$/i, "").replace(/\b(?:jquery|min|concat|pkgd|custom)\b/gi, ""));
  return version && name && letters(before).includes(name) ? version : undefined;
}

/** from이 없으면 to에 없는 기능 전체 */
export function minifiedFindings(text: string, from: string | undefined, to: string, english: Record<string, string> | undefined): MinFinding[] {
  return [...RULES, ...staticRules(text)].flatMap(({ code, find, unless }) => {
    const rule = legacyRules.find((r) => r.id === code)!;
    const { status, since } = effectiveRule(rule, to);
    if (status !== "removed" || (from !== undefined && compareVersions(since, from) <= 0) || compareVersions(since, to) > 0 || !find.test(text) || unless?.test(text)) return [];
    return [{ code, message: `jQuery ${since}: ${english ? english[code] : rule.message}`, docsUrl: rule.docsUrl }];
  });
}
