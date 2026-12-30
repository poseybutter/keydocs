// Next.js 15 · 16: 빌드와 타입 검사를 통과하지만 실행하면 깨지는 코드만 검사 (16.5.3으로 확인, 2026-12-30)
import { legacyRules, type LegacyRule } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import type { FileKind } from "./check";
import { mask } from "./context";
import { ruleFinding, type Finding } from "./lint";

type Hit = { start: number; end: number };

const RULES = new Map<string, LegacyRule>(legacyRules.filter((r) => r.library === "next").map((r) => [r.id, r]));
const OPEN = "([{";
const CLOSE = ")]}";

function closing(code: string, open: number): number {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (OPEN.includes(code[i])) depth++;
    else if (CLOSE.includes(code[i]) && --depth === 0) return i;
  }
  return -1;
}

function split(code: string, from: number, to: number): Hit[] {
  const out: Hit[] = [];
  let depth = 0;
  let start = from;
  for (let i = from; i < to; i++) {
    if (OPEN.includes(code[i])) depth++;
    else if (CLOSE.includes(code[i])) depth--;
    else if (code[i] === "," && depth === 0) {
      out.push({ start, end: i });
      start = i + 1;
    }
  }
  return code.slice(start, to).trim() ? [...out, { start, end: to }] : out;
}

