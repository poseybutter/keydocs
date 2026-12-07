// 검색 결과(Resolved) → QuickPick 한 줄. vscode 모듈을 안 써서 vitest로 바로 테스트해요
import type { Os } from "../../src/types/item";
import { allItems } from "../../src/data";
import { categories } from "../../src/data/categories";
import { labelOf, steps, OS_LABEL } from "../../src/lib/keys";
import { codeParts } from "../../src/lib/richtext";
import { resolveForTool, type Resolved } from "../../src/lib/resolve";
import { searchItems } from "../../src/lib/search";
import { versionLabel } from "../../src/lib/version";
import { insertCode } from "./insert";

/**
 * Enter를 눌렀을 때 할 일
 * - snippet: 자리 표시자(${1:3000}) 있는 코드 → insertSnippet (나머지 $는 snippetCode()로 이스케이프)
 * - text: 그대로 넣기 (Emmet 펼친 결과처럼 $가 들어가도 자리 표시자로 안 바뀌게)
 * - info: 넣지 않고 알림만 (단축키, 아직 넣기 규칙이 없는 옵션)
 */
export type PickAction =
  | { type: "snippet"; code: string }
  | { type: "text"; text: string }
  | { type: "info"; message: string; url?: string };

export type Pick = { id: string; kind: Resolved["kind"]; label: string; description: string; detail: string; action: PickAction };

const catName = (id: Resolved["category"]) => categories.find((c) => c.id === id)?.label ?? id;

/** ["meta", "shift", "P"] → Mac "⌘⇧P", Windows "Ctrl+Shift+P". 차례로 누르는 키는 "다음"으로 이어요 */
export function keyLabel(tokens: string[], os: Os): string {
  return steps(tokens)
    .map((step) => step.map((t) => labelOf(t, os)).join(os === "mac" ? "" : "+"))
    .join(" 다음 ");
}

/** 메모·팁의 [[키]] · `백틱` 표기를 알림용 글자로: "[[mod+S]] 저장" → Mac "⌘S 저장" */
export function plainText(text: string, os: Os): string {
  return codeParts(text)
    .map((p) => {
      if (!p.keys) return p.text;
      const { combo, only } = p.keys;
      // 한쪽 OS 키만 적힌 건 그 OS 이름을 붙여요: "[[win:F5]]" → "Windows F5"
      return only ? `${OS_LABEL[only]} ${keyLabel(combo[only], only)}` : keyLabel(combo[os], os);
    })
    .join("");
}

/**
 * 스니펫 문법에서 $이름은 변수라서 SCSS의 $lines가 "lines"로 바뀌어 들어가요.
 * 자리 표시자($1, ${1:3000})가 아닌 $는 \$로 바꿔요
 */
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
    // 한 줄에 "Swiper v14 · number | "auto" · 기본값 1 · 7.0부터"
    const meta = [
      `${base.description} v${versionLabel(item.library.versionRange)}`,
      item.type === "method" ? undefined : item.type, // 웹 화면처럼 "method"는 안 보여줘요
      item.default !== undefined ? `기본값 ${item.default}` : undefined,
      item.since ? `${item.since}부터` : undefined,
    ].filter(Boolean);
    return {
      ...base,
      label: item.name,
      description: item.title,
      detail: meta.join(" · "),
      // 넣기 규칙은 insert.ts. 규칙이 없는 이름(x · y 묶음, 문법 설명)은 설명 알림 + 공식 문서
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
    // 자리 표시자는 기본값만 남겨서 보여줘요: ${1:3000} → 3000
    detail: (item.preview ?? item.code).replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d+/g, "").split("\n")[0],
    // Emmet 약어("!")는 넣어도 에디터마다 펼쳐지는 게 달라서 펼친 결과를 넣어요
    action: item.preview ? { type: "text", text: item.preview } : { type: "snippet", code: snippetCode(item.code) },
  };
}

/** VS Code 기준으로 푼 전체 데이터. Cursor 감지는 3단계에서 */
const ITEMS: Resolved[] = allItems.map((i) => resolveForTool(i, "vscode")).filter((i): i is Resolved => i !== null);

/** 검색어가 비면 넣을 수 있는 옵션·스니펫을 먼저, 단축키는 뒤로 */
export function findPicks(query: string, os: Os, items: Resolved[] = ITEMS): Pick[] {
  const hits = query.trim()
    ? searchItems(items, query, os)
    : [...items.filter((i) => i.kind !== "shortcut"), ...items.filter((i) => i.kind === "shortcut")];
  return hits.map((i) => toPick(i, os));
}
