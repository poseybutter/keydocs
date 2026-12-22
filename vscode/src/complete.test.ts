import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import type { OptionItem } from "../../src/types/item";
import { objectContext, openBrackets } from "./context";
import { entryDocs, entrySnippet, objectStops, prefixSnippets } from "./complete";
import { OPTION_SCOPES, entriesOf, optionAt, optionCompletions } from "./options";

const known = (s: string) => OPTION_SCOPES.has(s);
const scope = (text: string) => objectContext(text, known)?.scope;
const keys = (text: string) => optionCompletions(text).map((e) => e.key);
const byName = (category: string, name: string) =>
  allItems.find((i): i is OptionItem => i.kind === "option" && i.category === category && i.name === name)!;

describe("objectContext: 어느 옵션 객체 안인지", () => {
  it("함수 인자 객체", () => {
    expect(scope('const s = new Swiper(".x", { ')).toBe("swiper");
    expect(scope('gsap.to(".box", { x: 100, ')).toBe("gsap");
    expect(scope('gsap.fromTo(el, { x: 0 }, { ')).toBe("gsap");
    expect(scope("tl.from(el, {\n  ")).toBe("gsap");
    expect(scope("gsap.set(el, { ")).toBe("gsap");
    expect(scope("ScrollTrigger.create({ ")).toBe("gsap.scrollTrigger");
    expect(scope("const lenis = new Lenis({ ")).toBe("lenis");
  });
  it("중첩 객체는 부모 키를 따라가요", () => {
    expect(scope('new Swiper(".x", { autoplay: { ')).toBe("swiper.autoplay");
    expect(scope('new Swiper(".x", {\n  pagination: {\n    el: ".p",\n    ')).toBe("swiper.pagination");
    expect(scope('gsap.to(el, { scrollTrigger: { trigger: ".a", ')).toBe("gsap.scrollTrigger");
    // breakpoints 안 화면 너비 객체는 다시 Swiper 옵션
    expect(scope('new Swiper(".x", { breakpoints: { 768: { ')).toBe("swiper");
    expect(scope('new Swiper(".x", { breakpoints: { ')).toBeUndefined();
  });
  it("값 자리 · 문자열 · 주석 · 모르는 객체면 없음", () => {
    expect(scope('new Swiper(".x", { loop: ')).toBeUndefined();
    expect(scope('new Swiper(".x", { loop: tr')).toBeUndefined();
    expect(scope('new Swiper(".x", { el: "{ ')).toBeUndefined();
    expect(scope('new Swiper(".x", { // ')).toBeUndefined();
    expect(scope("const o = { ")).toBeUndefined();
    expect(scope("map.set(k, { ")).toBeUndefined();
    expect(scope("foo({ ")).toBeUndefined();
    // 옵션이 없는 중첩 키 (on: { … } 이벤트)
    expect(scope('new Swiper(".x", { on: { ')).toBeUndefined();
  });
  it("닫힌 괄호 · 값 안 괄호는 무시", () => {
    expect(scope('new Swiper(".x", { autoplay: { delay: 3000 }, ')).toBe("swiper");
    expect(scope('gsap.to(el, { x: () => Math.max(1, 2), ')).toBe("gsap");
    expect(scope("gsap.to(el, { ease: \"power1.out\" }); new Lenis({ ")).toBe("lenis");
  });
  it("이미 적은 키 (안쪽 객체 키는 빼요)", () => {
    const ctx = objectContext('new Swiper(".x", { loop: true, autoplay: { delay: 1 }, "speed": 300, effect: "fade", ', known);
    expect(ctx?.keys).toEqual(["loop", "autoplay", "effect"]);
  });
});

describe("openBrackets", () => {
  it("닫는 따옴표를 빠뜨린 줄은 그 줄에서 끝", () => {
    expect(openBrackets('const a = "abc\nnew Swiper(".x", { ')?.map((o) => o.ch)).toEqual(["(", "{"]);
  });
  it("템플릿 문자열은 줄이 바뀌어도 이어져요", () => {
    expect(openBrackets("const a = `{\n")).toBeUndefined();
  });
});

