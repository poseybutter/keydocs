import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import { itemAtCursor, wordAt } from "./cursorItem";

const idOf = (cat: string, name: string) => allItems.find((i) => i.category === cat && i.kind === "option" && i.name === name)?.id ?? `없음:${name}`;

/** 커서 자리를 | 로 표시한 한 줄 → 항목 id */
const at = (marked: string, cats: string[], languageId = "javascript") => {
  const col = marked.indexOf("|");
  const line = marked.replace("|", "");
  return itemAtCursor({ line, col, textBefore: (s) => line.slice(0, s), cats, languageId });
};

describe("wordAt", () => {
  it("커서 앞뒤 이름 · 앞 객체 · 점으로 붙었는지", () => {
    expect(wordAt("gsap.utils.toArray(x)", 13)).toMatchObject({ word: "toArray", qual: "utils", member: true });
    expect(wordAt("fetch(url)", 5)).toMatchObject({ word: "fetch", member: false });
    expect(wordAt("$(a).closest(b)", 8)).toMatchObject({ word: "closest", qual: undefined, member: true });
    expect(wordAt("a + 1", 3)).toBeUndefined();
    expect(wordAt("x = 12", 5)).toBeUndefined();
  });
});

describe("itemAtCursor", () => {
  it("옵션 객체 키 → 그 옵션 (Hover와 같은 판단)", () => {
    expect(at(`new Swiper(".a", { auto|play: true })`, ["swiper"])).toBe("swiper-autoplay");
    // 값 자리의 같은 이름은 아님
    expect(at(`new Swiper(".a", { loop: auto|play })`, ["swiper"])).toBeUndefined();
  });

  it("같은 이름은 지금 파일 카테고리 먼저 (.closest: 순수 JS · jQuery)", () => {
    expect(at(`el.clos|est(".x")`, ["javascript"])).toBe("js-closest");
    expect(at(`$btn.clos|est(".x")`, ["jquery"])).toBe("jquery-closest");
  });

  it("앞 조각의 앞부분을 물려받아요 (classList.add · remove, swiper.slideTo · slideToLoop)", () => {
    expect(at(`el.classList.tog|gle("a")`, ["javascript"])).toBe("js-class-toggle");
    expect(at(`el.classList.rem|ove("a")`, ["javascript"])).toBe("js-class-add");
    expect(at(`swiper.slideToLo|op(2)`, ["swiper"])).toBe("swiper-slide-to");
  });

  it("전역 객체는 앞부분이 같아야 (gsap.to ≠ arr.to)", () => {
    expect(at(`gsap.t|o(".box", {})`, ["gsap"])).toBe("gsap-to");
    expect(at(`arr.t|o(1)`, ["gsap"])).toBeUndefined();
  });

  it("앞부분 없는 이름: fetch · window.fetch · useState", () => {
    expect(at(`await fet|ch(url)`, ["javascript"])).toBe("js-fetch");
    expect(at(`window.fet|ch(url)`, ["javascript"])).toBe("js-fetch");
    expect(at(`const [a, b] = useSt|ate(0)`, ["react"], "typescriptreact")).toBe("react-use-state");
    // React 파일이 아니면 useState 안 띄움
    expect(at(`useSt|ate(0)`, ["javascript"])).toBeUndefined();
  });

  it("흔한 변수 · 문법 단어는 안 띄워요", () => {
    expect(at(`const lo|op = 1`, ["swiper"])).toBeUndefined();
    expect(at(`fo|r (const el of $items) {}`, ["jquery"])).toBeUndefined();
    expect(at(`my.random|Thing()`, ["javascript"])).toBeUndefined();
  });

  it("SCSS @규칙 · !default · :has()", () => {
    expect(at(`  @incl|ude mq(tablet) {`, ["scss"], "scss")).toBe(idOf("scss", "@mixin · @include"));
    expect(at(`@us|e "sass:map";`, ["scss"], "scss")).toBeDefined();
    expect(at(`$gap: 8px !defa|ult;`, ["scss"], "scss")).toBe(idOf("scss", "!default"));
    expect(at(`.card:ha|s(img) {}`, ["scss"], "scss")).toBe(idOf("scss", ":has()"));
    // @ 없이 같은 단어는 아님
    expect(at(`$include: 1;`.replace("include", "incl|ude"), ["scss"], "scss")).toBeUndefined();
  });

  it("JSX 태그 · 문자열 이벤트 · 객체 키 · 하이픈 속성", () => {
    expect(at(`<Suspen|se fallback={<Spinner />}>`, ["react"], "typescriptreact")).toBe(idOf("react", "<Suspense fallback={…}>"));
    expect(at(`swiper.on("reachE|nd", fn)`, ["swiper"])).toBe(idOf("swiper", "slideChangeTransitionEnd · reachEnd"));
    expect(at(`on: { reachE|nd() {} }`, ["swiper"])).toBe(idOf("swiper", "slideChangeTransitionEnd · reachEnd"));
    expect(at(`document.addEventListener("DOMContentLo|aded", init)`, ["javascript"])).toBe("js-ready");
    expect(at(`el.addEventListener("click", fn, { on|ce: true })`, ["javascript"])).toBe("js-once");
    expect(at(`<div data-lenis-pre|vent>`, ["lenis"], "html")).toBe(idOf("lenis", "data-lenis-prevent"));
    expect(at(`<img loadi|ng="lazy">`, ["swiper"], "html")).toBe(idOf("swiper", 'loading="lazy"'));
    // 변수 reachEnd는 아님
    expect(at(`const reachE|nd = 1`, ["swiper"])).toBeUndefined();
  });

  it("SCSS는 SCSS 항목만, CSS · 다른 파일은 없음", () => {
    expect(at(`$a: map.g|et($m, k);`, ["scss"], "scss")).toBe("scss-map-get");
    expect(at(`el.clos|est(".x")`, [], "css")).toBeUndefined();
    expect(at(`el.clos|est(".x")`, [], "markdown")).toBeUndefined();
  });
});
