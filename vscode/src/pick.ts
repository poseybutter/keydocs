// 검색 결과(Resolved) → QuickPick 한 줄. vscode 모듈을 안 써서 vitest로 바로 테스트해요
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

const catName = (id: Resolved["category"]) => {
  const c = categories.find((x) => x.id === id);
  return c ? tr(c.label, c.en?.label ?? c.label) : id;
};

/** ["meta", "shift", "P"] → Mac "⌘⇧P", Windows "Ctrl+Shift+P". 차례로 누르는 키는 "다음"으로 이어요 */
export function keyLabel(tokens: string[], os: Os): string {
  return steps(tokens)
    .map((step) => step.map((t) => labelOf(t, os)).join(os === "mac" ? "" : "+"))
    .join(tr(" 다음 ", " then "));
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
      item.library ? `${base.description} v${versionLabel(item.library.versionRange)}` : base.description,
      item.type === "method" ? undefined : item.type, // 웹 화면처럼 "method"는 안 보여줘요
      item.default !== undefined ? `${tr("기본값", "Default")} ${item.default}` : undefined,
      item.since ? tr(`${item.since}부터`, `Since ${item.since}`) : undefined,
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

/** 확장이 도는 에디터. vscode.env.appName이 "Cursor"면 cursor (Cursor product.json의 nameLong) */
export type EditorTool = Extract<Tool, "vscode" | "cursor">;

/** 에디터 · 언어 기준으로 푼 전체 데이터. Cursor 전용 단축키는 Cursor에서만 나와요 */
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
/** 파일 언어(languageId) → 먼저 보여줄 카테고리 (앞에 있을수록 먼저) */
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
/**
 * 지금 파일에 맞는 카테고리에 더하는 점수. 이름이 정확히 맞는 것(100)은 못 넘고,
 * "키워드에 들어감"(40)은 "키워드와 같음"(55) 바로 아래까지, "키워드와 같음"은 다른 언어 이름 속 글자(65) 위로 올려요
 * (JS에서 "gap" → calc(100% - $gap)보다 spaceBetween 먼저)
 */
const LANG_BONUS = 14;
/** 에디터 밖 프로그램(Figma·Excel·한글 …) 단축키는 내려요. 빠지진 않고 순서만 뒤로 */
const OTHER_APP_PENALTY = 10;
const otherApp = (i: Resolved) => i.kind === "shortcut" && i.category !== "editor";

type Versions = Partial<Record<Library, string>>;

/** 이 파일이 쓰는 버전에 없는 옵션인지 (공식 타입 표 · since). 버전을 모르면 false */
export const isMissing = (item: Item, versions: Versions): boolean =>
  item.kind === "option" && !!item.library && optionAvailability(item, versions[item.library.name]) === "missing";

/** 없는 옵션이면 고르기 전에 알 수 있게 아래 줄에 표시 */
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

/** 검색어가 비면: 지금 파일에 맞는 카테고리(정한 순서) → 나머지 옵션·스니펫 → 에디터 단축키 → 다른 프로그램 단축키 */
function emptyOrder(items: Resolved[], first: CategoryId[]): Resolved[] {
  const rank = (i: Resolved) => {
    const f = first.indexOf(i.category);
    if (f >= 0) return f;
    return first.length + (i.kind !== "shortcut" ? 0 : otherApp(i) ? 2 : 1);
  };
  // sort는 같은 순위끼리 원래 순서를 지켜요 (ES2019부터 안정 정렬)
  return [...items].sort((a, b) => rank(a) - rank(b));
}
