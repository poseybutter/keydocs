// 압축된 jQuery 플러그인(.min.js)에서 확실한 것만 찾기: 버전 올리기 계획용.
// 이름이 한 글자로 줄어 있어서 일반 규칙은 못 써요. 2026-12-29 실제 플러그인 121개로 오탐을 보고 고른 모양.
// 2026-12-30 npm 플러그인 239개의 원본(.js) 검사 결과와 비교: jQuery 4 규칙이 찾은 130건 중 오탐 0
import { effectiveRule, legacyRules } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";

type MinRule = { code: string; find: RegExp; /** 플러그인이 같은 이름을 직접 만들어 쓰면 아님 */ unless?: RegExp };

const RULES: MinRule[] = [
  { code: "jquery-and-self", find: /\.andSelf\(/ },
  // e.browser.msie: 앞이 짧은 이름 하나일 때만 (S.UA.browser.msie · o.browser.name 같은 다른 객체 제외)
  { code: "jquery-browser", find: /(?<![.\w$])(?:\$|jQuery|[A-Za-z])\.browser\.(?:msie|mozilla|webkit|opera)\b/, unless: /\.browser\s*=[^=]/ },
  { code: "jquery-live", find: /\)\.(?:live|die)\(["']/ },
  // .success(함수)가 같이 있으면 .error(함수)는 이벤트가 아니라 $.ajax() 결과에 붙인 것 (formValidation)
  { code: "jquery-load-shorthand", find: /\)\.(?:load|unload|error)\(function\b/, unless: /\.success\(function\b/ },
  { code: "jquery-ajax-success", find: /\.success\(function\b[^]*?\)\.error\(function\b/, unless: /\$http\b/ },
  { code: "jquery-size", find: /\)\.size\(\)/, unless: /\bsize\s*[:=]\s*function/ },
  // 글자(문자열)는 압축해도 그대로 남아요
  { code: "jquery-remove-attr-checked", find: /\.removeAttr\(["'](?:checked|selected)["']\)/ },
  { code: "jquery-ready-event", find: /\(document\)\.(?:on|bind)\(["']ready["']/ },
  { code: "jquery-hover-event", find: /\.(?:on|off|bind|unbind|live|delegate)\((?:["'][^"']*["'],)?["']hover["']/ },
  { code: "jquery-toggle-functions", find: /\)\.toggle\(function\b/ },
  { code: "jquery-toggle-class-boolean", find: /\.toggleClass\((?:!0|!1|true|false)?\)/ },
];

/** jQuery 4에서 없어진 $.이름(값). now 말고는 인자가 있을 때만: 글자의 s.trim()과 헷갈리지 않게 */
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

/** 압축하면서 $가 바뀐 이름: a.fn.slick = … → a. jQuery에만 있는 $.Deferred( · $.inArray( 앞도 */
const jqueryNames = (text: string) => [...new Set([...text.matchAll(/(?<![.\w$])([\w$]+)\.(?:fn\b|(?:Deferred|inArray)\()/g)].map((m) => m[1]).concat("$", "jQuery"))].map((n) => n.replace(/\$/g, "\\$&")).join("|");

/** 이 파일에서 쓰는 $.이름 규칙들. 플러그인이 $.이름을 직접 만들어 두면(a.trim = a.trim || …) 4에서도 동작 */
function staticRules(text: string): MinRule[] {
  const names = jqueryNames(text);
  return Object.entries(STATIC).map(([code, name]) => ({
    code,
    find: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}\(${name === "now" ? "" : String.raw`(?!\))`}`),
    unless: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}=[^=]`),
  }));
}

export type MinFinding = { code: string; message: string; docsUrl: string };

/** jQuery 플러그인인지 ($.fn에 더하는 파일). jQuery Migrate는 옛 이름을 일부러 갖고 있어서 빼요 */
export const isMinifiedPlugin = (path: string, text: string): boolean => /\.min\.js$/i.test(path) && /\.fn\b/.test(text) && !/migrate/i.test(path.split(/[\\/]/).pop()!);

/**
 * 맨 위 주석의 버전: "Owl Carousel v2.3.4". 여러 파일을 합친 플러그인은 남의 주석이 먼저 나와서(customSelect 안의 jQuery UI),
 * 버전 앞 글자에 파일 이름이 들어 있을 때만
 */
export function pluginVersion(path: string, text: string): string | undefined {
  const [, before, version] = /^\s*\/\*([^]{0,200}?)\bv?(\d+\.\d+(?:\.\d+)?)/i.exec(text) ?? [];
  const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const name = letters(path.split(/[\\/]/).pop()!.replace(/\.js$/i, "").replace(/\b(?:jquery|min|concat|pkgd|custom)\b/gi, ""));
  return version && name && letters(before).includes(name) ? version : undefined;
}

/** from보다 높고 to 이하에서 없어지는 것. from이 없으면 to에서 이미 없는 것 전부 */
export function minifiedFindings(text: string, from: string | undefined, to: string, english: Record<string, string> | undefined): MinFinding[] {
  return [...RULES, ...staticRules(text)].flatMap(({ code, find, unless }) => {
    const rule = legacyRules.find((r) => r.id === code)!;
    const { status, since } = effectiveRule(rule, to);
    if (status !== "removed" || (from !== undefined && compareVersions(since, from) <= 0) || compareVersions(since, to) > 0 || !find.test(text) || unless?.test(text)) return [];
    return [{ code, message: `jQuery ${since}: ${english ? english[code] : rule.message}`, docsUrl: rule.docsUrl }];
  });
}
