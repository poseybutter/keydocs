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

/** `{` 하나(stack[idx])가 어떤 옵션 객체인지. 키 값이면 부모를 거슬러 올라가요 */
function scopeOf(text: string, stack: Open[], idx: number, known: (scope: Scope) => boolean): Scope | undefined {
  const open = stack[idx];
  if (open.ch !== "{") return undefined;
  const before = text.slice(0, open.at);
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
  const callee = text.slice(0, stack[idx - 1].at);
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
