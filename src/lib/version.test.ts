import { describe, expect, it } from "vitest";
import { compareVersions, majorOf, parseRange, versionLabel } from "./version";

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
