import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import { findPicks, keyLabel, plainText, snippetCode } from "./pick";

describe("findPicks", () => {
  it("한국어로 찾으면 웹 검색과 같은 순서로 나와요", () => {
    const r = findPicks("자동 재생", "mac");
    expect(r[0].id).toBe("swiper-autoplay");
  });
  it("옵션은 이름이 제목, 설명이 옆, 라이브러리·버전·기본값이 아래 줄", () => {
    const p = findPicks("slidesperview", "mac")[0];
    expect(p.label).toBe("slidesPerView");
    expect(p.description).toBe("한 화면에 보이는 슬라이드 수");
    expect(p.detail).toBe('Swiper v14 · number | "auto" · 기본값 1');
  });
  it("since가 있으면 아래 줄에 보여줘요", () => {
    const item = allItems.find((i) => i.kind === "option" && i.since)!;
    const p = findPicks("", "mac").find((i) => i.id === item.id);
    expect(p?.detail.endsWith(`${item.kind === "option" ? item.since : ""}부터`)).toBe(true);
  });
  it("메서드는 type(method)을 안 보여줘요", () => {
    const methods = findPicks("", "mac").filter((p) => p.detail.includes("method"));
    expect(methods).toEqual([]);
  });
  it("SCSS 변수($lines)는 스니펫 변수로 안 바뀌게 이스케이프해요", () => {
    expect(snippetCode("@mixin ellipsis($lines: 1) {")).toBe("@mixin ellipsis(\\$lines: 1) {");
  });
  it("자리 표시자는 그대로 두고 나머지 $만 이스케이프해요", () => {
    expect(snippetCode("delay: ${1:3000}, $0 $color")).toBe("delay: ${1:3000}, $0 \\$color");
  });
  it("Emmet은 약어 대신 펼친 결과를 그대로 넣어요", () => {
    const p = findPicks("", "mac").find((i) => i.id === "emmet-boilerplate");
    expect(p?.action).toMatchObject({ type: "text" });
    expect(p?.action.type === "text" && p.action.text.startsWith("<!DOCTYPE html>")).toBe(true);
  });
  it("단축키는 넣지 않고 OS에 맞는 키를 알려줘요", () => {
    const mac = findPicks("⌘⇧P", "mac")[0];
    const win = findPicks("ctrl+shift+p", "win")[0];
    expect(mac.id).toBe("editor-palette");
    expect(mac.detail).toBe("⌘⇧P");
    expect(win.detail).toBe("Ctrl+Shift+P");
    expect(mac.action.type).toBe("info");
  });
  it("검색어가 없으면 넣을 수 있는 것부터, 단축키는 뒤로", () => {
    const kinds = findPicks("", "mac").map((p) => p.kind);
    expect(kinds.lastIndexOf("option")).toBeLessThan(kinds.indexOf("shortcut"));
    expect(kinds.lastIndexOf("snippet")).toBeLessThan(kinds.indexOf("shortcut"));
  });
  it("Cursor·IntelliJ 전용 단축키는 VS Code 기준이라 빠져요", () => {
    const r = findPicks("", "mac");
    const onlyOther = allItems.filter((i) => i.kind === "shortcut" && i.tools && !i.tools.includes("vscode"));
    expect(onlyOther.length).toBeGreaterThan(0);
    expect(r.some((p) => onlyOther.some((i) => i.id === p.id))).toBe(false);
  });
});

describe("keyLabel · plainText", () => {
  it("차례로 누르는 키는 '다음'으로 이어요", () => {
    expect(keyLabel(["ctrl", "N", "then", "T"], "win")).toBe("Ctrl+N 다음 T");
  });
  it("메모의 [[키]]를 OS 기호로 바꾸고, 한쪽 OS 키는 이름을 붙여요", () => {
    expect(plainText("[[mod+S]] 저장", "mac")).toBe("⌘S 저장");
    expect(plainText("[[mod+S]] 저장", "win")).toBe("Ctrl+S 저장");
    expect(plainText("[[win:F5]]", "mac")).toBe("Windows F5");
  });
});

describe("에디터 · 파일 종류", () => {
  it("파일 종류에 맞는 라이브러리가 위로 와요", () => {
    expect(findPicks("자동", "win", { languageId: "typescriptreact" })[0].id).toBe("swiper-autoplay");
    expect(findPicks("상태", "win", { languageId: "typescriptreact" })[0].id).toBe("react-use-reducer");
    const scss = findPicks("색", "win", { languageId: "scss" }).slice(0, 3);
    expect(scss.every((p) => p.id.startsWith("scss-"))).toBe(true);
  });
  it("이름이 정확히 맞으면 다른 라이브러리여도 그대로 1등", () => {
    expect(findPicks("loop", "win", { languageId: "scss" })[0].id).toBe("swiper-loop");
  });
  it("에디터 밖 프로그램 단축키는 뒤로 (빠지진 않음)", () => {
    // 둘 다 키워드 일치(60점). 웹에서는 데이터 순서대로 Figma가 앞
    const ids = findPicks("간격", "win").map((p) => p.id);
    expect(ids.indexOf("swiper-space")).toBeLessThan(ids.indexOf("figma-measure"));
    expect(ids).toContain("figma-measure");
  });
  it("키 조합 검색은 그대로 단축키가 1등", () => {
    expect(findPicks("ctrl+shift+p", "win", { languageId: "scss" })[0].id).toBe("editor-palette");
  });
  it("검색어가 없으면 파일 종류에 맞는 것부터", () => {
    expect(findPicks("", "win", { languageId: "html" })[0].id.startsWith("emmet-")).toBe(true);
    expect(findPicks("", "win", { languageId: "typescriptreact" })[0].id.startsWith("react-")).toBe(true);
    const kinds = findPicks("", "win").map((p) => p.id.split("-")[0]);
    expect(kinds.lastIndexOf("editor")).toBeLessThan(kinds.indexOf("figma"));
  });
  it("Cursor에서는 Cursor 전용 단축키가 나와요", () => {
    const cursorOnly = allItems.find((i) => i.kind === "shortcut" && i.tools?.length === 1 && i.tools[0] === "cursor")!;
    expect(findPicks("", "win", { tool: "cursor" }).some((p) => p.id === cursorOnly.id)).toBe(true);
    expect(findPicks("", "win", { tool: "vscode" }).some((p) => p.id === cursorOnly.id)).toBe(false);
  });
});

describe("파일 버전에 없는 옵션", () => {
  const pick = (name: string, versions: Record<string, string>) => findPicks(name, "win", { languageId: "javascript", versions }).find((p) => p.label === name)!;

  it("검색에는 나오되 없는 버전이라고 표시, 있거나 버전을 모르면 표시 없음", () => {
    expect(pick("rewind", { swiper: "6.4.0" }).detail).toMatch(/^\$\(warning\) Swiper 6\.4\.0에 없음 · Swiper v14/);
    expect(pick("rewind", { swiper: "14.999.999" }).detail).not.toContain("없음");
    expect(pick("rewind", {}).detail).not.toContain("없음");
  });
});
