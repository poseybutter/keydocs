// 사이드바 목록을 어떻게 묶을지 (화면 없이 테스트할 수 있게 따로)
import type { CategoryId, Os } from "../types/item";
import type { Resolved } from "../lib/resolve";
import type { EditorContext } from "../lib/host";
import { searchItems } from "../lib/search";
import { optionAvailability } from "../lib/versionDiff";

/** "auto" = 지금 파일에 맞춰, "fav" = 즐겨찾기, 그 밖은 카테고리 하나 */
export type SbView = "auto" | "fav" | CategoryId;

export type Section =
  | { key: string; kind: "at"; items: Resolved[] }
  | { key: string; kind: "here"; scope: string; items: Resolved[] }
  | { key: string; kind: "fav"; items: Resolved[] }
  | { key: string; kind: "cat"; cat: CategoryId; group?: string; items: Resolved[] }
  | { key: string; kind: "results"; items: Resolved[] };

/** 처음에 접어 둘 섹션 (누르면 펼침) */
export function startsCollapsed(s: Section, all: Section[]): boolean {
  if (s.kind === "cat" && s.cat === "editor" && all.length > 1) return true;
  // 커서 위치 항목 · 옵션이 있으면 나머지 카테고리는 접어서 그게 먼저 보이게
  return s.kind === "cat" && all.some((x) => x.kind === "here" || x.kind === "at");
}

/** 검색 결과는 이만큼만 (사이드바는 좁아서 길면 못 찾음) */
export const RESULT_LIMIT = 60;

/** pick.ts와 같은 값: 지금 파일 카테고리는 위로, 에디터 밖 프로그램 단축키는 아래로 */
const FILE_BONUS = 14;
const OTHER_APP_PENALTY = 10;

/** 카테고리 안 소제목(group)별로 나눠요. 소제목이 하나뿐이면 한 섹션 */
function byGroup(cat: CategoryId, items: Resolved[]): Section[] {
  const groups = new Map<string, Resolved[]>();
  for (const i of items) {
    const g = ("group" in i && i.group) || "";
    groups.set(g, [...(groups.get(g) ?? []), i]);
  }
  if (groups.size <= 1) return [{ key: `cat:${cat}`, kind: "cat", cat, items }];
  return [...groups].map(([g, list]) => ({ key: `cat:${cat}:${g}`, kind: "cat", cat, group: g || undefined, items: list }));
}

export function buildSections(opts: {
  resolved: Resolved[];
  ctx: EditorContext | undefined;
  view: SbView;
  favs: string[];
  query: string;
  os: Os;
}): Section[] {
  const { resolved, ctx, view, favs, query, os } = opts;
  const inCat = (c: CategoryId) => resolved.filter((i) => i.category === c);
  const favItems = () => favs.map((id) => resolved.find((i) => i.id === id)).filter((i): i is Resolved => !!i);

  if (query.trim()) {
    const pool = view === "auto" ? resolved : view === "fav" ? favItems() : inCat(view);
    const cats = ctx?.cats ?? [];
    // 지금 파일에 맞는 카테고리는 조금 위로, 에디터 밖 프로그램(Excel·한글 …) 단축키는 조금 아래로
    const bonus = (i: Resolved) => (cats.includes(i.category) ? FILE_BONUS : i.kind === "shortcut" && i.category !== "editor" ? -OTHER_APP_PENALTY : 0);
    return [{ key: "results", kind: "results", items: searchItems(pool, query, os, bonus) }];
  }

  if (view === "fav") return [{ key: "fav", kind: "fav", items: favItems() }];
  if (view !== "auto") return byGroup(view, inCat(view));

  const out: Section[] = [];
  const focus = ctx?.focusId && resolved.find((i) => i.id === ctx.focusId);
  if (focus) out.push({ key: "at", kind: "at", items: [focus] });
  if (ctx?.scope && ctx.scopeIds.length) {
    // 바로 위 "커서 위치"에 이미 펼쳐 둔 항목은 다시 안 보여요
    const items = ctx.scopeIds.map((id) => resolved.find((i) => i.id === id)).filter((i): i is Resolved => !!i && i !== focus);
    // 이 파일 버전에 없는 옵션은 맨 아래로 (넣으면 바로 지적되는 걸 먼저 권하지 않게)
    const missing = (i: Resolved) => i.kind === "option" && !!i.library && optionAvailability(i, ctx.versions[i.library.name]) === "missing";
    const ordered = [...items.filter((i) => !missing(i)), ...items.filter(missing)];
    if (items.length) out.push({ key: `here:${ctx.scope}`, kind: "here", scope: ctx.scope, items: ordered });
  }
  const fav = favItems();
  if (fav.length) out.push({ key: "fav", kind: "fav", items: fav });
  for (const c of (ctx?.cats ?? []) as CategoryId[]) {
    const items = inCat(c);
    if (items.length) out.push({ key: `cat:${c}`, kind: "cat", cat: c, items });
  }
  out.push({ key: "cat:editor", kind: "cat", cat: "editor", items: inCat("editor") });
  return out;
}
