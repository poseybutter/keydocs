import { describe, expect, it } from "vitest";
import { plainCode } from "./snippet";

describe("plainCode", () => {
  it("자리 표시자는 기본값만 남겨요", () => {
    expect(plainCode('gsap.to("${1:.box}", {\n  $0\n});')).toBe('gsap.to(".box", {\n});');
    expect(plainCode('gsap.fromTo("${1:.box}", { $2 }, {\n  $0\n});')).toBe('gsap.fromTo(".box", {}, {\n});');
    expect(plainCode("loop: ${1|false,true|},")).toBe("loop: false,");
  });
  it("SCSS $변수는 그대로", () => {
    expect(plainCode("@mixin ellipsis($lines: 1) {}")).toBe("@mixin ellipsis($lines: 1) {}");
  });
});
