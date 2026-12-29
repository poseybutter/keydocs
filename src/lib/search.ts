import type { Os } from "../types/item";
import { categoryLabel } from "../data/categories";
import { comboText, matchesCombo, parseComboQuery } from "./keys";
import type { Resolved } from "./resolve";
import { chosungIndex, chosungQuery } from "./hangul";

/** 공백 무시: "자동 재생" == "자동재생" */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/**
 * 검색어 하나를 글자에서 찾는 방법. 자음(ㄱ~ㅎ)이 섞여 있으면 초성 비교("ㅈㄷㅈㅅ" → 자동재생)
 * at: 처음 맞는 위치(-1이면 없음), full: 글자 전체가 맞는지
 */
type Matcher = { at(text: string): number; full(text: string): boolean };
function matcher(query: string): Matcher {
  const q = norm(query);
  const cq = chosungQuery(q);
  if (!cq) return { at: (t) => (LATIN.test(q) ? latinIndex(t, q) : norm(t).indexOf(q)), full: (t) => norm(t) === q };
  const len = [...cq].length;
  return { at: (t) => chosungIndex(norm(t), cq), full: (t) => [...norm(t)].length === len && chosungIndex(norm(t), cq) === 0 };
}

const LATIN = /^[\x21-\x7e]+$/;
/**
 * 영어 검색어: 단어 안에 있거나, 띄어쓰기를 건너뛸 때는 단어 처음부터 맞아야 해요 ("lineheight" → "line height").
 * 띄어쓰기를 그냥 지우면 "gap"이 "using a plugin"에 걸려요. 돌려주는 위치는 띄어쓰기 뺀 글자 기준
 */
function latinIndex(text: string, q: string): number {
  let before = 0;
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const inside = words[i].indexOf(q);
    if (inside >= 0) return before + inside;
    if (q.startsWith(words[i]) && words.slice(i).join("").startsWith(q)) return before;
    before += words[i].length;
  }
  return -1;
}

/** 같으면 eq, 앞에서부터 맞으면 start, 가운데 있으면 inside 점수 */
function rank(m: Matcher, text: string, eq: number, start: number, inside: number): number {
  const at = m.at(text);
  if (at < 0) return 0;
  return m.full(text) ? eq : at === 0 ? start : inside;
}

function scoreTerm(item: Resolved, term: string, os: Os): number {
  const q = norm(term);
  if (!q) return 0;
  const m = matcher(q);
  // 옵션은 코드에 쓰는 이름이 제일 중요해요
  const name = item.kind === "option" ? rank(m, item.name, 100, 85, 65) : 0;
  if (name) return name;
  const title = rank(m, item.title, 100, 80, 60);
  if (title) return title;
  const kw = Math.max(0, ...item.keywords.map((k) => rank(m, k, 55, 40, 40)));
  if (kw) return kw;

  const meta = [
    categoryLabel(item.category),
    item.category,
    item.kind === "shortcut" ? "" : (item.library?.name ?? ""),
    item.kind === "option" ? (item.group ?? "") : "",
    item.kind === "shortcut" ? (item.resolvedNote ?? "") : (item.note ?? ""),
    item.tip ?? "",
  ].join(" ");
  if (m.at(meta) >= 0) return 25;

  if (item.kind === "shortcut") {
    const k = item.resolvedKeys ?? item.keys;
    // 위에 둔 OS 키가 맞으면 조금 더 쳐줘요
    if (norm(comboText(k[os])).includes(q)) return 20;
    if (norm(comboText(k[os === "mac" ? "win" : "mac"])).includes(q)) return 18;
  } else if (item.kind === "snippet" && norm(item.code).includes(q)) {
    return 15;
  }
  return 0;
}

/**
 * 전체 문장으로 먼저 찾고, 안 걸리면 단어별 AND 검색.
 * "swiper 자동" → swiper도 맞고 자동도 맞는 것만
 */
export function scoreItem(item: Resolved, query: string, os: Os): number {
  const whole = scoreTerm(item, query, os);
  if (whole > 0) return whole;
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (terms.length < 2) return 0;
  let total = 0;
  for (const t of terms) {
    const s = scoreTerm(item, t, os);
    if (s === 0) return 0;
    total += s;
  }
  return total / terms.length;
}

/** 검색어가 키 조합이면("⌘⇧P", "ctrl + shift + v") 그 키 그대로인 단축키를 맨 위로 */
function comboScore(item: Resolved, combo: string[] | null, os: Os): number {
  if (!combo || item.kind !== "shortcut") return 0;
  const k = item.resolvedKeys ?? item.keys;
  if (matchesCombo(k[os], combo)) return 200;
  if (matchesCombo(k[os === "mac" ? "win" : "mac"], combo)) return 190;
  return 0;
}

/**
 * bonus: 걸린 항목에만 더하는 점수. VS Code 확장이 지금 파일에 맞는 라이브러리를 올리고
 * 다른 프로그램 단축키를 내릴 때 써요 (웹은 안 씀). 안 걸린 항목(0점)은 bonus가 있어도 안 나와요.
 * 가장 낮은 점수가 15라서 bonus를 -15 아래로 주면 걸린 항목도 빠져요
 */
export function searchItems(items: Resolved[], query: string, os: Os, bonus?: (item: Resolved) => number): Resolved[] {
  if (!query.trim()) return items;
  const combo = parseComboQuery(query);
  return items
    .map((item) => {
      const score = Math.max(comboScore(item, combo, os), scoreItem(item, query, os));
      return { item, score: score > 0 && bonus ? score + bonus(item) : score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

/**
 * 검색창 아래 자동완성. 제목·옵션 이름·키워드 중 입력이 들어간 걸 최대 limit개.
 * 앞에서부터 맞는 걸 먼저 보여줘요
 */
export function suggest(items: Resolved[], query: string, limit = 8): string[] {
  const q = norm(query);
  if (!q) return [];
  const m = matcher(q);
  const seen = new Set<string>();
  const head: string[] = [];
  const mid: string[] = [];
  for (const i of items) {
    const words = [i.title, ...(i.kind === "option" ? [i.name] : []), ...i.keywords];
    for (const w of words) {
      const n = norm(w);
      const at = m.at(w);
      if (at < 0 || n === q || seen.has(n)) continue;
      seen.add(n);
      (at === 0 ? head : mid).push(w);
    }
  }
  return [...head, ...mid].slice(0, limit);
}