describe("entriesOf: 데이터 한 줄 → 키", () => {
  it("묶음 이름을 키마다 나눠요", () => {
    expect(entriesOf(byName("gsap", "x · y · xPercent · yPercent")).map((e) => e.key)).toEqual(["x", "y", "xPercent", "yPercent"]);
    expect(entriesOf(byName("swiper", "navigation.nextEl · prevEl")).map((e) => [e.scope, e.key])).toEqual([
      ["swiper.navigation", "nextEl"],
      ["swiper.navigation", "prevEl"],
    ]);
  });
  it("타입도 같은 개수로 묶였으면 나눠요", () => {
    const [rows, fill] = entriesOf(byName("swiper", "grid.rows · grid.fill"));
    expect(rows.type).toBe("number");
    expect(fill.type).toBe('"row" | "column"');
  });
  it("메서드 · 인스턴스 속성 · HTML 속성은 빼요", () => {
    expect(entriesOf(byName("swiper", "swiper.realIndex"))).toEqual([]);
    expect(entriesOf(byName("gsap", "gsap.to()"))).toEqual([]);
    expect(entriesOf(byName("lenis", "data-lenis-prevent"))).toEqual([]);
    expect(entriesOf(byName("swiper", "enabled · swiper.enable() · disable()")).map((e) => e.key)).toEqual(["enabled"]);
  });
  it("ScrollTrigger 소제목은 scrollTrigger 객체 안으로", () => {
    expect(entriesOf(byName("gsap", "scrub"))[0].scope).toBe("gsap.scrollTrigger");
    expect(entriesOf(byName("gsap", "duration"))[0].scope).toBe("gsap");
  });
});

describe("optionCompletions", () => {
  it("이미 적은 키는 빼요", () => {
    const list = keys('new Swiper(".x", { loop: true, ');
    expect(list).toContain("slidesPerView");
    expect(list).not.toContain("loop");
  });
  it("중첩 객체는 그 안 키만", () => {
    expect(keys('new Swiper(".x", { autoplay: { ')).toEqual([
      "delay",
      "disableOnInteraction",
      "pauseOnMouseEnter",
      "reverseDirection",
      "stopOnLastSlide",
    ]);
  });
  it("같은 키는 한 번만 (stagger와 stagger: { each … })", () => {
    expect(keys("gsap.to(el, { ").filter((k) => k === "stagger")).toHaveLength(1);
  });
  it("Lenis 설정 옵션까지", () => {
    expect(keys("new Lenis({ ")).toEqual(expect.arrayContaining(["lerp", "autoRaf", "prevent"]));
  });
});

describe("넣을 코드 · 설명", () => {
  it("insert.ts 값 자리 규칙 그대로", () => {
    const [loop] = optionCompletions('new Swiper(".x", { ').filter((e) => e.key === "loop");
    expect(entrySnippet(loop)).toBe("loop: ${1|false,true|},");
  });
  it("Hover: 키 앞 글자로 옵션 찾기", () => {
    expect(optionAt('gsap.to(el, { scrollTrigger: { ', "scrub")?.item.title).toBe(byName("gsap", "scrub").title);
    expect(optionAt("const o = { ", "scrub")).toBeUndefined();
  });
  it("설명 글: 제목 · 타입 · 기본값 · 공식 문서", () => {
    const e = optionAt('new Swiper(".x", { autoplay: { ', "delay")!;
    const md = entryDocs(e, "mac");
    expect(md).toContain(`**${e.item.title}** (\`autoplay.delay\`)`);
    expect(md).toContain("`number`");
    expect(md).toContain("기본값 `3000`");
    expect(md).toContain("[공식 문서](https://swiperjs.com/swiper-api#param-autoplay-delay)");
  });
});

describe("접두어 뼈대 스니펫", () => {
  it("파일 자리에 맞는 것만", () => {
    expect(prefixSnippets("js").map((s) => s.prefix)).toEqual(expect.arrayContaining(["sw-init", "gs-to", "ln-init"]));
    expect(prefixSnippets("html").map((s) => s.prefix)).toEqual(["sw-html"]);
    expect(prefixSnippets("scss").every((s) => s.prefix?.startsWith("mx-"))).toBe(true);
  });
  it("따옴표 안 자리(선택자)는 옵션 자리로 안 세요", () => {
    expect(objectStops('gsap.to("${1:.box}", {\n  $0\n});')).toBe(1);
    expect(objectStops('gsap.fromTo("${1:.box}", { $2 }, {\n  $0\n});')).toBe(2);
    expect(objectStops("import Lenis from \"lenis\";")).toBe(0);
  });
  it("뼈대의 옵션 자리는 전부 옵션 객체로 인식돼요", () => {
    const wrong = prefixSnippets("js").flatMap((s) =>
      [...s.code.matchAll(/(?<!")\$\{?\d/g)].flatMap((m) => {
        // 그 자리 앞 코드 (앞 자리 표시자는 기본값으로)
        const before = s.code.slice(0, m.index).replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d+/g, "");
        return optionCompletions(before).length > 0 ? [] : [`${s.prefix} @${m.index}`];
      })
    );
    expect(wrong).toEqual([]);
  });
});
