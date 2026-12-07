import { describe, expect, it } from "vitest";
import { THEN, comboFromEvent, parseComboQuery, comboId, comboText, keyFromCode, keys, labelOf, matchesCombo, sortCombo } from "./keys";

const ev = (code: string, m: Partial<Record<"ctrlKey" | "altKey" | "shiftKey" | "metaKey", boolean>> = {}) => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...m,
});

describe("keys()", () => {
  it("mod는 Mac에선 meta, Windows에선 ctrl", () => {
    expect(keys("mod+shift+P")).toEqual({ mac: ["meta", "shift", "P"], win: ["ctrl", "shift", "P"] });
  });
  it("OS별로 다르게 쓸 수 있어요", () => {
    expect(keys("mod+N", "alt+Insert")).toEqual({ mac: ["meta", "N"], win: ["alt", "Insert"] });
  });
});

describe("sortCombo / comboId", () => {
  it("수정키를 ⌃ ⌥ ⇧ ⌘ 순서로 정렬", () => {
    expect(sortCombo(["meta", "shift", "alt", "L"])).toEqual(["alt", "shift", "meta", "L"]);
  });
  it("누른 순서가 달라도 같은 조합이면 같은 id", () => {
    expect(comboId(["shift", "meta", "P"])).toBe(comboId(["meta", "shift", "P"]));
  });
});

describe("keyFromCode", () => {
  it("e.code 기준이라 Mac ⌥ 조합도 안 깨져요", () => {
    expect(keyFromCode("KeyL")).toBe("L");
    expect(keyFromCode("Digit1")).toBe("1");
    expect(keyFromCode("ArrowDown")).toBe("↓");
    expect(keyFromCode("F12")).toBe("F12");
    expect(keyFromCode("ShiftLeft")).toBeNull();
  });
});

describe("comboFromEvent", () => {
  it("⌥⇧↓ → 줄 복제 데이터와 매칭", () => {
    const pressed = comboFromEvent(ev("ArrowDown", { altKey: true, shiftKey: true }))!;
    expect(comboId(pressed)).toBe(comboId(keys("shift+alt+↓").mac));
  });
  it("수정키만 누르면 수정키만 돌려줘요", () => {
    expect(comboFromEvent(ev("AltLeft", { altKey: true }))).toEqual(["alt"]);
  });
});

describe("labelOf", () => {
  it("Mac에서 Backspace는 ⌫, Windows는 글자 그대로", () => {
    expect(labelOf("Backspace", "mac")).toBe("⌫");
    expect(labelOf("Backspace", "win")).toBe("Backspace");
    expect(labelOf("meta", "mac")).toBe("⌘");
  });
});

describe("차례로 누르는 키", () => {
  it('"ctrl+N, T"는 단계 사이에 THEN을 끼워요 (쉼표 키와는 안 헷갈림)', () => {
    expect(keys("ctrl+N, T").win).toEqual(["ctrl", "N", THEN, "T"]);
    expect(keys("mod+shift+,").win).toEqual(["ctrl", "shift", ","]);
  });
  it("정렬은 단계마다, 검색 텍스트에는 THEN이 안 들어가요", () => {
    expect(sortCombo(["shift", "ctrl", "K", THEN, "N"])).toEqual(["ctrl", "shift", "K", THEN, "N"]);
    expect(comboText(keys("ctrl+N, T").win)).not.toContain("then");
  });
  it("키로 찾기: 첫 단계만 눌러도 맞아요", () => {
    const table = keys("ctrl+N, T").win;
    expect(matchesCombo(table, ["ctrl", "N"])).toBe(true);
    expect(matchesCombo(table, ["ctrl", "T"])).toBe(false);
    expect(comboId(table)).not.toBe(comboId(["ctrl", "N"]));
    expect(matchesCombo([], ["ctrl", "N"])).toBe(false);
  });
});

describe("parseComboQuery", () => {
  it("기호 · 단어 · + 섞어 써도 같은 토큰", () => {
    expect(parseComboQuery("⌘⇧P")).toEqual(["meta", "shift", "P"]);
    expect(parseComboQuery("Ctrl + Shift + V")).toEqual(["ctrl", "shift", "V"]);
    expect(parseComboQuery("option enter")).toEqual(["alt", "Enter"]);
    expect(parseComboQuery("f12")).toEqual(["F12"]);
  });
  it("키 조합이 아니면 null", () => {
    expect(parseComboQuery("자동재생")).toBeNull();
    expect(parseComboQuery("cmd")).toBeNull();
    expect(parseComboQuery("p")).toBeNull();
    expect(parseComboQuery("lenis 모달")).toBeNull();
  });
});
