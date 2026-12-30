import type { Os } from "../types/item";
import { categoryLabel } from "../data/categories";
import { comboText, matchesCombo, parseComboQuery } from "./keys";
import type { Resolved } from "./resolve";
import { chosungIndex, chosungQuery } from "./hangul";

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/** 자음이 섞이면 초성 비교. at: 위치(-1이면 없음), full: 전체 일치 */
type Matcher = { at(text: string): number; full(text: string): boolean };
function matcher(query: string): Matcher {
  const q = norm(query);
  const cq = chosungQuery(q);
  if (!cq) return { at: (t) => (LATIN.test(q) ? latinIndex(t, q) : norm(t).indexOf(q)), full: (t) => norm(t) === q };
  const len = [...cq].length;
  return { at: (t) => chosungIndex(norm(t), cq), full: (t) => [...norm(t)].length === len && chosungIndex(norm(t), cq) === 0 };
}

const LATIN = /^[\x21-\x7e]+$/;
/** 띄어쓰기를 건너뛴 일치는 단어 처음부터만 ("gap"이 "using a plugin"에 걸리는 문제 방지) */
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

function rank(m: Matcher, text: string, eq: number, start: number, inside: number): number {
  const at = m.at(text);
  if (at < 0) return 0;
  return m.full(text) ? eq : at === 0 ? start : inside;
}

function scoreTerm(item: Resolved, term: string, os: Os): number {
  const q = norm(term);
  if (!q) return 0;
  const m = matcher(q);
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
    if (norm(comboText(k[os])).includes(q)) return 20;
    if (norm(comboText(k[os === "mac" ? "win" : "mac"])).includes(q)) return 18;
  } else if (item.kind === "snippet" && norm(item.code).includes(q)) {
    return 15;
  }
  return 0;
}

/** 전체 문장 우선, 없으면 단어별 AND */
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

/** 키 조합 검색은 같은 단축키를 맨 위로 */
function comboScore(item: Resolved, combo: string[] | null, os: Os): number {
  if (!combo || item.kind !== "shortcut") return 0;
  const k = item.resolvedKeys ?? item.keys;
  if (matchesCombo(k[os], combo)) return 200;
  if (matchesCombo(k[os === "mac" ? "win" : "mac"], combo)) return 190;
  return 0;
}

/** bonus는 일치한 항목에만 적용. 최저 점수가 15라 -15 미만은 항목 누락 발생 */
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
