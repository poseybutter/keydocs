import { describe, expect, it } from "vitest";
import { codeParts } from "./richtext";

const codes = (t: string) => codeParts(t).filter((p) => p.code).map((p) => p.text);

describe("codeParts", () => {
  it("코드처럼 생긴 토큰만 골라요", () => {
    expect(codes("swiper/modules에서 가져와 slidesPerView보다 많으면 data-lenis-prevent를 붙여요")).toEqual([
      "swiper/modules",
      "slidesPerView",
      "data-lenis-prevent",
    ]);
    expect(codes("window.$ = window.jQuery로 .on()을 써요")).toEqual(["window.$", "window.jQuery", ".on()"]);
  });

  it("단어 중간이나 브랜드 이름은 코드로 안 봐요", () => {
    expect(codes("IntelliJ와 ScrollTrigger, jQuery, iOS")).toEqual([]);
    expect(codes("VS Code, KWCAG 2.2 기준")).toEqual([]);
  });

  it("백틱으로 감싸면 무조건 코드", () => {
    expect(codeParts("`paused: true`로 만들어요")).toEqual([
      { text: "paused: true", code: true },
      { text: "로 만들어요", code: false },
    ]);
  });

  it("조각을 이어 붙이면 원래 글과 같아요 (백틱 없을 때)", () => {
    const t = "Navigation, Pagination 등은 swiper/modules에서 가져와요";
    expect(codeParts(t).map((p) => p.text).join("")).toBe(t);
  });
});

describe("메모 안의 키 [[...]]", () => {
  const keyParts = (t: string) => codeParts(t).filter((p) => p.keys).map((p) => p.keys);

  it("mod는 OS마다, |로 나누면 Mac | Windows", () => {
    expect(keyParts("위에 새 줄은 [[mod+alt+Enter]]")[0]?.combo).toEqual({ mac: ["meta", "alt", "Enter"], win: ["ctrl", "alt", "Enter"] });
    expect(keyParts("줄이기는 [[alt+↓|ctrl+shift+W]]")[0]?.combo.win).toEqual(["ctrl", "shift", "W"]);
  });

  it("mac: / win:은 한쪽 OS만", () => {
    expect(keyParts("Windows는 [[win:F5]]도 가능")[0]).toEqual({ combo: { mac: ["F5"], win: ["F5"] }, only: "win" });
  });

  it("키가 ] 이어도 잘 끊어요", () => {
    expect(keyParts("[[mod+]]]는 들여쓰기")[0]?.combo.mac).toEqual(["meta", "]"]);
    expect(keyParts("[[mod+[]]는 내어쓰기")[0]?.combo.win).toEqual(["ctrl", "["]);
  });

  it("데이터 note·tip에 글자로 쓴 키(⌘ ⌥ ⇧ ⌃)가 남아 있지 않아요", async () => {
    const { allItems } = await import("../data");
    const raw = allItems
      .flatMap((i) => [i.note, i.tip, ...(i.kind === "shortcut" ? Object.values(i.overrides ?? {}).map((o) => o?.note) : [])])
      .filter((t): t is string => !!t);
    const left = raw.map((t) => t.replace(/\[\[.+?\]\](?!\])/g, "")).filter((t) => /[⌘⌥⇧⌃]/.test(t));
    expect(left).toEqual([]);
  });
});