/** 매개변수 뒤의 본문. 반환 타입의 { }는 건너뜀 */
function bodyAfter(code: string, paramsEnd: number): Hit | undefined {
  for (let i = paramsEnd + 1; i < code.length; i++) {
    if (code.startsWith("=>", i)) {
      const start = i + 2 + /^\s*/.exec(code.slice(i + 2))![0].length;
      if (OPEN.includes(code[start])) return { start, end: closing(code, start) };
      const end = code.indexOf("\n", start);
      return { start, end: end < 0 ? code.length : end };
    }
    if (code[i] !== "{") continue;
    const end = closing(code, i);
    if (end < 0) return undefined;
    if (!/[:|&<,(]\s*$/.test(code.slice(paramsEnd + 1, i))) return { start: i, end };
    i = end;
  }
  return undefined;
}

/** mask()에서 템플릿 문자열의 ${ } 안 코드만 복원 */
function maskKeepingTemplates(text: string): string {
  const masked = mask(text);
  let out = masked;
  for (const m of masked.matchAll(/`\s*`/g)) {
    const end = m.index + m[0].length - 1;
    for (let i = text.indexOf("${", m.index); i >= 0 && i < end; i = text.indexOf("${", i + 2)) {
      const close = closing(mask(text.slice(i + 1, end)), 0);
      if (close > 0) out = out.slice(0, i + 2) + mask(text.slice(i + 2, i + 1 + close)) + out.slice(i + 1 + close);
    }
  }
  return out;
}

const HANDLERS = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS";

/** Next.js가 params를 넘기는 함수. route handler는 두 번째 인자 */
function entryFunctions(code: string): { arg: Hit; body: Hit }[] {
  const names = [...code.matchAll(/export\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$/gm)].map((m) => m[1]).filter((n) => n !== "async" && n !== "function");
  const own = `generateMetadata|generateViewport|${HANDLERS}`;
  const patterns = [
    String.raw`export\s+default\s+(?:async\s+)?function\s*[\w$]*\s*\(`,
    String.raw`export\s+default\s+(?:async\s*)?\(`,
    String.raw`export\s+(?:async\s+)?function\s+(?<name>${own})\s*\(`,
    String.raw`export\s+const\s+(?<name>${own})\s*=\s*(?:async\s*)?\(`,
    ...names.flatMap((n) => [String.raw`function\s+${n.replace(/\$/g, "\\$&")}\s*\(`, String.raw`const\s+${n.replace(/\$/g, "\\$&")}\s*=\s*(?:async\s*)?\(`]),
  ];
  return patterns.flatMap((p) =>
    [...code.matchAll(new RegExp(p, "g"))].flatMap((m) => {
      const open = m.index + m[0].length - 1;
      const end = closing(code, open);
      const body = end < 0 ? undefined : bodyAfter(code, end);
      const arg = end < 0 ? undefined : split(code, open + 1, end)[new RegExp(`^(?:${HANDLERS})$`).test(m.groups?.name ?? "") ? 1 : 0];
      return body && body.end > 0 && arg ? [{ arg, body }] : [];
    })
  );
}

const PROPS = ["params", "searchParams"];
const escaped = (s: string) => s.replace(/[$.]/g, "\\$&");

/** Promise인 params를 await · use() 없이 바로 읽는 첫 위치 */
function firstSyncUse(code: string, body: Hit, expr: string): Hit | undefined {
  const src = code.slice(body.start, body.end);
  const name = `(?<![\\w$.])${escaped(expr)}(?![\\w$])`;
  const handled = [String.raw`\bawait\s+${name}`, String.raw`\buse\s*\(\s*${name}`, String.raw`${name}\s*\.\s*(?:then|catch|finally)\b`, String.raw`\bPromise\s*\.\s*all\w*\s*\(`, String.raw`${name}\s*=[^=]`];
  if (handled.some((re) => new RegExp(re).test(src))) return undefined;
  const use = new RegExp(String.raw`${name}(?=\s*(?:\?\.|\.|\[))|(?<=\}\s*=\s*)${name}`).exec(src);
  return use ? { start: body.start + use.index, end: body.start + use.index + expr.length } : undefined;
}

/** { params, searchParams: sp } → 원래 이름과 지역 이름. 안쪽 구조 분해는 그 자체가 동기 접근 */
function destructured(code: string, open: number): { locals: string[]; nested: Hit[] } {
  const locals: string[] = [];
  const nested: Hit[] = [];
  for (const piece of split(code, open + 1, closing(code, open))) {
    const m = /^\s*(\w+)\s*(?::\s*(?:([A-Za-z_$][\w$]*)|(\{)))?/.exec(code.slice(piece.start, piece.end));
    if (!m || !PROPS.includes(m[1])) continue;
    const start = piece.start + m[0].indexOf(m[1]);
    if (m[3]) nested.push({ start, end: start + m[1].length });
    else locals.push(m[2] ?? m[1]);
  }
  return { locals, nested };
}

/** 같은 파일의 도우미 함수에 Promise를 그대로 넘기는 경우: getPost(params) */
function helperUses(code: string, body: Hit, expr: string): Hit[] {
  const src = code.slice(body.start, body.end);
  return [...src.matchAll(new RegExp(String.raw`(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(\s*${escaped(expr)}\s*\)`, "g"))].flatMap((call) => {
    const at = new RegExp(String.raw`function\s+${escaped(call[1])}\s*\(`).exec(code);
    if (!at) return [];
    const open = at.index + at[0].length - 1;
    const end = closing(code, open);
    const own = end < 0 ? undefined : bodyAfter(code, end);
    const name = /^\s*([A-Za-z_$][\w$]*)/.exec(code.slice(open + 1, end))?.[1];
    return own && name ? (firstSyncUse(code, own, name) ?? []) : [];
  });
}

function syncParams(code: string): Hit[] {
  const hits = entryFunctions(code).flatMap(({ arg, body }) => {
    const start = arg.start + /^\s*/.exec(code.slice(arg.start))![0].length;
    const find = (exprs: string[]) => exprs.flatMap((e) => firstSyncUse(code, body, e) ?? helperUses(code, body, e));
    if (code[start] === "{") {
      const { locals, nested } = destructured(code, start);
      const shadowed = (n: string) => new RegExp(String.raw`\b(?:const|let)\s+(?:\{[^}]*)?\b${escaped(n)}\b`).test(code.slice(body.start, body.end));
      return [...nested, ...find(locals.filter((n) => !shadowed(n)))];
    }
    const props = /^[A-Za-z_$][\w$]*/.exec(code.slice(start))?.[0];
    if (!props) return [];
    const taken = new RegExp(String.raw`\{(?=[^{}]*\}\s*=\s*${escaped(props)}\s*[;\n])`).exec(code.slice(body.start, body.end));
    const { locals, nested } = taken ? destructured(code, body.start + taken.index) : { locals: [], nested: [] };
    return [...nested, ...find([...PROPS.map((p) => `${props}.${p}`), ...locals])];
  });
  return hits.filter((h, i) => hits.findIndex((x) => x.start === h.start) === i);
}

const REQUEST_API = "cookies|headers|draftMode";

/** await 없이 쓴 cookies() · headers() · draftMode(). 변수에 담아 넘기는 경우는 판단 제외 */
function syncRequestApis(text: string, code: string): Hit[] {
  const strings = mask(text, true);
  const calls: string[] = [];
  for (const m of strings.matchAll(/import\s*(?:\{([^}]*)\}|\*\s*as\s+([\w$]+))\s*from\s*["']next\/headers["']/g)) {
    if (m[2]) calls.push(String.raw`${escaped(m[2])}\s*\.\s*(?:${REQUEST_API})`);
    for (const n of (m[1] ?? "").split(",")) {
      const [, name, alias] = new RegExp(String.raw`^\s*(${REQUEST_API})(?:\s+as\s+([\w$]+))?\s*$`).exec(n) ?? [];
      if (name) calls.push(escaped(alias ?? name));
    }
  }
  return calls.flatMap((call) =>
    [...code.matchAll(new RegExp(String.raw`(?<![\w$.])(?:${call})\s*\(\s*\)`, "g"))].flatMap((m) => {
      const before = code.slice(Math.max(0, m.index - 200), m.index);
      const after = code.slice(m.index + m[0].length);
      if (/\b(?:await|use\s*\()\s*\(?\s*$/.test(before)) return [];
      const hit = { start: m.index, end: m.index + m[0].length };
      if (/^\s*\??\.\s*(?!then\b|catch\b|finally\b)/.test(after)) return [hit];
      if (/\}\s*=\s*$/.test(before)) return [hit];
      const name = /\b(?:const|let)\s+([\w$]+)\s*=\s*$/.exec(before)?.[1];
      if (!name) return [];
      const read = new RegExp(String.raw`(?<![\w$.])${escaped(name)}\s*\??\.\s*(?:get|getAll|has|set|delete|entries|forEach|isEnabled|enable|disable)\b`);
      return read.test(after) && !new RegExp(String.raw`\bawait\s+${escaped(name)}\b`).test(after) ? [hit] : [];
    })
  );
}

function tagEnd(code: string, start: number): number {
  let depth = 0;
  for (let i = start; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}") depth--;
    else if (code[i] === ">" && depth <= 0) return i;
  }
  return code.length;
}

/** 허용된 quality 값. 설정이 없으면 75만, 숫자 목록이 아니면 판단 제외 */
function allowedQualities(config: string): string[] | undefined {
  const code = mask(config);
  if (!/\bqualities\b/.test(code)) return ["75"];
  return /\bqualities\s*:\s*\[([\d,\s]*)\]/.exec(code)?.[1].match(/\d+/g) ?? undefined;
}

function imageQuality(text: string, code: string, config: string): Hit[] {
  const allowed = allowedQualities(config);
  if (!allowed) return [];
  const name = /import\s+([\w$]+)[^;\n]*from\s*["']next\/image["']/.exec(mask(text, true))?.[1];
  if (!name) return [];
  return [...code.matchAll(new RegExp(String.raw`<${escaped(name)}(?=[\s/>])`, "g"))].flatMap((m) => {
    const tag = code.slice(m.index, tagEnd(code, m.index));
    const q = /(?<=\s)quality\s*=\s*\{\s*(\d+)\s*\}/.exec(tag);
    return q && !allowed.includes(q[1]) ? [{ start: m.index + q.index, end: m.index + q.index + q[0].length }] : [];
  });
}

/** config: 가장 가까운 next.config 내용. 버전을 모르면 빈 배열 */
export function nextFindings(text: string, kind: FileKind, version: string | undefined, config = ""): Finding[] {
  if (!version || (kind.lang !== "js" && kind.lang !== "jsx") || kind.markup) return [];
  const code = mask(text);
  const out: Finding[] = [];
  const add = (id: string, hits: Hit[]) => {
    const rule = RULES.get(id)!;
    if (compareVersions(version, rule.since) >= 0) for (const h of hits) out.push(ruleFinding(rule, h.start, h.end, undefined, { lang: kind.lang, installed: { next: version } }));
  };
  if (kind.role === "app") add("next-sync-params", syncParams(maskKeepingTemplates(text)));
  add("next-sync-request-api", syncRequestApis(text, code));
  add("next-image-quality", imageQuality(text, code, config));
  return out.sort((a, b) => a.start - b.start);
}
