import { describe, expect, it } from "vitest";
import { allItems } from "../data";
import { resolveForTool, type Resolved } from "./resolve";
import type { Target } from "../types/item";
import { scoreItem, searchItems, suggest } from "./search";

const items = (tool: Target = "vscode") =>
  allItems.map((i) => resolveForTool(i, tool)).filter((i): i is Resolved => i !== null);

describe("searchItems", () => {
  it("띄어쓰기 달라도 찾아요", () => {
    const r = searchItems(items(), "자동 재생", "mac");
    expect(r[0].id).toBe("swiper-autoplay");
  });
  it("여러 단어는 AND로 찾아요", () => {
    const r = searchItems(items(), "lenis 모달", "mac");
    expect(r.map((i) => i.id)).toContain("lenis-stop");
    expect(r.every((i) => i.kind === "option")).toBe(true);
  });
  it("옵션은 코드 이름으로 찾아요", () => {
    const r = searchItems(items(), "slidesperview", "mac");
    expect(r[0].id).toBe("swiper-per-view");
  });
  it("자동완성은 앞에서부터 맞는 걸 먼저 줘요", () => {
    const s = suggest(items(), "자동");
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(8);
    expect(s[0].replace(/\s+/g, "").startsWith("자동")).toBe(true);
  });
  it("키 조합을 글자로 쳐도 그 키가 맨 위에 와요 (기호 · +, 순서 상관없음)", () => {
    for (const q of ["⌘⇧P", "ctrl+shift+p", "Ctrl + Shift + P", "shift cmd p"]) {
      expect(searchItems(items(), q, "mac")[0].id).toBe("editor-palette");
    }
    expect(searchItems(items(), "⌘ + B", "mac")[0].id).toBe("editor-sidebar");
  });
  it("초성으로 찾아요 (ㅈㄷㅈㅅ → 자동재생)", () => {
    const r = searchItems(items(), "ㅈㄷㅈㅅ", "mac");
    expect(r[0].id).toBe("swiper-autoplay");
    expect(r.map((i) => i.id)).toContain("swiper-autoplay-delay");
  });
  it("초성 · 글자가 섞여도 (입력 중인 자동ㅈ) · 띄어 써도", () => {
    // 자동재생 · 자동 줄바꿈 둘 다 "자동ㅈ"으로 시작
    const ids = searchItems(items(), "자동ㅈ", "mac").map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["swiper-autoplay", "editor-word-wrap"]));
    expect(ids).not.toContain("swiper-loop");
    expect(searchItems(items(), "ㅈㄷ ㅈㅅ", "mac")[0].id).toBe("swiper-autoplay");
  });
  it("초성은 영어 · 키 검색을 안 바꿔요", () => {
    expect(searchItems(items(), "slidesperview", "mac")[0].id).toBe("swiper-per-view");
    expect(searchItems(items(), "⌘⇧P", "mac")[0].id).toBe("editor-palette");
  });
  it("초성 자동완성", () => {
    const s = suggest(items(), "ㅈㄷㅈㅅ");
    expect(s.length).toBeGreaterThan(0);
    expect(s[0].replace(/\s+/g, "").startsWith("자동재생")).toBe(true);
  });
  it("키 이름으로도 찾아요", () => {
    const r = searchItems(items(), "cmd shift p", "mac");
    expect(r.some((i) => i.id === "editor-palette")).toBe(true);
  });
});

describe("resolveForTool", () => {
  it("Cursor 전용 단축키는 VS Code 기준에서 빠져요", () => {
    expect(items("vscode").some((i) => i.id === "editor-cursor-chat")).toBe(false);
    expect(items("cursor").some((i) => i.id === "editor-cursor-chat")).toBe(true);
  });
  it("override 노트가 적용돼요", () => {
    const p = items("intellij").find((i) => i.id === "editor-palette")!;
    expect(p.resolvedNote).toContain("Find Action");
  });
});

