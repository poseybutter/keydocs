import type { CategoryId, Os } from "../types/item";
import type { Resolved } from "../lib/resolve";
import type { EditorContext } from "../lib/host";
import { searchItems } from "../lib/search";
import { optionAvailability } from "../lib/versionDiff";

export type SbView = "auto" | "fav" | CategoryId;

export type Section =
  | { key: string; kind: "at"; items: Resolved[] }
  | { key: string; kind: "here"; scope: string; items: Resolved[] }
  | { key: string; kind: "fav"; items: Resolved[] }
  | { key: string; kind: "cat"; cat: CategoryId; group?: string; items: Resolved[] }
  | { key: string; kind: "results"; items: Resolved[] };

export function startsCollapsed(s: Section, all: Section[]): boolean {
  if (s.kind === "cat" && s.cat === "editor" && all.length > 1) return true;
  return s.kind === "cat" && all.some((x) => x.kind === "here" || x.kind === "at");
}

export const RESULT_LIMIT = 60;

/** vscode/src/pick.ts와 같은 값 유지 */
const FILE_BONUS = 14;
const OTHER_APP_PENALTY = 10;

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
    const bonus = (i: Resolved) => (cats.includes(i.category) ? FILE_BONUS : i.kind === "shortcut" && i.category !== "editor" ? -OTHER_APP_PENALTY : 0);
    return [{ key: "results", kind: "results", items: searchItems(pool, query, os, bonus) }];
  }

  if (view === "fav") return [{ key: "fav", kind: "fav", items: favItems() }];
  if (view !== "auto") return byGroup(view, inCat(view));

  const out: Section[] = [];
  const focus = ctx?.focusId && resolved.find((i) => i.id === ctx.focusId);
  if (focus) out.push({ key: "at", kind: "at", items: [focus] });
  if (ctx?.scope && ctx.scopeIds.length) {
    const items = ctx.scopeIds.map((id) => resolved.find((i) => i.id === id)).filter((i): i is Resolved => !!i && i !== focus);
    // 현재 버전에 없는 옵션은 맨 아래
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
