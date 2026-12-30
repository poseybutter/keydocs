import { legacyText } from "../../src/lib/legacyText";
import { effectiveRule, legacyRules } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";

type MinRule = { code: string; find: RegExp; unless?: RegExp };

const RULES: MinRule[] = [
  { code: "jquery-and-self", find: /\.andSelf\(/ },
  // S.UA.browser.msie 제외
  { code: "jquery-browser", find: /(?<![.\w$])(?:\$|jQuery|[A-Za-z])\.browser\.(?:msie|mozilla|webkit|opera)\b/, unless: /\.browser\s*=[^=]/ },
  { code: "jquery-live", find: /\)\.(?:live|die)\(["']/ },
  { code: "jquery-load-shorthand", find: /\)\.(?:load|unload|error)\(function\b/, unless: /\.success\(function\b/ },
  { code: "jquery-ajax-success", find: /\.success\(function\b[^]*?\)\.error\(function\b/, unless: /\$http\b/ },
  { code: "jquery-size", find: /\)\.size\(\)/, unless: /\bsize\s*[:=]\s*function/ },
  { code: "jquery-remove-attr-checked", find: /\.removeAttr\(["'](?:checked|selected)["']\)/ },
  { code: "jquery-ready-event", find: /\(document\)\.(?:on|bind)\(["']ready["']/ },
  { code: "jquery-hover-event", find: /\.(?:on|off|bind|unbind|live|delegate)\((?:["'][^"']*["'],)?["']hover["']/ },
  { code: "jquery-toggle-functions", find: /\)\.toggle\(function\b/ },
  { code: "jquery-toggle-class-boolean", find: /\.toggleClass\((?:!0|!1|true|false)?\)/ },
];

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

const jqueryNames = (text: string) => [...new Set([...text.matchAll(/(?<![.\w$])([\w$]+)\.(?:fn\b|(?:Deferred|inArray)\()/g)].map((m) => m[1]).concat("$", "jQuery"))].map((n) => n.replace(/\$/g, "\\$&")).join("|");

function staticRules(text: string): MinRule[] {
  const names = jqueryNames(text);
  return Object.entries(STATIC).map(([code, name]) => ({
    code,
    find: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}\(${name === "now" ? "" : String.raw`(?!\))`}`),
    unless: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}=[^=]`),
  }));
}

export type MinFinding = { code: string; message: string; docsUrl: string };

/** jQuery Migrate는 옛 이름을 일부러 포함 */
export const isMinifiedPlugin = (path: string, text: string): boolean => /\.min\.js$/i.test(path) && /\.fn\b/.test(text) && !/migrate/i.test(path.split(/[\\/]/).pop()!);

/** 합쳐진 파일은 다른 라이브러리 주석이 먼저 나옴 */
export function pluginVersion(path: string, text: string): string | undefined {
  const [, before, version] = /^\s*\/\*([^]{0,200}?)\bv?(\d+\.\d+(?:\.\d+)?)/i.exec(text) ?? [];
  const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const name = letters(path.split(/[\\/]/).pop()!.replace(/\.js$/i, "").replace(/\b(?:jquery|min|concat|pkgd|custom)\b/gi, ""));
  return version && name && letters(before).includes(name) ? version : undefined;
}

export function minifiedFindings(text: string, from: string | undefined, to: string, lang: "ko" | "en"): MinFinding[] {
  return [...RULES, ...staticRules(text)].flatMap(({ code, find, unless }) => {
    const rule = legacyRules.find((r) => r.id === code)!;
    const { status, since } = effectiveRule(rule, to);
    if (status !== "removed" || (from !== undefined && compareVersions(since, from) <= 0) || compareVersions(since, to) > 0 || !find.test(text) || unless?.test(text)) return [];
    return [{ code, message: legacyText(rule, { status, since }, lang), docsUrl: rule.docsUrl }];
  });
}
