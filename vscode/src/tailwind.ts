// Tailwind 3 → 4: 공식 도구(npx @tailwindcss/upgrade)가 처리하지 않는 부분만 검사 (4.3.5로 확인, 2026-12-30)
import { legacyRules, type LegacyRule } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import type { FileKind } from "./check";
import { mask } from "./context";
import { ruleFinding, scriptOnly, type Finding } from "./lint";

type Hit = { start: number; end: number };
type Region = { start: number; text: string };

const RULES = new Map<string, LegacyRule>(legacyRules.filter((r) => r.library === "tailwind").map((r) => [r.id, r]));

const blank = (s: string) => s.replace(/[^\n]/g, " ");
const HEAD = String.raw`(?<![\w\-./[])`;
const TAIL = String.raw`(?![\w\-/.])`;

const OPACITY = new RegExp(String.raw`${HEAD}(?:bg|text|border|divide|ring|placeholder)-opacity-(?:\d+${TAIL}|\[[^\]\s]+\])`, "g");
const TRANSFORM_NONE = new RegExp(`${HEAD}transform-none${TAIL}`, "g");
const TRANSITION = new RegExp(String.raw`${HEAD}transition-\[([^\]\s]*)\]`, "g");
/** scale · rotate · translate와 함께 쓸 때만 문제 */
const INDIVIDUAL = new RegExp(String.raw`${HEAD}-?(?:scale|rotate|translate)-[\w[(]`);
/** 3과 4에서 크기가 다른 이름 */
const RESIZED = String.raw`(?:drop-shadow|shadow|backdrop-blur|blur|rounded(?:-[trblse]{1,2})?)-`;
const DISPLAY = /(?<![\w\-:[])(?:inline-flex|inline-block|inline-grid|flex|block|grid|inline|table|contents|flow-root)(?![\w\-/])/;
const LOADED = /@reference\b|@import\s+(?:url\(\s*)?["'][^"']*tailwind/;

function strings(text: string): Region[] {
  // mask()가 내용을 공백으로 바꾸므로 따옴표 사이 공백이 문자열 하나
  return [...mask(text).matchAll(/(["'`])(\s*)\1/g)].map((m) => ({ start: m.index + 1, text: text.slice(m.index + 1, m.index + 1 + m[2].length) }));
}

/** <% %> · ${ } 안의 따옴표 무시 */
function classAttributes(html: string): Region[] {
  return [...html.matchAll(/(?<=[\s:])class(?:Name)?\s*=\s*(["'])/g)].map((m) => {
    const start = m.index + m[0].length;
    let i = start;
    while (i < html.length && html[i] !== m[1]) {
      const close = html.startsWith("${", i) ? "}" : html.startsWith("<%", i) ? "%>" : undefined;
      const end = close ? html.indexOf(close, i) : -1;
      i = end < 0 ? i + 1 : end + close!.length;
    }
    return { start, text: html.slice(start, i) };
  });
}

/** css는 주석을 제거한 글자 */
const applies = (css: string, offset = 0): Region[] => [...css.matchAll(/@apply\s+([^;}]+)/g)].map((m) => ({ start: offset + m.index + m[0].length - m[1].length, text: m[1] }));

const withoutCssComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, blank);

const all = (region: Region, re: RegExp, keep: (m: RegExpMatchArray) => boolean = () => true): Hit[] =>
  [...region.text.matchAll(re)].filter(keep).map((m) => ({ start: region.start + m.index, end: region.start + m.index + m[0].length }));

const first = (text: string, re: RegExp, offset = 0): Hit[] => {
  const m = re.exec(text);
  return m ? [{ start: offset + m.index, end: offset + m.index + m[0].length }] : [];
};

/** theme 안의 같은 이름 제외 */
function configKeys(text: string): Hit[] {
  const code = mask(text);
  let depth = 0;
  const out: Hit[] = [];
  for (const m of code.matchAll(/[{}]|(?<![\w$.])(?:corePlugins|safelist|separator)(?=\s*:)/g)) {
    if (m[0] === "{") depth++;
    else if (m[0] === "}") depth--;
    else if (depth === 1) out.push({ start: m.index, end: m.index + m[0].length });
  }
  return out;
}

function hiddenTags(text: string): Hit[] {
  return [...text.matchAll(/<[a-zA-Z][^<>]*>/g)].flatMap((tag) => {
    // 클래스 이름 hidden 제외
    const attr = /(?<=\s)hidden(?=[\s=/>])/.exec(tag[0].replace(/"[^"]*"|'[^']*'/g, blank));
    if (!attr || /^hidden\s*=\s*(?:\{\s*false\s*\}|["']until-found)/.test(tag[0].slice(attr.index))) return [];
    if (!classAttributes(tag[0]).some((r) => DISPLAY.test(r.text))) return [];
    return [{ start: tag.index + attr.index, end: tag.index + attr.index + attr[0].length }];
  });
}

/** 닫는 >가 없는 코드 대비 */
const MAX_TAG = 3000;

/** 클래스를 class · :class · class: · cn()에 나눠 적은 경우 대응 */
function tagAround(text: string, at: number): string {
  const before = text.slice(Math.max(0, at - MAX_TAG), at);
  const open = [...before.matchAll(/<[A-Za-z]/g)].pop();
  if (!open) return "";
  const start = at - before.length + open.index;
  let quote = "";
  let depth = 0;
  for (let i = start; i < text.length && i < start + MAX_TAG; i++) {
    const c = text[i];
    if (quote) quote = c === quote ? "" : quote;
    else if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth <= 0) return i > at ? text.slice(start, i) : "";
  }
  return "";
}

/** `shadow-${size}` · "shadow-" + size */
const assembled = (text: string, region: Region): Hit[] => [
  ...all(region, new RegExp(String.raw`${HEAD}${RESIZED}(?=\$\{)`, "g")),
  ...(/^["'`]\s*\+/.test(text.slice(region.start + region.text.length)) ? all(region, new RegExp(`${HEAD}${RESIZED}$`, "g")) : []),
];

/** 버전을 모르거나 4 미만이면 빈 배열. upgrading: 3에서 올릴 때만 문제인 규칙 포함 */
export function tailwindFindings(text: string, kind: FileKind, version: string | undefined, upgrading = false): Finding[] {
  if (!version || compareVersions(version, "4.0") < 0) return [];
  const out: Finding[] = [];
  const add = (id: string, hits: Hit[]) => {
    const rule = RULES.get(id)!;
    if (!rule.upgradeOnly || upgrading) for (const h of hits) out.push(ruleFinding(rule, h.start, h.end, undefined, { lang: kind.lang, installed: { tailwind: version } }));
  };

  const regions: Region[] = [];
  if (kind.lang === "scss" || kind.lang === "css") {
    const css = kind.lang === "scss" ? mask(text, true) : withoutCssComments(text);
    regions.push(...applies(css));
    if (kind.lang === "scss") add("tailwind-sass", first(css, /@tailwind\b|@apply\b|@(?:use|import|forward)\s+["']tailwindcss/));
    else if (kind.role === "module" && !LOADED.test(css)) add("tailwind-apply-reference", first(css, /@apply\b/));
  } else {
    const script = kind.markup ? scriptOnly(text) : text;
    const literals = strings(script);
    regions.push(...literals);
    add("tailwind-resolve-config", literals.flatMap((r) => all(r, /^tailwindcss\/resolveConfig(?:\.js)?$/g)));
    for (const r of literals) add("tailwind-assembled-class", assembled(script, r));
    if (kind.role === "config") add("tailwind-config-options", configKeys(text));

    const html = kind.markup ? text.replace(/<!--[\s\S]*?-->|<%--[\s\S]*?--%>/g, blank) : mask(text, true);
    add("tailwind-hidden-display", hiddenTags(html));
    if (kind.markup) {
      const outside = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, blank);
      const attributes = classAttributes(outside);
      regions.push(...attributes);
      for (const r of attributes) add("tailwind-assembled-class", assembled(outside, r));
      // 컴포넌트의 <style>은 따로 처리되어 메인 CSS를 참조하지 못함
      if (kind.role === "component")
        for (const m of html.matchAll(/(<style\b([^>]*)>)([\s\S]*?)<\/style\s*>/gi)) {
          const at = m.index + m[1].length;
          const css = withoutCssComments(m[3]);
          regions.push(...applies(css, at));
          if (/\blang\s*=\s*["'](?:scss|sass|less|stylus|styl)["']/.test(m[2])) add("tailwind-sass", first(css, /@tailwind\b|@apply\b/, at));
          else if (!LOADED.test(css)) add("tailwind-apply-reference", first(css, /@apply\b/, at));
        }
    }
  }

  for (const r of regions) {
    add("tailwind-opacity", all(r, OPACITY));
    if (!/transform/.test(r.text) || !(INDIVIDUAL.test(r.text) || (kind.markup || kind.lang === "jsx" ? INDIVIDUAL.test(tagAround(text, r.start)) : false))) continue;
    add("tailwind-transform-none", all(r, TRANSFORM_NONE));
    add("tailwind-transition-transform", all(r, TRANSITION, (m) => {
      const props = m[1].split(",");
      return props.includes("transform") && !props.some((p) => ["scale", "rotate", "translate", "all"].includes(p));
    }));
  }
  return out.sort((a, b) => a.start - b.start);
}
