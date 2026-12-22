import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import { cursorOptions, fileCategories } from "./editorContext";

describe("fileCategories", () => {
  it("import · 생성자 흔적으로", () => {
    expect(fileCategories("javascript", `import Swiper from "swiper";\nnew Swiper(".a", {});`)).toEqual(["swiper"]);
    expect(fileCategories("typescript", `import { gsap } from "gsap";\nimport Lenis from "lenis";`)).toEqual(["gsap", "lenis"]);
    expect(fileCategories("javascript", `$(document).ready(() => {});`)).toEqual(["jquery"]);
  });

  it("흔적이 없으면 파일 종류로", () => {
    expect(fileCategories("scss", ".a { color: red; }")).toEqual(["scss"]);
    expect(fileCategories("html", "<div></div>")).toEqual(["emmet"]);
    expect(fileCategories("typescriptreact", "export const A = () => null;")).toEqual(["react"]);
    expect(fileCategories("javascript", "const a = 1;")).toEqual(["javascript"]);
  });

  it("HTML 안 스크립트 흔적 + Emmet", () => {
    expect(fileCategories("html", `<script>new Swiper(".a", {})</script>`)).toEqual(["swiper", "emmet"]);
  });

  it("비슷한 이름은 흔적 아님 (Map.set · 템플릿 $ 등)", () => {
    expect(fileCategories("javascript", "const swiperLike = new Map(); const s = `${a}`;")).toEqual(["javascript"]);
  });
});

describe("cursorOptions", () => {
  it("Swiper 옵션 객체 키 자리면 그 옵션 (이미 적은 건 빼고)", () => {
    const { scope, ids } = cursorOptions(`new Swiper(".a", { loop: true, `);
    expect(scope).toBe("swiper");
    expect(ids.length).toBeGreaterThan(5);
    const names = ids.map((id) => allItems.find((i) => i.id === id)).map((i) => (i && "name" in i ? i.name : ""));
    expect(names).not.toContain("loop");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("중첩 객체 (autoplay: { | })", () => {
    expect(cursorOptions(`new Swiper(".a", { autoplay: { `).scope).toBe("swiper.autoplay");
  });

  it("옵션 객체 밖 · 값 자리 · 없음", () => {
    expect(cursorOptions(`const a = { `)).toEqual({ ids: [] });
    expect(cursorOptions(`new Swiper(".a", { loop: `)).toEqual({ ids: [] });
    expect(cursorOptions(undefined)).toEqual({ ids: [] });
  });
});
