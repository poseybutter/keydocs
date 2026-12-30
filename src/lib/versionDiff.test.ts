import { describe, expect, it } from "vitest";
import { allItems } from "../data";
import type { OptionItem } from "../types/item";
import { changesAfter, majorsOf, optionAvailability, presenceOf, typedMajors } from "./versionDiff";

const opt = (category: string, name: string) => allItems.find((i): i is OptionItem => i.kind === "option" && i.category === category && i.name === name)!;

describe("있는 버전 (presenceOf)", () => {
  it("Swiper는 공식 타입 표로: 표 시작(v6)부터 있으면 'v6 이전', 최신까지면 끝 없음", () => {
    expect(typedMajors("swiper")).toEqual([6, 7, 8, 9, 10, 11, 12, 14]);
    expect(presenceOf(opt("swiper", "slidesPerView"))).toEqual({ from: "6", fromBefore: true, to: undefined });
  });

  it("since가 그 메이저 중간이면 since로 시작 (autoplay.pauseOnMouseEnter 6.6.0)", () => {
    const p = presenceOf(opt("swiper", "autoplay.pauseOnMouseEnter"))!;
    expect(p.from).toBe(opt("swiper", "autoplay.pauseOnMouseEnter").since);
    expect(p.fromBefore).toBe(false);
  });

  it("타입 표에 없는 라이브러리는 since만 (Sass)", () => {
    const item = allItems.find((i): i is OptionItem => i.kind === "option" && i.category === "scss" && !!i.since)!;
    expect(presenceOf(item)).toEqual({ from: item.since });
    expect(majorsOf(item)).toBeUndefined();
  });

  it("메서드 · 이벤트 · 클래스는 판단 안 함", () => {
    expect(majorsOf(opt("swiper", ".swiper"))).toBeUndefined();
  });
});

describe("고른 버전에서 (optionAvailability)", () => {
  it("공식 타입 표가 우선: v6에 없는 옵션은 since가 없어도 missing", () => {
    const grid = allItems.find((i): i is OptionItem => i.kind === "option" && i.category === "swiper" && /^grid/.test(i.name));
    if (grid && majorsOf(grid)) expect(optionAvailability(grid, "6")).toBe("missing");
    expect(optionAvailability(opt("swiper", "slidesPerView"), "6")).toBe("ok");
  });

  it("버전 안 고르면 ok", () => {
    expect(optionAvailability(opt("swiper", "slidesPerView"), undefined)).toBe("ok");
  });
});

describe("바뀐 것 (changesAfter)", () => {
  it("고른 메이저 다음 것만, 오래된 순", () => {
    const v8 = changesAfter("swiper", { value: "8", min: "8" });
    expect(v8.map((c) => c.since)).toEqual(["9.0", "9.0", "10.0", "11.0", "12.0"]);
    expect(v8[0]).toMatchObject({ old: "lazy", status: "removed" });
    expect(changesAfter("swiper", { value: "12", min: "12" }).map((c) => c.since)).toEqual([]);
  });

  it("마이너 구간 · 미만 칸", () => {
    const below = changesAfter("jquery", { value: "<3.0", min: "3.0", below: true });
    expect(below.length).toBeGreaterThan(0);
    expect(below.every((c) => c.since >= "3.0")).toBe(true);
  });

  it("최신 버전에서 삭제된 문법은 삭제된 버전으로 표시", () => {
    const sass = changesAfter("sass", { value: "1.92", min: "1.92", max: "1.109" }, "2");
    expect(sass.find((c) => c.id === "sass-slash-div")).toMatchObject({ since: "2.0.0", status: "removed" });
    expect(changesAfter("jquery", { value: "3.4", min: "3.4" }, "3.7").every((c) => c.status !== "removed")).toBe(true);
  });
});
