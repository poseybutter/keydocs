import { describe, expect, it } from "vitest";
import { availability, compareVersions, majorOf, parseRange, versionChoices, versionLabel } from "./version";

describe("versionRange", () => {
  it("하한 + 상한 꼴만 읽어요", () => {
    expect(parseRange(">=3.7 <4")).toEqual({ min: "3.7", max: "4" });
    expect(parseRange("^14")).toBeUndefined();
    expect(parseRange(">=14")).toBeUndefined();
  });

  it("화면에는 하한만 보여줘요", () => {
    expect(versionLabel(">=14 <15")).toBe("14");
    expect(versionLabel(">=3.7 <4")).toBe("3.7");
    expect(majorOf(">=3.7 <4")).toBe(3);
  });

  it("빠진 자리는 0으로 비교해요", () => {
    expect(compareVersions("3.7", "4")).toBeLessThan(0);
    expect(compareVersions("4", "4.0.0")).toBe(0);
    expect(compareVersions("14.1", "14")).toBeGreaterThan(0);
  });
});

describe("내 버전 고르기", () => {
  it("since가 걸친 메이저가 3개 이상이면 메이저 단위", () => {
    expect(versionChoices(["3.4.0", "7.4.0", "9.0.0"], ">=14 <15").map((c) => c.value)).toEqual(
      ["13", "12", "11", "10", "9", "8", "7", "6", "5", "4", "3"]
    );
    // Swiper 13은 발매 안 됨
    expect(versionChoices(["3.4.0", "9.0.0"], ">=14 <15", [13]).map((c) => c.value).slice(0, 2)).toEqual(["12", "11"]);
  });

  it("아니면 since가 바뀌는 마이너 지점 + 그 아래", () => {
    const c = versionChoices(["3.8.0", "3.10.0", "3.11.0", "3.13.0"], ">=3 <4");
    expect(c.map((x) => x.value)).toEqual(["3.13", "3.11", "3.10", "3.8", "<3.8"]);
    expect(c[1]).toEqual({ value: "3.11", min: "3.11", max: "3.12" });
    expect(c[2].max).toBeUndefined();
  });

  it("가장 낮은 지점이 X.0이거나 0.x면 그 아래 칸은 없음", () => {
    expect(versionChoices(["1.0", "1.7"], ">=3.7 <4").map((c) => c.value)).toEqual(["1.7", "1.0"]);
    expect(versionChoices(["0.2.12", "1.0.9", "1.1.0"], ">=1 <2").map((c) => c.value)).toEqual(["1.1", "1.0", "0.2"]);
  });

  it("맨 위 칸은 메이저가 기준보다 낮으면 기준 버전까지 범위, 같으면 '이상'", () => {
    expect(versionChoices(["1.0", "1.7"], ">=3.7 <4")[0]).toEqual({ value: "1.7", min: "1.7", max: "3.7" });
    expect(versionChoices(["3.8.0", "3.13.0"], ">=3 <4")[0]).toEqual({ value: "3.13", min: "3.13", top: true });
  });

  it("나중에 들어온 건 missing, 고른 버전 중간부터면 partial", () => {
    expect(availability("7.4.0", "6")).toBe("missing");
    expect(availability("7.4.0", "7")).toBe("partial");
    expect(availability("7.0.0", "7")).toBe("ok");
    expect(availability("3.10.0", "<3.8")).toBe("missing");
    expect(availability("1.0.44", "1.0")).toBe("partial");
    expect(availability(undefined, "6")).toBe("ok");
    expect(availability("9.0.0", undefined)).toBe("ok");
  });
});
