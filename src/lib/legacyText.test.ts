import { describe, expect, it } from "vitest";
import { effectiveRule, legacyRules } from "../data/legacy";
import { legacyText } from "./legacyText";

const LATEST = { swiper: "14.0", gsap: "3.15", lenis: "1.3", jquery: "4.0", sass: "2.0", react: "19.0", tailwind: "4.0", next: "16.0" };
const all = (lang: "ko" | "en") => legacyRules.map((r) => legacyText(r, effectiveRule(r, LATEST[r.library]), lang));

describe("지적 문구", () => {
  it("한국어는 끝까지 문장", () => {
    expect(all("ko").filter((m) => !m.split(/(?<=[다요])\. /).every((s) => /(?:다|요|다\.|요\.|window)$/.test(s)))).toEqual([]);
    expect(all("ko").filter((m) => /→|deprecated|\{v\}/.test(m))).toEqual([]);
  });

  it("영어는 마침표로 끝나고 자리 표시가 남지 않음", () => {
    expect(all("en").filter((m) => !m.endsWith(".") || m.includes("{v}"))).toEqual([]);
  });

  it("무엇을 하면 되는지 먼저, 이유는 뒤에", () => {
    const text = (id: string) => legacyText(legacyRules.find((r) => r.id === id)!, { status: "removed", since: "3.0" }, "ko");
    expect(text("jquery-size")).toBe(".size() 대신 .length를 쓰세요. jQuery 3에서 삭제됐습니다.");
    expect(text("jquery-remove-attr-checked")).toBe('jQuery 3부터 이렇게 하면 체크나 선택이 풀리지 않습니다. .prop("checked", false)를 쓰세요.');
  });
});
