// 커서가 놓인 이름의 항목 찾기. 애매하면 표시 제외
import { allItems } from "../../src/data";
import type { CategoryId, OptionItem } from "../../src/types/item";
import { optionAt } from "./options";

/** 앞부분까지 일치해야 하는 전역 객체 (arr.to ≠ gsap.to) */
const GLOBAL = new Set([
  "gsap", "ScrollTrigger", "Array", "Object", "Promise", "JSON", "Math", "Number", "String",
  "window", "document", "React", "math", "map", "meta", "list", "string", "color", "selector",
]);

/** loose: 흔한 변수와 겹치는 이름이라 호출 · 콜론 · 문자열일 때만 인정 */
type Kind = "code" | "loose" | "at" | "tag" | "attr" | "str" | "key" | "bang" | "pseudo";

type Entry = {
  id: string;
  cat: CategoryId;
  word: string;
  kind: Kind;
  /** "gsap.utils.toArray()" → "utils" */
  qual: string;
  /** ".closest()"처럼 점으로 시작하는 이름 */
  member: boolean;
};

const RESERVED = new Set(["for", "if", "while", "switch", "catch", "return", "function", "const", "let", "var"]);

const CHAIN = /^(?:(?:new|await)\s+)?(\.)?((?:[A-Za-z_$][\w$]*\.)*)([A-Za-z_$][\w$]*)(\s*[(:])?/;

function parsePart(part: string): { word: string; kind: Kind; chain?: string; member?: boolean; call?: boolean } | undefined {
  let m: RegExpExecArray | null;
  if ((m = /^@([A-Za-z][\w-]*)/.exec(part))) return { word: m[1], kind: "at" };
  if ((m = /^<\/?([A-Za-z][\w-]*)/.exec(part))) return { word: m[1], kind: "tag" };
  if ((m = /^!([A-Za-z]\w*)/.exec(part))) return { word: m[1], kind: "bang" };
  if ((m = /^:([A-Za-z][\w-]*)\(/.exec(part))) return { word: m[1], kind: "pseudo" };
  if ((m = /^"([A-Za-z_$][\w$]*)"$/.exec(part))) return { word: m[1], kind: "str" };
  if ((m = /^\{\s*([A-Za-z_$][\w$]*)\s*:/.exec(part))) return { word: m[1], kind: "key" };
  if ((m = /^([a-z][\w]*(?:-\w+)+)(?:=|$)/.exec(part))) return { word: m[1], kind: "attr" };
  if ((m = /^([a-z]\w*)="/.exec(part))) return { word: m[1], kind: "attr" };
  if (!(m = CHAIN.exec(part))) return undefined;
  const [, dot, chain, word, after] = m;
  if (after?.trim() === ":") return { word, kind: "key" };
  return { word, kind: "code", chain, member: !!dot, call: after?.trim() === "(" };
}

/** "swiper.slideTo() · slideToLoop()"의 둘째는 앞부분 상속 */
export function entriesOfName(item: OptionItem): Entry[] {
  const out: Entry[] = [];
  let prevChain = "";
  let prevMember = false;
  for (const raw of item.name.split(" · ")) {
    const p = parsePart(raw.trim());
    if (!p || p.word.length < 2) continue;
    const base = { id: item.id, cat: item.category, word: p.word, qual: "", member: false };
    if (p.kind !== "code") {
      out.push({ ...base, kind: p.kind });
      continue;
    }
    if (RESERVED.has(p.word)) continue;
    const inherit = !p.chain && prevChain !== "";
    const chain = p.chain || (inherit ? prevChain : "");
    const member: boolean = !!p.member || (inherit && prevMember);
    const bare = !chain && !member && !p.call;
    const loose = bare && item.category !== "javascript" && item.category !== "react" && !/^[A-Z]/.test(p.word);
    out.push({ ...base, kind: loose ? "loose" : "code", qual: chain.split(".").filter(Boolean).at(-1) ?? "", member });
    prevChain = chain;
    prevMember = member;
  }
  return out;
}

const BY_WORD = new Map<string, Entry[]>();
for (const i of allItems) {
  if (i.kind !== "option") continue;
  for (const e of entriesOfName(i)) BY_WORD.set(e.word, [...(BY_WORD.get(e.word) ?? []), e]);
}

const SCSS_LANGS = new Set(["scss", "sass"]);
const JS_LANGS = new Set(["javascript", "typescript", "javascriptreact", "typescriptreact", "html", "vue", "svelte"]);

export type Cursor = {
  word: string;
  hword: string;
  start: number;
  qual?: string;
  member: boolean;
  after: string;
  before: string;
  tag: boolean;
  inString: boolean;
};

export function wordAt(line: string, col: number): Cursor | undefined {
  const isW = (c: string | undefined) => !!c && /[\w$]/.test(c);
  const isH = (c: string | undefined) => !!c && /[\w-]/.test(c);
  let s = col;
  let e = col;
  while (isW(line[s - 1])) s--;
  while (isW(line[e])) e++;
  if (s === e || /^\d/.test(line[s])) return undefined;
  let hs = s;
  let he = e;
  while (isH(line[hs - 1])) hs--;
  while (isH(line[he])) he++;
  const word = line.slice(s, e);
  const member = line[s - 1] === ".";
  // $el.closest → "$el", ").closest" → undefined
  const qual = member ? /([A-Za-z_$][\w$]*)\s*$/.exec(line.slice(0, s - 1))?.[1] : undefined;
  const q = line[s - 1];
  return {
    word,
    hword: line.slice(hs, he),
    start: s,
    qual,
    member,
    after: line.slice(e).trimStart()[0] ?? "",
    before: q ?? "",
    tag: /<\/?$/.test(line.slice(0, hs)),
    inString: (q === '"' || q === "'" || q === "`") && line[e] === q,
  };
}

/** cats 순서대로 우선 */
export function itemAtCursor(opts: {
  line: string;
  col: number;
  textBefore?: (start: number) => string | undefined;
  cats: string[];
  languageId: string;
}): string | undefined {
  const { line, col, textBefore, cats, languageId } = opts;
  const w = wordAt(line, col);
  if (!w) return undefined;
  const js = JS_LANGS.has(languageId);
  const scss = SCSS_LANGS.has(languageId);
  if (!js && !scss) return undefined;

  if (js && w.after === ":") {
    const before = textBefore?.(w.start);
    const e = before === undefined ? undefined : optionAt(before, w.word);
    if (e) return e.item.id;
  }

  const allowed: string[] = scss ? ["scss"] : [...cats.filter((c) => c !== "scss" && c !== "emmet"), "javascript"];
  const found = [...(BY_WORD.get(w.word) ?? []), ...(w.hword !== w.word ? (BY_WORD.get(w.hword) ?? []) : [])];
  const scored = found
    .filter((e) => allowed.includes(e.cat))
    .map((e) => ({ e, score: fit(e, w) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => allowed.indexOf(a.e.cat) - allowed.indexOf(b.e.cat) || b.score - a.score);
  return scored[0]?.e.id;
}

/** 0이면 불일치 */
function fit(e: Entry, w: Cursor): number {
  const hyphen = e.word.includes("-");
  switch (e.kind) {
    case "at":
      return w.before === "@" && w.word === e.word ? 3 : 0;
    case "tag":
      return w.tag && w.hword === e.word ? 3 : 0;
    case "attr":
      return hyphen ? (w.hword === e.word ? 3 : 0) : w.after === "=" && !w.member ? 2 : 0;
    case "str":
      return w.inString ? 3 : 0;
    case "key":
      return w.after === ":" && !w.member ? 2 : 0;
    case "bang":
      return w.before === "!" ? 3 : 0;
    case "pseudo":
      return w.before === ":" && w.after === "(" ? 3 : 0;
    case "loose":
      return !w.member && (w.after === "(" || w.after === ":" || w.inString) ? 1 : 0;
    case "code":
      if (hyphen || w.word !== e.word) return 0;
      if (e.qual) {
        if (w.qual === e.qual) return 3;
        if (GLOBAL.has(e.qual)) return 0;
        return w.member ? 1 : 0;
      }
      if (e.member) return w.member ? 2 : 0;
      return !w.member || w.qual === "window" || w.qual === "React" ? 2 : 0;
  }
}
