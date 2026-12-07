// 옵션 이름 → 에디터에 넣을 스니펫 코드. 이름 모양으로 규칙을 정하고, 안 맞으면 undefined(알림만)
import type { OptionItem } from "../../src/types/item";

/** 객체 옵션을 쓰는 라이브러리. new Swiper(".x", { ... }), gsap.to(el, { ... }), new Lenis({ ... }) */
const OBJECT_OPTION = new Set(["swiper", "gsap", "lenis"]);
/** 옵션이 아닌 type (이름이 한 단어여도 객체 속성으로 넣으면 틀려요) */
const NOT_OPTION = new Set(["method", "hook", "event", "plugin", "info", "component"]);
/** 중첩처럼 보이지만 인스턴스 속성 읽기: swiper.realIndex */
const INSTANCE = new Set(["swiper", "lenis", "tl", "gsap"]);

const IDENT = /^[A-Za-z_$][\w$]*$/;

/** 자리 표시자 안에서 특별한 글자: ${1:...} 안은 $ } \, ${1|...|} 안은 , | \ 도 */
const escPlaceholder = (s: string) => s.replace(/[$}\\]/g, (c) => `\\${c}`);
const escChoice = (s: string) => s.replace(/[$}\\,|]/g, (c) => `\\${c}`);

/**
 * 값 자리. 고를 값이 정해져 있으면 선택 목록(기본값 맨 위), 아니면 기본값, 둘 다 없으면 빈칸.
 * 값을 지어내지 않으려고 기본값이 없으면 빈칸이에요
 */
export function valueSlot(type: string | undefined, def: string | undefined): string {
  const parts = type?.split("|").map((p) => p.trim()) ?? [];
  // 전부 boolean·글자 값일 때만 선택 목록 (number | "auto"처럼 섞이면 숫자를 쳐야 해서 기본값으로)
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

  // gsap.to() · .closest() · math.div() · useGSAP() → 괄호 안에 커서
  if (/^\.?[A-Za-z_$][\w$-]*(?:\.[\w$-]+)*\(\)$/.test(name)) return `${name.slice(0, -2)}($1)`;

  if (type !== undefined && NOT_OPTION.has(type)) {
    // React Hook·함수: useState → useState($1). jQuery .length 같은 속성은 이름 모양에서 걸러져요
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
