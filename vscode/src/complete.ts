// 옵션 객체 안 자동완성 · 마우스 올리면 설명(Hover). 어느 객체인지는 context.ts, 여기선 데이터 → 목록 · 설명 글
import type { OptionItem, Os, SnippetItem } from "../../src/types/item";
import { allItems } from "../../src/data";
import { categories } from "../../src/data/categories";
import { OS_LABEL } from "../../src/lib/keys";
import { codeParts } from "../../src/lib/richtext";
import { versionLabel } from "../../src/lib/version";
import { objectContext, type Scope } from "./context";
import { valueSlot } from "./insert";
import { keyLabel } from "./pick";

/** 객체 안 키 하나. 데이터 한 줄이 "x · y · xPercent"처럼 여러 키면 키마다 하나씩 */
export type OptionEntry = {
  scope: Scope;
  key: string;
  item: OptionItem;
  type?: string;
  /** 데이터 한 줄 = 키 하나일 때만 (묶음이면 어느 키 기본값인지 몰라서 비워요) */
  def?: string;
};

/** 옵션이 아닌 type (insert.ts의 NOT_OPTION과 같은 뜻) */
const NOT_OPTION = new Set(["method", "hook", "event", "plugin", "info", "component"]);
/** 옵션이 아니라 인스턴스 속성: swiper.realIndex */
const INSTANCE = new Set(["swiper", "lenis", "tl", "gsap"]);
/** "autoplay.delay" · "init: false" · "prevent: (node) => boolean" → 키 이름만 */
const PIECE = /^([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?(?:\s*:.*)?$/;

function scopeOf(item: OptionItem, parent: string | undefined): Scope | undefined {
  if (item.category === "swiper") return parent ? `swiper.${parent}` : "swiper";
  // GSAP은 중첩 이름이 없고 소제목으로 나눠요: "트윈 옵션" · "ScrollTrigger"
  if (item.category === "gsap" && !parent) return item.group === "ScrollTrigger" ? "gsap.scrollTrigger" : "gsap";
  if (item.category === "lenis" && !parent) return "lenis";
  return undefined;
}

/** 데이터 한 줄 → 키 목록. 메서드 · 이벤트 · HTML 속성처럼 객체 키가 아닌 건 빈 배열 */
export function entriesOf(item: OptionItem): OptionEntry[] {
  if (item.type !== undefined && NOT_OPTION.has(item.type)) return [];
  const pieces = item.name.split(" · ");
  // 타입도 " · "로 같은 개수만큼 묶였으면 나눠요: grid.rows · grid.fill → number · "row" | "column"
  const types = item.type?.split(" · ");
  const typeAt = (i: number) => (types && types.length === pieces.length ? types[i] : item.type);
  let prefix: string | undefined;
  const out: OptionEntry[] = [];
  pieces.forEach((piece, i) => {
    const m = PIECE.exec(piece.trim());
    if (!m) return;
    // "navigation.nextEl · prevEl"의 prevEl은 앞 조각의 navigation을 물려받아요
    const [parent, key] = m[2] ? [m[1], m[2]] : [i > 0 ? prefix : undefined, m[1]];
    if (i === 0) prefix = m[2] ? m[1] : undefined;
    if (parent && INSTANCE.has(parent)) return;
    const scope = scopeOf(item, parent);
    if (!scope) return;
    out.push({ scope, key, item, type: typeAt(i), def: pieces.length === 1 ? item.default : undefined });
  });
  return out;
}

/** scope → 키 목록 (데이터 순서, 같은 키는 처음 것만: stagger와 "stagger: { each … }") */
export const OPTION_SCOPES = new Map<Scope, OptionEntry[]>();
for (const item of allItems) {
  if (item.kind !== "option") continue;
  for (const e of entriesOf(item)) {
    const list = OPTION_SCOPES.get(e.scope) ?? [];
    if (!list.some((x) => x.key === e.key)) list.push(e);
    OPTION_SCOPES.set(e.scope, list);
  }
}

const known = (scope: Scope) => OPTION_SCOPES.has(scope);

/** 커서 앞 글자 → 넣을 수 있는 키 (이미 적은 키는 빼요). 옵션 객체 키 자리가 아니면 빈 배열 */
export function optionCompletions(textBefore: string): OptionEntry[] {
  const ctx = objectContext(textBefore, known);
  if (!ctx) return [];
  return (OPTION_SCOPES.get(ctx.scope) ?? []).filter((e) => !ctx.keys.includes(e.key));
}

/** 키 바로 앞까지 글자 + 키 이름 → 그 옵션 (Hover용) */
export function optionAt(textBeforeKey: string, key: string): OptionEntry | undefined {
  const ctx = objectContext(textBeforeKey, known);
  return ctx && OPTION_SCOPES.get(ctx.scope)?.find((e) => e.key === key);
}

/** 넣을 코드. insert.ts의 값 자리 규칙 그대로: loop: ${1|false,true|}, */
export const entrySnippet = (e: OptionEntry) => `${e.key}: ${valueSlot(e.type, e.def)},`;

const libName = (e: OptionEntry) =>
  `${categories.find((c) => c.id === e.item.category)?.label ?? e.item.category} v${versionLabel(e.item.library.versionRange)}`;

/** 목록 오른쪽 한 줄: "Swiper v14 · number | "auto"" */
export const entryDetail = (e: OptionEntry) => [libName(e), e.type].filter(Boolean).join(" · ");

/** 메모 · 팁 → 마크다운. 코드 이름은 `코드`, [[키]]는 내 OS 키 글자로 */
function markdownText(text: string, os: Os): string {
  return codeParts(text)
    .map((p) => {
      if (p.keys) {
        const { combo, only } = p.keys;
        return only ? `${OS_LABEL[only]} ${keyLabel(combo[only], only)}` : keyLabel(combo[os], os);
      }
      return p.code ? `\`${p.text}\`` : p.text.replace(/[\\*_[\]<>]/g, (c) => `\\${c}`);
    })
    .join("");
}

/** 설명 글 (마크다운). 자동완성 옆 설명 칸과 Hover에 같이 써요 */
export function entryDocs(e: OptionEntry, os: Os): string {
  const { item } = e;
  const meta = [
    e.type && `\`${e.type}\``,
    e.def !== undefined && `기본값 \`${e.def}\``,
    item.since && `${item.since}부터`,
    libName(e),
  ].filter(Boolean);
  const name = item.name === e.key ? "" : ` (\`${item.name}\`)`;
  return [
    `**${item.title}**${name}`,
    meta.join(" · "),
    item.note && markdownText(item.note, os),
    item.tip && `💡 ${markdownText(item.tip, os)}`,
    item.docsUrl && `[공식 문서](${item.docsUrl})`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** 접두어로 넣는 스니펫 (sw-init · gs-to · mx-ellipsis …) */
const PREFIX_SNIPPETS = allItems.filter((i): i is SnippetItem => i.kind === "snippet" && i.prefix !== undefined);

/** 이 자리에 맞는 접두어 스니펫. js 자리엔 ts 스니펫도 */
export function prefixSnippets(lang: "js" | "html" | "scss"): SnippetItem[] {
  return PREFIX_SNIPPETS.filter((s) => s.lang === lang || (lang === "js" && s.lang === "ts"));
}

/**
 * 넣은 뒤 옵션 목록을 띄울 자리 수. 따옴표 안 자리(선택자 "${1:.box}")는 빼요.
 * gsap.fromTo("${1:.box}", { $2 }, { $0 }) → 2
 */
export const objectStops = (code: string) => code.match(/(?<!")\$\{?\d/g)?.length ?? 0;
