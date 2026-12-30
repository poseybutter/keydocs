// 커서 앞 글자 → 지금 어느 라이브러리 옵션 객체 안인지. vscode 모듈 없이 글자만 보고 판단해요 (vitest로 테스트)

/**
 * 옵션 객체 종류. 데이터의 옵션 이름이 "autoplay.delay"면 swiper.autoplay 안에서 delay로 보여줘요
 * - swiper: new Swiper(el, { … }) (breakpoints: { 768: { … } } 안도 같아요)
 * - gsap: gsap.to · from · fromTo · set, tl.to … 의 트윈 옵션
 * - gsap.scrollTrigger: 트윈 안 scrollTrigger: { … }, ScrollTrigger.create({ … })
 * - lenis: new Lenis({ … })
 */
export type Scope = string;

export type ObjectContext = {
  scope: Scope;
  /** 이 객체에 이미 적은 키. 자동완성에서 빼요 */
  keys: string[];
};

/** 괄호 앞 글자 끝이 이 모양이면 그 괄호 안 객체가 옵션 객체 */
const CALLS: [RegExp, Scope][] = [
  [/\bnew\s+Swiper\s*$/, "swiper"],
  [/\bnew\s+Lenis\s*$/, "lenis"],
  [/\bScrollTrigger\s*\.\s*create\s*$/, "gsap.scrollTrigger"],
  // tl.to · timeline.from처럼 이름이 제각각이라 .to · .from · .fromTo는 다 받아요. .set은 Map.set이 흔해서 gsap.set만
  [/[\w$)]\s*\.\s*(?:to|from|fromTo)\s*$/, "gsap"],
  [/\bgsap\s*\.\s*set\s*$/, "gsap"],
  // GSAP 2: cycle은 stagger 메서드 전용이라 여기를 봐야 잡혀요
  [/[\w$)]\s*\.\s*stagger(?:To|From|FromTo)\s*$/, "gsap"],
  [/\bnew\s+Tween(?:Max|Lite)\s*$/, "gsap"],
];

/** 객체 안 키 이름 → 그 값 객체의 scope. 데이터로 못 정하는 것만 (나머지는 "부모.키") */
const NESTED: Record<string, Scope> = {
  "gsap.scrollTrigger": "gsap.scrollTrigger",
};

type Open = { ch: "{" | "(" | "["; at: number };

/**
 * 문자열 · 주석은 건너뛰고 닫히지 않은 괄호만 쌓아요. 커서가 문자열 · 주석 안이면 undefined.
 * 템플릿 문자열의 ${ } 안과 정규식 리터럴은 따지지 않아요 (옵션 객체 바로 앞에 거의 없어서)
 */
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
        // 따옴표 문자열은 줄이 바뀌면 끝 (닫는 따옴표를 빠뜨린 줄 때문에 아래가 다 문자열이 되지 않게)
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

/** 이 객체에 바로 들어 있는 키 (안쪽 객체 · 배열 · 괄호 속 키는 빼요) */
function ownKeys(body: string): string[] {
  const keys: string[] = [];
  let depth = 0;
  // 문자열은 비워서 따옴표 안 콜론 · 괄호에 안 걸리게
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

/** 이 `{` 앞이 `키:`면 그 키 이름 (따옴표 키 · 숫자 키 포함) */
const keyBefore = (before: string) => /(?:^|[{,\s])(?:["']([^"']+)["']|([\w$]+))\s*:\s*$/.exec(before)?.slice(1).find(Boolean);

const WINDOW = 200;

/** `{` 하나(stack[idx])가 어떤 옵션 객체인지. 키 값이면 부모를 거슬러 올라가요 */
function scopeOf(text: string, stack: Open[], idx: number, known: (scope: Scope) => boolean): Scope | undefined {
  const open = stack[idx];
  if (open.ch !== "{") return undefined;
  // 키 이름 · 함수 이름만 보면 돼서 바로 앞 200자만 (파일 전체 검사에서 { 마다 처음부터 읽지 않게)
  const before = text.slice(Math.max(0, open.at - WINDOW), open.at);
  const key = keyBefore(before);
  if (key !== undefined) {
    if (idx === 0 || stack[idx - 1].ch !== "{") return undefined;
    const parent = scopeOf(text, stack, idx - 1, known);
    if (!parent) return undefined;
    // Swiper breakpoints: { 768: { … } } 안은 다시 Swiper 옵션
    if (parent === "swiper.breakpoints") return "swiper";
    const nested = NESTED[`${parent}.${key}`] ?? `${parent}.${key}`;
    return known(nested) || nested === "swiper.breakpoints" ? nested : undefined;
  }
  // 함수 인자: 바로 바깥이 ( 이고 그 ( 앞이 new Swiper · gsap.to …
  if (idx === 0 || stack[idx - 1].ch !== "(") return undefined;
  const callee = text.slice(Math.max(0, stack[idx - 1].at - WINDOW), stack[idx - 1].at);
  return CALLS.find(([re]) => re.test(callee))?.[1];
}

/**
 * 커서 앞 글자로 지금 옵션 객체의 "키 자리"인지 판단해요.
 * `{ loop: true, au|` → swiper, `{ loop: |` (값 자리) · 문자열 안 · 모르는 객체 → undefined
 * @param known 옵션이 있는 scope인지 (중첩 키 판단용)
 */
export function objectContext(textBefore: string, known: (scope: Scope) => boolean): ObjectContext | undefined {
  const stack = openBrackets(textBefore);
  if (!stack?.length) return undefined;
  const idx = stack.length - 1;
  const scope = scopeOf(textBefore, stack, idx, known);
  if (!scope || scope === "swiper.breakpoints") return undefined;
  const body = textBefore.slice(stack[idx].at + 1);
  // 마지막 , 뒤에 콜론이 있으면 값을 쓰는 중이에요 (body 안 괄호는 이미 닫혀서 , 는 이 객체 것)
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

/* ── 파일 전체 검사용 (lint.ts) ─────────────────────────────── */

/**
 * 주석은 공백으로, 문자열은 따옴표만 남기고 내용을 공백으로 (글자 위치 · 줄바꿈은 그대로).
 * keepStrings면 문자열 내용은 남겨요 (import 경로 · ease 이름 검사용)
 */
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

/**
 * 파일 전체의 옵션 객체와 그 안에 바로 적은 키 위치.
 * masked는 mask()를 거친 글자 (문자열 · 주석 안 괄호에 안 걸리게)
 */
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
      // 키 자리: 바로 앞(공백 빼고)이 { 또는 , 이고 뒤에 콜론
      if (obj && /^\s*:/.test(masked.slice(i + name.length, i + name.length + 40)) && /[{,]\s*$/.test(masked.slice(Math.max(0, i - 40), i))) {
        obj.keys.push({ name, start: i, end: i + name.length });
      }
      i += name.length - 1;
    }
  }
  return result;
}
