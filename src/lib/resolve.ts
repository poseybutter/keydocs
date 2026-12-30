import type { Item, KeyCombo, Keymap, Target, Tool } from "../types/item";

export type Resolved = Item & { resolvedKeys?: KeyCombo; resolvedNote?: string };

export function targetOf(tool: Tool, keymap: Keymap): Target {
  return tool === "intellij" && keymap === "default" ? "intellij-default" : tool;
}

/** 해당 툴에서 쓰지 않는 단축키면 null */
export function resolveForTool(item: Item, target: Target): Resolved | null {
  if (item.kind !== "shortcut") return item;
  if (item.tools && !item.tools.includes(target)) return null;
  const o = item.overrides?.[target];
  // 툴 구분은 에디터 카테고리에만 적용
  if (target === "intellij-default" && item.category === "editor" && !item.tools && !o?.keys) return null;
  return {
    ...item,
    resolvedKeys: o?.keys ?? item.keys,
    resolvedNote: o?.note ?? item.note,
  };
}
