import { EN_GROUPS, EN_ITEMS, EN_TYPES, type EnText } from "../data/en";
import type { Item, ShortcutItem, Target } from "../types/item";
import type { Lang } from "./i18n";

function localizeOverrides(overrides: ShortcutItem["overrides"], en: EnText): ShortcutItem["overrides"] {
  if (!overrides) return overrides;
  const entries = Object.entries(overrides).map(([target, o]) => {
    const note = en.overrides?.[target as Target];
    return [target, note === undefined ? o : { ...o, note }];
  });
  return Object.fromEntries(entries);
}

export function localizeItem<T extends Item>(item: T, lang: Lang): T {
  const en = lang === "en" ? EN_ITEMS[item.id] : undefined;
  if (!en) return item;
  const base = { ...item, title: en.title, note: en.note, tip: en.tip, keywords: [...item.keywords, item.title] };
  if (item.kind === "shortcut") return { ...base, overrides: localizeOverrides(item.overrides, en) };
  const group = item.group && (EN_GROUPS[item.group] ?? item.group);
  if (item.kind === "snippet") return { ...base, group, code: en.code ?? item.code, preview: en.preview ?? item.preview };
  return { ...base, group, name: en.name ?? item.name, type: item.type && (EN_TYPES[item.type] ?? item.type) };
}
