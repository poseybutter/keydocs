import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import type { OptionItem } from "../../src/types/item";
import { insertCode, valueSlot } from "./insert";

const opt = (id: string) => {
  const i = allItems.find((i) => i.id === id);
  if (i?.kind !== "option") throw new Error(`옵션 없음: ${id}`);
  return i;
};
const byName = (category: string, name: string) =>
  allItems.find((i): i is OptionItem => i.kind === "option" && i.category === category && i.name === name)!;

describe("insertCode", () => {
  it("객체 옵션은 이름: 기본값, 꼴", () => {
    expect(insertCode(opt("swiper-per-view"))).toBe("slidesPerView: ${1:1},");
    expect(insertCode(byName("gsap", "ease"))).toBe('ease: ${1:"power1.out"},');
  });
  it("boolean·글자 값은 선택 목록, 기본값이 맨 위", () => {
    expect(insertCode(byName("swiper", "loop"))).toBe("loop: ${1|false,true|},");
    expect(insertCode(byName("swiper", "allowTouchMove"))).toBe("allowTouchMove: ${1|true,false|},");
    expect(insertCode(byName("swiper", "direction"))).toBe('direction: ${1|"horizontal","vertical"|},');
  });
  it("중첩 옵션은 바깥 객체까지 같이", () => {
    expect(insertCode(byName("swiper", "autoplay.delay"))).toBe("autoplay: {\n\tdelay: ${1:3000},\n},");
  });
  it("인스턴스 속성(swiper.realIndex)은 옵션이 아니라 안 넣어요", () => {
    expect(insertCode(byName("swiper", "swiper.realIndex"))).toBeUndefined();
  });
  it("()로 끝나는 메서드는 괄호 안에 커서", () => {
    expect(insertCode(byName("gsap", "gsap.to()"))).toBe("gsap.to($1)");
    expect(insertCode(byName("jquery", ".closest()"))).toBe(".closest($1)");
    expect(insertCode(byName("scss", "map.deep-merge()"))).toBe("map.deep-merge($1)");
  });
  it("React Hook은 이름($1)", () => {
    expect(insertCode(byName("react", "useState"))).toBe("useState($1)");
  });
  it("묶음 이름·문법 설명·속성은 안 넣어요 (알림)", () => {
    for (const [c, n] of [
      ["gsap", "x · y · xPercent · yPercent"],
      ["scss", '@use "파일" as *'],
      ["jquery", ".length"],
      ["react", "className"],
      ["swiper", "autoplayTimeLeft"],
    ]) {
      expect(insertCode(byName(c, n)), n).toBeUndefined();
    }
  });
  it("넣는 코드는 모두 자리 표시자가 하나 이상", () => {
    const codes = allItems.flatMap((i) => (i.kind === "option" ? [insertCode(i)] : [])).filter(Boolean);
    expect(codes.length).toBeGreaterThan(100);
    for (const c of codes) expect(c).toMatch(/\$\{?1/);
  });
});

describe("valueSlot", () => {
  it("기본값이 없으면 지어내지 않고 빈칸", () => {
    expect(valueSlot("number", undefined)).toBe("$1");
    expect(valueSlot("string", undefined)).toBe('"$1"');
  });
  it("숫자가 섞인 타입은 선택 목록 대신 기본값", () => {
    expect(valueSlot('number | "auto"', "1")).toBe("${1:1}");
  });
  it("자리 표시자 안의 특수 글자는 이스케이프", () => {
    expect(valueSlot(undefined, "a}b$c")).toBe("${1:a\\}b\\$c}");
  });
});
