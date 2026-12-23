import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import type { SnippetItem } from "../../src/types/item";
import { plainCode } from "../../src/lib/snippet";
import { builtinMajors, builtinTypes, withBuiltinTypes } from "./builtin";
import { checkText } from "./check";
import { lint } from "./lint";
import { OPTION_SCOPES } from "./options";
import pkg from "../package.json";
import schema from "../keydocs.schema.json";

const codes = (file: string, text: string, ...rest: Parameters<typeof checkText> extends [unknown, unknown, ...infer R] ? R : never) =>
  checkText(file, text, ...rest).map((r) => `${r.code}:${r.severity}`);

describe("내장 공식 타입 (Swiper 6~14)", () => {
  it("공식 타입이 있는 메이저만: 5 이하 · 13 없음", () => {
    expect(builtinMajors("swiper")).toEqual([6, 7, 8, 9, 10, 11, 12, 14]);
    expect(builtinTypes("swiper", "5.4.5")).toBeUndefined();
    expect(builtinTypes("swiper", "13.0.0")).toBeUndefined();
    expect(builtinTypes("swiper", "15.0.0")).toBeUndefined();
  });

  it("VS Code 설정 드롭다운 · keydocs.json 자동완성이 내장 메이저와 같음", () => {
    const desc = builtinMajors("swiper").reverse().map(String);
    expect(pkg.contributes.configuration.properties["keydocs.baseline.swiper"].enum).toEqual(["", ...desc]);
    expect(schema.properties.baseline.properties.swiper.examples).toEqual(desc);
  });

  it("공식 마이그레이션 기록과 같음: grid(7) · lazy 삭제(9) · loopedSlides 삭제(11) · loopAddBlankSlides(11)", () => {
    const has = (v: string, key: string) => builtinTypes("swiper", v)!.keys.get("swiper")!.has(key);
    expect([has("6", "slidesPerColumn"), has("7", "slidesPerColumn"), has("7", "grid")]).toEqual([true, false, true]);
    expect([has("8", "lazy"), has("9", "lazy")]).toEqual([true, false]);
    expect([has("10", "loopedSlides"), has("11", "loopedSlides")]).toEqual([true, false]);
    expect([has("10", "loopAddBlankSlides"), has("11", "loopAddBlankSlides")]).toEqual([false, true]);
  });

  it("keydocs 데이터의 Swiper 옵션은 v14 공식 타입에 전부 있음", () => {
    const v14 = builtinTypes("swiper", "14.5.0")!.keys;
    const missing = [...OPTION_SCOPES]
      .filter(([scope]) => scope === "swiper" || scope.startsWith("swiper."))
      .flatMap(([scope, list]) => list.filter((e) => v14.get(scope) && !v14.get(scope)!.has(e.key)).map((e) => `${scope}.${e.key}`));
    expect(missing).toEqual([]);
  });

  it("keydocs 스니펫 오탐 0 (버전 모름 · v14)", () => {
    const wrong = allItems
      .filter((i): i is SnippetItem => i.kind === "snippet" && (i.lang === "js" || i.lang === "ts"))
      .flatMap((s) =>
        [undefined, "14.5.0"].flatMap((v) =>
          lint(plainCode(s.code), withBuiltinTypes({ lang: "js", installed: v ? { swiper: v } : {} }))
            .filter((f) => f.code === "unknown-option")
            .map((f) => `${s.id}@${v ?? "?"}: ${plainCode(s.code).slice(f.start, f.end)}`)
        )
      );
    expect(wrong).toEqual([]);
  });

  const code = 'new Swiper(".s", { slidesPerView: 2, lazy: true, sslidesPerView: 3, loopAddBlankSlides: true, autoplay: { delayy: 1 } }); btn.addEventListener("click", () => s.autoplay.stop());\n';

  it("node_modules 없는 프로젝트: 찾은 버전 메이저의 공식 타입으로", () => {
    const r = checkText("a.js", code, { installed: { swiper: "8.4.7" } });
    const msg = r.map((x) => x.message);
    // v8에는 lazy 있음, loopAddBlankSlides 없음
    expect(msg.some((m) => m.includes("Swiper 8 공식 타입에 없는 옵션") && m.includes("slidesPerView의 오타?"))).toBe(true);
    expect(r.map((x) => `${x.code}:${x.message.split(" ")[0]}`)).toHaveLength(3);
    expect(code.split("\n")[0].slice(r[1].column - 1, r[1].endColumn - 1)).toBe("loopAddBlankSlides");
  });

  it("keydocs.json baseline 메이저로도", () => {
    const r = checkText("a.js", code, {}, { config: { baseline: { swiper: "11" }, rules: {} } });
    // v11: lazy는 legacy 규칙(swiper-lazy)이 먼저 잡음, loopAddBlankSlides는 있음
    expect(r.map((x) => x.code)).toEqual(["swiper-lazy", "unknown-option", "unknown-option"]);
  });

  it("버전 모르면 어느 버전에도 없는 것만, 정보로", () => {
    // lazy · loopAddBlankSlides는 어느 버전엔 있음 → 안 잡음 (lazy는 최신 기준 legacy 규칙이 잡음)
    expect(codes("a.js", code)).toEqual(["swiper-lazy:warning", "unknown-option:info", "unknown-option:info"]);
  });

  it("내장 안 된 메이저(5)는 데이터 기준 오타만", () => {
    expect(codes("a.js", code, { installed: { swiper: "5.4.5" } })).not.toContain("unknown-option:warning");
  });

  it("설치된 .d.ts가 있으면 그쪽 우선", () => {
    const types = { swiper: new Map([["swiper", new Set(["slidesPerView", "lazy", "sslidesPerView", "loopAddBlankSlides", "autoplay"])]]) };
    expect(codes("a.js", 'new Swiper(".s", { sslidesPerView: 3 });', { installed: { swiper: "14.5.0" }, types })).toEqual([]);
  });
});
