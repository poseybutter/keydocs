import type { Item, KeyCombo, Keymap, Target, Tool } from "../types/item";

export type Resolved = Item & { resolvedKeys?: KeyCombo; resolvedNote?: string };

export function targetOf(tool: Tool, keymap: Keymap): Target {
  return tool === "intellij" && keymap === "default" ? "intellij-default" : tool;
}

export function resolveForTool(item: Item, target: Target): Resolved | null {
  if (item.kind !== "shortcut") return item;
  if (item.tools && !item.tools.includes(target)) return null;
  const o = item.overrides?.[target];
  if (target === "intellij-default" && item.category === "editor" && !item.tools && !o?.keys) return null;
  return {
    ...item,
    resolvedKeys: o?.keys ?? item.keys,
    resolvedNote: o?.note ?? item.note,
  };
}