describe("data", () => {
  it("id가 겹치지 않아요", () => {
    const ids = allItems.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("IntelliJ 기본 키맵은 기본 키맵 키가 있는 것만, 그 키로 보여줘요", () => {
    const d = items("intellij-default");
    // 공통 단축키는 기본 키맵 키로 바뀌어요 (줄 복제: VS Code 키맵 ⇧⌥↓ → 기본 키맵 ⌘D)
    expect(d.find((i) => i.id === "editor-dup-line")?.resolvedKeys?.mac).toEqual(["meta", "D"]);
    // 기본 키맵 키를 안 적은 건(에디터 분할) 안 보여요
    expect(d.some((i) => i.id === "editor-split")).toBe(false);
    // IntelliJ 전용은 두 키맵 다 보이고, 키맵마다 그 키맵 키로 (코드 생성: 기본 ⌘N / VS Code 키맵 ⌃Enter)
    expect(d.find((i) => i.id === "editor-ij-generate")?.resolvedKeys?.mac).toEqual(["meta", "N"]);
    expect(items("intellij").find((i) => i.id === "editor-ij-generate")?.resolvedKeys?.mac).toEqual(["ctrl", "Enter"]);
    // VS Code 키맵에 키가 없는 건 빈 칸 + 안내
    const live = items("intellij").find((i) => i.id === "editor-ij-live");
    expect(live?.resolvedKeys).toEqual({ mac: [], win: [] });
    expect(live?.resolvedNote).toContain("Find Action");
    // Cursor 전용은 안 보여요
    expect(d.some((i) => i.id === "editor-cursor-chat")).toBe(false);
  });

  it("IntelliJ 기본 키맵이어도 에디터가 아닌 단축키는 다 보여요", () => {
    const d = items("intellij-default");
    for (const cat of ["excel", "powerpoint", "word", "hangul", "figma", "devtools"]) {
      const all = allItems.filter((i) => i.category === cat).length;
      expect(d.filter((i) => i.category === cat).length, cat).toBe(all);
    }
  });
});

describe("Swiper 공식 문서 링크", () => {
  it("모든 옵션이 문서의 그 위치(#앵커)로 바로 가요", async () => {
    const { swiper } = await import("../data/swiper");
    const noAnchor = swiper.filter((i) => i.kind === "option").filter((i) => !i.docsUrl?.includes("#") && i.id !== "swiper-element").map((i) => i.name);
    expect(noAnchor).toEqual([]);
    expect(swiper.find((i) => i.id === "swiper-autoplay-delay")?.docsUrl).toBe("https://swiperjs.com/swiper-api#param-autoplay-delay");
    expect(swiper.find((i) => i.id === "swiper-real-index")?.docsUrl).toBe("https://swiperjs.com/swiper-api#prop-swiper-realIndex");
  });
});

describe("GSAP · jQuery 공식 문서 링크", () => {
  it("문서 첫 페이지가 아니라 항목 페이지·위치로 가요", async () => {
    const { gsap } = await import("../data/gsap");
    const { jquery } = await import("../data/jquery");
    const roots = ["https://gsap.com/docs/v3/", "https://gsap.com/docs/v3/Plugins/ScrollTrigger/", "https://api.jquery.com/"];
    expect([...gsap, ...jquery].filter((i) => i.kind === "option").filter((i) => roots.includes(i.docsUrl ?? "")).map((i) => i.name)).toEqual([]);
    expect(jquery.find((i) => i.id === "jquery-closest")?.docsUrl).toBe("https://api.jquery.com/closest/");
    expect(gsap.find((i) => i.id === "gsap-scrub")?.docsUrl).toBe("https://gsap.com/docs/v3/Plugins/ScrollTrigger/#scrub");
  });
});

describe("영어 추천 검색어", () => {
  it("영어 화면의 추천 검색어가 전부 결과를 내요", async () => {
    const { setLang, t } = await import("./i18n");
    setLang("en");
    for (const p of t().popular) expect(searchItems(items(), p, "mac").length, p).toBeGreaterThan(0);
    setLang("ko");
    for (const p of t().popular) expect(searchItems(items(), p, "mac").length, p).toBeGreaterThan(0);
  });
});

describe("영어 검색: 띄어쓰기를 건너뛴 우연한 일치 제외", () => {
  const item = (title: string, note?: string) => ({ id: title, kind: "option", category: "swiper", name: "x", title, note, keywords: [], verified: true }) as unknown as Parameters<typeof scoreItem>[0];

  it("단어 가운데서 시작해 다음 단어로 넘어가는 건 안 맞음", () => {
    expect(scoreItem(item("Call it once before using a plugin"), "gap", "win")).toBe(0);
    expect(scoreItem(item("x", "fixing a position"), "gap", "win")).toBe(0);
  });

  it("단어 안 · 단어 처음부터 이어 쓴 것은 맞음", () => {
    expect(scoreItem(item("Set the gap"), "gap", "win")).toBeGreaterThan(0);
    expect(scoreItem(item("Set the line height"), "lineheight", "win")).toBeGreaterThan(0);
    expect(scoreItem(item("Set the line height"), "line height", "win")).toBeGreaterThan(0);
  });
});
