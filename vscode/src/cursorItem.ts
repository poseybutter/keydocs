// 커서가 놓인 이름 → 그 항목 id (사이드바가 설명을 바로 펼쳐요). vscode 모듈 없이 글자만 보고 판단 (vitest)
// - 옵션 객체 키(autoplay:) → Hover와 같은 optionAt
// - 그 밖: 데이터 이름을 풀어 만든 표(BY_WORD). 이름 모양마다 커서 쪽 조건이 달라요
//   .closest( · gsap.to( · classList.toggle · @include · <Suspense · "reachEnd" · { once: · !default · :has( · data-lenis-prevent
// 정확성 우선: 애매하면(흔한 이름 + 앞뒤 모양이 안 맞음) 안 띄워요
import { allItems } from "../../src/data";
import type { CategoryId, OptionItem } from "../../src/types/item";
import { optionAt } from "./options";

/** 앞부분이 이 이름이면 진짜 전역 객체라서 커서 쪽 앞부분도 같아야 맞음 (arr.to ≠ gsap.to) */
const GLOBAL = new Set([
  "gsap", "ScrollTrigger", "Array", "Object", "Promise", "JSON", "Math", "Number", "String",
  "window", "document", "React", "math", "map", "meta", "list", "string", "color", "selector",
]);

/**
 * 이름 모양
 * - code: 메서드 · 속성 · 함수 (앞부분 qual · 점 member로 판단)
 * - loose: 앞부분 없는 소문자 이름(reachEnd 같은 이벤트). 흔한 변수와 헷갈려서 뒤에 ( · : 가 오거나 문자열 안일 때만
 * - at(@include) · tag(<Suspense) · attr(loading= · data-lenis-prevent) · str("DOMContentLoaded") · key(once:) · bang(!default) · pseudo(:has()
 */
type Kind = "code" | "loose" | "at" | "tag" | "attr" | "str" | "key" | "bang" | "pseudo";

type Entry = {
  id: string;
  cat: CategoryId;
  word: string;
  kind: Kind;
  /** 이름 앞부분 마지막 조각: "gsap.utils.toArray()" → "utils", ".closest()" → "" */
  qual: string;
  /** ".closest()"처럼 점으로 시작 (어떤 객체든 그 뒤에 붙는 메서드 · 속성) */
  member: boolean;
};

/** "for (const el of …)" 같은 이름 조각의 문법 단어는 code 표에 안 넣어요 (@for · @if는 at이라 괜찮아요) */
const RESERVED = new Set(["for", "if", "while", "switch", "catch", "return", "function", "const", "let", "var"]);

const CHAIN = /^(?:(?:new|await)\s+)?(\.)?((?:[A-Za-z_$][\w$]*\.)*)([A-Za-z_$][\w$]*)(\s*[(:])?/;

/** 이름 조각 하나 → 모양별 항목 (앞부분 물려받기는 entriesOfName이 처리) */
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

/** "swiper.slideTo() · slideToLoop()" → slideTo · slideToLoop (둘째는 앞 조각의 swiper.를 물려받아요) */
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
    // 앞부분 없는 조각은 앞 조각의 앞부분을 물려받아요 (".classList.add() · .remove()" → classList.remove)
    const inherit = !p.chain && prevChain !== "";
    const chain = p.chain || (inherit ? prevChain : "");
    const member: boolean = !!p.member || (inherit && prevMember);
    // 앞부분 없는 소문자 이름이고 호출도 아니면(reachEnd · loop) 흔한 변수와 헷갈려서 loose.
    // JS · React 문법(async · useState)과 대문자로 시작하는 이름(ScrollSmoother)은 그냥 code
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
  /** 하이픈까지 이은 이름 (data-lenis-prevent · swiper-container) */
  hword: string;
  start: number;
  qual?: string;
  member: boolean;
  /** 이름 바로 뒤 글자 (공백 건너뜀): "(" · ":" · "=" … */
  after: string;
  /** 이름 바로 앞 글자: "@" · "!" · ":" · "<" … */
  before: string;
  tag: boolean;
  inString: boolean;
};

/** 줄에서 커서(col) 위치 이름과 앞뒤 모양 */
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
  // 앞 객체: "gsap.utils." → utils, "$el." → $el, ").closest" → 이름 모름(undefined)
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

/**
 * 커서 위치 항목 id
 * - line: 커서 줄, col: 줄 안 위치, textBefore: 그 이름 바로 앞까지 문서 글자 (옵션 객체 판단용, 없으면 표에서만)
 * - cats: 지금 파일 카테고리 (editorContext.fileCategories) → 같은 이름이면 이 순서가 먼저
 */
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

  // 1. 옵션 객체 키 (뒤에 콜론)
  if (js && w.after === ":") {
    const before = textBefore?.(w.start);
    const e = before === undefined ? undefined : optionAt(before, w.word);
    if (e) return e.item.id;
  }

  // 2. 표에서 (하이픈 이름도 같이)
  const allowed: string[] = scss ? ["scss"] : [...cats.filter((c) => c !== "scss" && c !== "emmet"), "javascript"];
  const found = [...(BY_WORD.get(w.word) ?? []), ...(w.hword !== w.word ? (BY_WORD.get(w.hword) ?? []) : [])];
  const scored = found
    .filter((e) => allowed.includes(e.cat))
    .map((e) => ({ e, score: fit(e, w) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => allowed.indexOf(a.e.cat) - allowed.indexOf(b.e.cat) || b.score - a.score);
  return scored[0]?.e.id;
}

/** 이름 모양이 커서 쪽과 얼마나 맞는지 (0이면 안 맞음) */
function fit(e: Entry, w: Cursor): number {
  const hyphen = e.word.includes("-");
  switch (e.kind) {
    case "at":
      return w.before === "@" && w.word === e.word ? 3 : 0;
    case "tag":
      return w.tag && w.hword === e.word ? 3 : 0;
    case "attr":
      // 하이픈 이름은 그 자체로 드물어서 어디서든, loading 같은 건 = 앞일 때만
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
      // on: { reachEnd() {} } · swiper.on("reachEnd") · effect: 처럼 모양이 분명할 때만
      return !w.member && (w.after === "(" || w.after === ":" || w.inString) ? 1 : 0;
    case "code":
      if (hyphen || w.word !== e.word) return 0;
      if (e.qual) {
        if (w.qual === e.qual) return 3;
        // 전역 객체(gsap. · Array.)는 꼭 같아야, 인스턴스 변수(swiper. · tl.)는 이름이 달라도 점으로 붙어 있으면
        if (GLOBAL.has(e.qual)) return 0;
        return w.member ? 1 : 0;
      }
      if (e.member) return w.member ? 2 : 0;
      // 앞부분 없는 이름(useState · fetch): 점 없이 쓰거나 window. · React.
      return !w.member || w.qual === "window" || w.qual === "React" ? 2 : 0;
  }
}
