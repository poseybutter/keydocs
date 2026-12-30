import type { OptionItem } from "../../src/types/item";
import { allItems } from "../../src/data";
import { objectContext, type Scope } from "./context";

export type OptionEntry = {
  scope: Scope;
  key: string;
  item: OptionItem;
  type?: string;
  /** 여러 키를 묶은 항목은 생략 */
  def?: string;
};

/** insert.ts의 NOT_OPTION과 같은 의미 */
const NOT_OPTION = new Set(["method", "hook", "event", "plugin", "info", "component"]);
/** 인스턴스 속성: swiper.realIndex */
const INSTANCE = new Set(["swiper", "lenis", "tl", "gsap"]);
const PIECE = /^([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?(?:\s*:.*)?$/;

function scopeOf(item: OptionItem, parent: string | undefined): Scope | undefined {
  if (item.category === "swiper") return parent ? `swiper.${parent}` : "swiper";
  if (item.category === "gsap" && !parent) return item.group === "ScrollTrigger" ? "gsap.scrollTrigger" : "gsap";
  if (item.category === "lenis" && !parent) return "lenis";
  return undefined;
}

/** 객체 키가 아니면 빈 배열 */
export function entriesOf(item: OptionItem): OptionEntry[] {
  if (item.type !== undefined && NOT_OPTION.has(item.type)) return [];
  const pieces = item.name.split(" · ");
  const types = item.type?.split(" · ");
  const typeAt = (i: number) => (types && types.length === pieces.length ? types[i] : item.type);
  let prefix: string | undefined;
  const out: OptionEntry[] = [];
  pieces.forEach((piece, i) => {
    const m = PIECE.exec(piece.trim());
    if (!m) return;
    // "navigation.nextEl · prevEl"의 prevEl은 앞부분 상속
    const [parent, key] = m[2] ? [m[1], m[2]] : [i > 0 ? prefix : undefined, m[1]];
    if (i === 0) prefix = m[2] ? m[1] : undefined;
    if (parent && INSTANCE.has(parent)) return;
    const scope = scopeOf(item, parent);
    if (!scope) return;
    out.push({ scope, key, item, type: typeAt(i), def: pieces.length === 1 ? item.default : undefined });
  });
  return out;
}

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

export function optionCompletions(textBefore: string): OptionEntry[] {
  const ctx = objectContext(textBefore, known);
  if (!ctx) return [];
  return (OPTION_SCOPES.get(ctx.scope) ?? []).filter((e) => !ctx.keys.includes(e.key));
}

export function optionAt(textBeforeKey: string, key: string): OptionEntry | undefined {
  const ctx = objectContext(textBeforeKey, known);
  return ctx && OPTION_SCOPES.get(ctx.scope)?.find((e) => e.key === key);
}
