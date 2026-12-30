import type { CategoryId, Item, Library, Os, Tool } from "../../src/types/item";
import { allItems } from "../../src/data";
import { categories } from "../../src/data/categories";
import { labelOf, steps, OS_LABEL } from "../../src/lib/keys";
import { codeParts } from "../../src/lib/richtext";
import { resolveForTool, type Resolved } from "../../src/lib/resolve";
import { localizeItem } from "../../src/lib/localize";
import { searchItems } from "../../src/lib/search";
import { shownVersion, versionLabel } from "../../src/lib/version";
import { optionAvailability } from "../../src/lib/versionDiff";
import { insertCode } from "./insert";
import { diagLang, tr } from "./messages";

/** snippet: 자리 표시자 포함 · text: 그대로 삽입 · info: 알림만 */
export type PickAction =
  | { type: "snippet"; code: string }
  | { type: "text"; text: string }
  | { type: "info"; message: string; url?: string };

export type Pick = { id: string; kind: Resolved["kind"]; label: string; description: string; detail: string; action: PickAction };

const catName = (id: Resolved["category"]) => {
  const c = categories.find((x) => x.id === id);
  return c ? tr(c.label, c.en?.label ?? c.label) : id;
};

export function keyLabel(tokens: string[], os: Os): string {
  return steps(tokens)
    .map((step) => step.map((t) => labelOf(t, os)).join(os === "mac" ? "" : "+"))
    .join(tr(" 다음 ", " then "));
}

export function plainText(text: string, os: Os): string {
  return codeParts(text)
    .map((p) => {
      if (!p.keys) return p.text;
      const { combo, only } = p.keys;
      return only ? `${OS_LABEL[only]} ${keyLabel(combo[only], only)}` : keyLabel(combo[os], os);
    })
    .join("");
}

/** 스니펫의 $이름은 변수로 처리되므로 SCSS의 $는 \$로 변환 */
export function snippetCode(code: string): string {
  return code.replace(/\$(?!\{?\d)/g, () => "\\$");
}

export function toPick(item: Resolved, os: Os): Pick {
  const base = { id: item.id, kind: item.kind, description: catName(item.category) };
  if (item.kind === "shortcut") {
    const key = keyLabel((item.resolvedKeys ?? item.keys)[os], os);
    const note = item.resolvedNote ?? item.note;
    const plain = note && plainText(note, os);
    return {
      ...base,
      label: item.title,
      detail: key,
      action: { type: "info", message: `${base.description} · ${item.title}: ${key}${plain ? ` (${plain})` : ""}` },
    };
  }
  if (item.kind === "option") {
    const code = insertCode(item);
    const meta = [
      item.library ? `${base.description} v${versionLabel(item.library.versionRange)}` : base.description,
      item.type === "method" ? undefined : item.type,
      item.default !== undefined ? `${tr("기본값", "Default")} ${item.default}` : undefined,
      item.since ? tr(`${item.since}부터`, `Since ${item.since}`) : undefined,
    ].filter(Boolean);
    return {
      ...base,
      label: item.name,
      description: item.title,
      detail: meta.join(" · "),
      action: code
        ? { type: "snippet", code }
        : { type: "info", message: `${item.name}: ${item.title}${item.note ? ` (${plainText(item.note, os)})` : ""}`, url: item.docsUrl },
    };
  }
  const lib = item.library ? ` v${versionLabel(item.library.versionRange)}` : "";
  return {
    ...base,
    label: item.title,
    description: base.description + lib,
    detail: (item.preview ?? item.code).replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d+/g, "").split("\n")[0],
    // Emmet 약어는 에디터마다 결과가 달라 펼친 코드 사용
    action: item.preview ? { type: "text", text: item.preview } : { type: "snippet", code: snippetCode(item.code) },
  };
}

/** Cursor 판별: vscode.env.appName */
export type EditorTool = Extract<Tool, "vscode" | "cursor">;

const cache = new Map<string, Resolved[]>();
function itemsFor(tool: EditorTool): Resolved[] {
  const lang = diagLang();
  const key = `${tool}:${lang}`;
  let items = cache.get(key);
  if (!items) {
    items = allItems.map((i) => resolveForTool(localizeItem(i, lang), tool)).filter((i): i is Resolved => i !== null);
    cache.set(key, items);
  }
  return items;
}

const JS: CategoryId[] = ["swiper", "gsap", "lenis", "jquery", "react", "javascript"];
const LANG_FIRST: Record<string, CategoryId[]> = {
  scss: ["scss"],
  sass: ["scss"],
  css: ["scss"],
  html: ["emmet"],
  javascript: JS,
  typescript: JS,
  javascriptreact: ["react", "gsap", "swiper", "lenis"],
  typescriptreact: ["react", "gsap", "swiper", "lenis"],
};
/** 정확히 일치(100점)를 넘지 않는 범위의 가산점. src/sidebar/sections.ts와 같은 값 유지 */
const LANG_BONUS = 14;
const OTHER_APP_PENALTY = 10;
const otherApp = (i: Resolved) => i.kind === "shortcut" && i.category !== "editor";

type Versions = Partial<Record<Library, string>>;

export const isMissing = (item: Item, versions: Versions): boolean =>
  item.kind === "option" && !!item.library && optionAvailability(item, versions[item.library.name]) === "missing";

function withMissing(pick: Pick, item: Resolved, versions: Versions): Pick {
  if (!isMissing(item, versions) || !("library" in item) || !item.library) return pick;
  const used = `${catName(item.category)} ${shownVersion(versions[item.library.name]!)}`;
  return { ...pick, detail: `$(warning) ${tr(`${used}에 없음`, `Not in ${used}`)} · ${pick.detail}` };
}

export function findPicks(query: string, os: Os, ctx: { tool?: EditorTool; languageId?: string; versions?: Versions } = {}): Pick[] {
  const items = itemsFor(ctx.tool ?? "vscode");
  const first = (ctx.languageId && LANG_FIRST[ctx.languageId]) || [];
  const hits = query.trim()
    ? searchItems(items, query, os, (i) => (first.includes(i.category) ? LANG_BONUS : otherApp(i) ? -OTHER_APP_PENALTY : 0))
    : emptyOrder(items, first);
  return hits.map((i) => withMissing(toPick(i, os), i, ctx.versions ?? {}));
}

/** 현재 파일 카테고리 → 옵션 · 스니펫 → 에디터 단축키 → 그 밖 */
function emptyOrder(items: Resolved[], first: CategoryId[]): Resolved[] {
  const rank = (i: Resolved) => {
    const f = first.indexOf(i.category);
    if (f >= 0) return f;
    return first.length + (i.kind !== "shortcut" ? 0 : otherApp(i) ? 2 : 1);
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}
