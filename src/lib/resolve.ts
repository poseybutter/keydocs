import type { Item, KeyCombo, Keymap, Target, Tool } from "../types/item";

export type Resolved = Item & { resolvedKeys?: KeyCombo; resolvedNote?: string };

/** 툴 + IntelliJ 키맵 → 데이터에서 쓸 기준 */
export function targetOf(tool: Tool, keymap: Keymap): Target {
  return tool === "intellij" && keymap === "default" ? "intellij-default" : tool;
}

/**
 * 선택한 기준으로 아이템을 풀어요.
 * - 그 기준에서 안 쓰는 단축키면 null
 * - overrides가 있으면 키/노트를 덮어써요
 * - IntelliJ 기본 키맵은 VS Code 키가 안 맞아서, 에디터 공통 단축키는 기본 키맵 키를 적어 둔 것만 보여줘요
 */
export function resolveForTool(item: Item, target: Target): Resolved | null {
  if (item.kind !== "shortcut") return item;
  if (item.tools && !item.tools.includes(target)) return null;
  const o = item.overrides?.[target];
  // 툴 구분은 에디터 카테고리에만 있어요. Excel·Figma 같은 다른 단축키는 툴·키맵과 상관없이 그대로
  if (target === "intellij-default" && item.category === "editor" && !item.tools && !o?.keys) return null;
  return {
    ...item,
    resolvedKeys: o?.keys ?? item.keys,
    resolvedNote: o?.note ?? item.note,
  };
}
