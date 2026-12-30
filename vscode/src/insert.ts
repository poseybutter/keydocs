import type { OptionItem } from "../../src/types/item";

const OBJECT_OPTION = new Set(["swiper", "gsap", "lenis"]);
/** 객체 속성으로 넣을 수 없는 type */
const NOT_OPTION = new Set(["method", "hook", "event", "plugin", "info", "component"]);
/** 인스턴스 속성: swiper.realIndex */
const INSTANCE = new Set(["swiper", "lenis", "tl", "gsap"]);

const IDENT = /^[A-Za-z_$][\w$]*$/;

/** 자리 표시자 안 특수 문자: $ } \ , | */
const escPlaceholder = (s: string) => s.replace(/[$}\\]/g, (c) => `\\${c}`);
const escChoice = (s: string) => s.replace(/[$}\\,|]/g, (c) => `\\${c}`);

/** 기본값을 모르면 빈칸 */
export function valueSlot(type: string | undefined, def: string | undefined): string {
  const parts = type?.split("|").map((p) => p.trim()) ?? [];
  // 숫자가 섞인 타입(number | "auto")은 선택 목록 제외
  const fixed = parts.length > 0 && parts.every((p) => p === "boolean" || /^"[^"]*"$/.test(p));
  const choices = parts.flatMap((p) => (p === "boolean" ? ["true", "false"] : [p]));
  if (fixed) {
    const ordered = def && choices.includes(def) ? [def, ...choices.filter((c) => c !== def)] : choices;
    return `\${1|${ordered.map(escChoice).join(",")}|}`;
  }
  if (def !== undefined) return `\${1:${escPlaceholder(def)}}`;
  if (type === "string") return `"$1"`;
  if (type === "object") return `{ $1 }`;
  if (type === "array") return `[$1]`;
  return "$1";
}

export function insertCode(item: OptionItem): string | undefined {
  const { name, type } = item;
  const lib = item.category;

  if (/^\.?[A-Za-z_$][\w$-]*(?:\.[\w$-]+)*\(\)$/.test(name)) return `${name.slice(0, -2)}($1)`;

  if (type !== undefined && NOT_OPTION.has(type)) {
    return lib === "react" && IDENT.test(name) ? `${name}($1)` : undefined;
  }
  if (!OBJECT_OPTION.has(lib)) return undefined;

  if (IDENT.test(name)) return `${name}: ${valueSlot(type, item.default)},`;

  const nested = /^([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)$/.exec(name);
  if (nested && !INSTANCE.has(nested[1])) {
    return `${nested[1]}: {\n\t${nested[2]}: ${valueSlot(type, item.default)},\n},`;
  }
  return undefined;
}
