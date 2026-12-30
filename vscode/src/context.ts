/** "swiper" · "swiper.autoplay" · "gsap.scrollTrigger" 형식 */
export type Scope = string;

export type ObjectContext = {
  scope: Scope;
  keys: string[];
};

/** 이 호출의 인자 객체가 옵션 객체 */
const CALLS: [RegExp, Scope][] = [
  [/\bnew\s+Swiper\s*$/, "swiper"],
  [/\bnew\s+Lenis\s*$/, "lenis"],
  [/\bScrollTrigger\s*\.\s*create\s*$/, "gsap.scrollTrigger"],
  // .set은 Map.set과 겹쳐 gsap.set만 포함
  [/[\w$)]\s*\.\s*(?:to|from|fromTo)\s*$/, "gsap"],
  [/\bgsap\s*\.\s*set\s*$/, "gsap"],
  // GSAP 2의 cycle은 stagger 메서드 전용
  [/[\w$)]\s*\.\s*stagger(?:To|From|FromTo)\s*$/, "gsap"],
  [/\bnew\s+Tween(?:Max|Lite)\s*$/, "gsap"],
];

const NESTED: Record<string, Scope> = {
  "gsap.scrollTrigger": "gsap.scrollTrigger",
};

type Open = { ch: "{" | "(" | "["; at: number };

/** 커서가 문자열 · 주석 안이면 undefined */
export function openBrackets(text: string): Open[] | undefined {
  const stack: Open[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      const end = text.indexOf("\n", i);
      if (end < 0) return undefined;
      i = end;
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return undefined;
      i = end + 1;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) {
        if (text[j] === "\\") j++;
        // 닫는 따옴표 누락이 다음 줄에 영향을 주지 않도록 줄 끝에서 종료
        else if (text[j] === "\n" && c !== "`") break;
        j++;
      }
      if (j >= text.length) return undefined;
      i = j;
    } else if (c === "{" || c === "(" || c === "[") {
      stack.push({ ch: c, at: i });
    } else if (c === "}" || c === ")" || c === "]") {
      stack.pop();
    }
  }
  return stack;
}

function ownKeys(body: string): string[] {
  const keys: string[] = [];
  let depth = 0;
  const flat = body.replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  for (let i = 0; i < flat.length; i++) {
    const c = flat[i];
    if (c === "{" || c === "(" || c === "[") depth++;
    else if (c === "}" || c === ")" || c === "]") depth--;
    else if (depth === 0 && /[A-Za-z_$]/.test(c) && !/[\w$.]/.test(flat[i - 1] ?? "")) {
      const m = /^([A-Za-z_$][\w$]*)\s*:/.exec(flat.slice(i));
      if (m && /[{,]\s*$|^\s*$/.test(flat.slice(0, i))) keys.push(m[1]);
      if (m) i += m[1].length - 1;
    }
  }
  return keys;
}

const keyBefore = (before: string) => /(?:^|[{,\s])(?:["']([^"']+)["']|([\w$]+))\s*:\s*$/.exec(before)?.slice(1).find(Boolean);

const WINDOW = 200;

function scopeOf(text: string, stack: Open[], idx: number, known: (scope: Scope) => boolean): Scope | undefined {
  const open = stack[idx];
  if (open.ch !== "{") return undefined;
  // 성능을 위해 앞 200자만 확인
  const before = text.slice(Math.max(0, open.at - WINDOW), open.at);
  const key = keyBefore(before);
  if (key !== undefined) {
    if (idx === 0 || stack[idx - 1].ch !== "{") return undefined;
    const parent = scopeOf(text, stack, idx - 1, known);
    if (!parent) return undefined;
    if (parent === "swiper.breakpoints") return "swiper";
    const nested = NESTED[`${parent}.${key}`] ?? `${parent}.${key}`;
    return known(nested) || nested === "swiper.breakpoints" ? nested : undefined;
  }
  if (idx === 0 || stack[idx - 1].ch !== "(") return undefined;
  const callee = text.slice(Math.max(0, stack[idx - 1].at - WINDOW), stack[idx - 1].at);
  return CALLS.find(([re]) => re.test(callee))?.[1];
}

/** 키 자리가 아니면 undefined */
export function objectContext(textBefore: string, known: (scope: Scope) => boolean): ObjectContext | undefined {
  const stack = openBrackets(textBefore);
  if (!stack?.length) return undefined;
  const idx = stack.length - 1;
  const scope = scopeOf(textBefore, stack, idx, known);
  if (!scope || scope === "swiper.breakpoints") return undefined;
  const body = textBefore.slice(stack[idx].at + 1);
  // 콜론 뒤는 값 자리
  const tail = body.replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  const last = lastTopLevelComma(tail);
  if (tail.slice(last + 1).includes(":")) return undefined;
  return { scope, keys: ownKeys(body) };
}

function lastTopLevelComma(s: string): number {
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    const c = s[i];
    if (c === "}" || c === ")" || c === "]") depth++;
    else if (c === "{" || c === "(" || c === "[") depth--;
    else if (c === "," && depth === 0) return i;
  }
  return -1;
}

/** 주석 · 문자열 내용을 공백으로 치환 (위치 유지). keepStrings: 문자열 유지 */
export function mask(text: string, keepStrings = false): string {
  const out = text.split("");
  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " ";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      const end = text.indexOf("\n", i);
      const to = end < 0 ? text.length : end;
      blank(i, to);
      i = to;
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      const to = end < 0 ? text.length : end + 2;
      blank(i, to);
      i = to - 1;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) {
        if (text[j] === "\\") j++;
        else if (text[j] === "\n" && c !== "`") break;
        j++;
      }
      if (!keepStrings) blank(i + 1, Math.min(j, text.length));
      i = j;
    }
  }
  return out.join("");
}

export type KeyAt = { name: string; start: number; end: number };
export type ObjectAt = { scope: Scope; keys: KeyAt[] };

/** masked는 mask() 결과 */
export function scanObjects(masked: string, known: (scope: Scope) => boolean): ObjectAt[] {
  const stack: Open[] = [];
  const objs: (ObjectAt | undefined)[] = [];
  const result: ObjectAt[] = [];
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === "{" || c === "(" || c === "[") {
      stack.push({ ch: c, at: i });
      const scope = c === "{" ? scopeOf(masked, stack, stack.length - 1, known) : undefined;
      const obj = scope && scope !== "swiper.breakpoints" ? { scope, keys: [] } : undefined;
      objs.push(obj);
      if (obj) result.push(obj);
    } else if (c === "}" || c === ")" || c === "]") {
      stack.pop();
      objs.pop();
    } else if (/[A-Za-z_$]/.test(c) && !/[\w$.]/.test(masked[i - 1] ?? "")) {
      const name = /^[A-Za-z_$][\w$]*/.exec(masked.slice(i, i + 80))![0];
      const obj = objs[objs.length - 1];
      if (obj && /^\s*:/.test(masked.slice(i + name.length, i + name.length + 40)) && /[{,]\s*$/.test(masked.slice(Math.max(0, i - 40), i))) {
        obj.keys.push({ name, start: i, end: i + name.length });
      }
      i += name.length - 1;
    }
  }
  return result;
}
