import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorContext } from "../lib/host";

// VS Code webview 흉내: acquireVsCodeApi + 확장이 넣어 주는 저장값 meta
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let posted: { type: string; [k: string]: unknown }[];
let host: HTMLDivElement;
let root: Root;

async function mount(state: Record<string, unknown> = {}) {
  vi.resetModules();
  posted = [];
  vi.stubGlobal("acquireVsCodeApi", () => ({ postMessage: (m: { type: string }) => posted.push(m) }));
  document.head.querySelector('meta[name="keydocs-state"]')?.remove();
  const meta = document.createElement("meta");
  meta.name = "keydocs-state";
  meta.content = JSON.stringify(state);
  document.head.append(meta);

  const { setLang } = await import("../lib/i18n");
  setLang("ko");
  const { default: SidebarApp } = await import("./SidebarApp");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<SidebarApp />));
}

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const CTX: EditorContext = { hasEditor: true, os: "win", tool: "vscode", scopeIds: [], cats: [], versions: {} };
const send = (ctx: Partial<EditorContext>) =>
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data: { type: "context", ctx: { ...CTX, ...ctx } } }));
  });
const titles = () => Array.from(host.querySelectorAll(".sb-sec__name")).map((e) => e.textContent);
const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());

describe("사이드바", () => {
  beforeEach(() => mount());

  it("그려지면 확장에 상황을 달라고 해요", () => {
    expect(posted).toContainEqual({ type: "ready" });
  });

  it("편집기가 없으면 안내 + 에디터 단축키", () => {
    send({ hasEditor: false });
    expect(host.querySelector(".sb__hint")?.textContent).toContain("파일을 열면");
    expect(titles()).toEqual(["에디터 단축키"]);
  });

  it("커서가 Swiper 옵션 객체 안이면 그 옵션이 맨 위, 나머지는 접힘", () => {
    send({ scope: "swiper.autoplay", scopeIds: ["swiper-autoplay-delay"], cats: ["swiper"] });
    expect(titles()[0]).toBe("커서 위치 · Swiper › autoplay 옵션");
    const heads = host.querySelectorAll(".sb-sec__head");
    expect(heads[0].getAttribute("aria-expanded")).toBe("true");
    expect(heads[1].getAttribute("aria-expanded")).toBe("false");
  });

  it("커서가 놓인 이름은 맨 위 '커서 위치'에 설명을 펼쳐서", () => {
    send({ focusId: "swiper-autoplay", cats: ["swiper"] });
    expect(titles()[0]).toBe("커서 위치");
    const openRow = () => host.querySelector(".sb-row.is-open [data-row]")?.getAttribute("data-row");
    expect(openRow()).toBe("swiper-autoplay");
    // 나머지 카테고리는 접힘
    expect(host.querySelectorAll(".sb-sec__head")[1].getAttribute("aria-expanded")).toBe("false");

    // 다른 이름으로 옮기면 그걸 펼쳐요
    send({ focusId: "swiper-loop", cats: ["swiper"] });
    expect(openRow()).toBe("swiper-loop");
  });

  it("검색 중이면 커서 위치 대신 검색 결과", () => {
    send({ focusId: "swiper-autoplay", cats: ["swiper"] });
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "loop");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(titles()).not.toContain("커서 위치");
  });

  it("이스터에그: 386 입력하면 레트로 모드 켜고 끄기 (검색어는 비움)", () => {
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    const type = (v: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, v);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    type("386");
    expect(document.documentElement.hasAttribute("data-retro")).toBe(true);
    expect(input.value).toBe("");
    expect(host.querySelector(".sb__status")?.textContent).toContain("레트로 모드 켬");
    expect(posted).toContainEqual({ type: "save", key: "keydocs:sbRetro", value: true });
    type("386");
    expect(document.documentElement.hasAttribute("data-retro")).toBe(false);
    expect(posted).toContainEqual({ type: "save", key: "keydocs:sbRetro", value: false });
  });

  it("이스터에그 힌트: 레트로 · 숨은 모드 · hidden 검색하면 386 (결과 없음 대신)", () => {
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    const type = (v: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, v);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    const hints = () => Array.from(host.querySelectorAll(".sb__hint")).map((e) => e.textContent);
    for (const q of ["레트로", "숨은 모드", "Hidden"]) {
      type(q);
      expect(hints()).toEqual(["386"]);
    }
    type("ㅁㄴㅇㄹㅁㄴㅇ");
    expect(hints()).not.toContain("386");
  });

  it("줄을 누르면 편집기에 넣기 (id로)", () => {
    send({ scope: "swiper", scopeIds: ["swiper-loop"], cats: ["swiper"] });
    click(host.querySelector('.sb-row__main[data-row="swiper-loop"]'));
    expect(posted).toContainEqual(expect.objectContaining({ type: "insert", id: "swiper-loop" }));
  });

  it("설치 버전보다 나중에 들어온 옵션은 배지", () => {
    send({ cats: ["swiper"], versions: { swiper: "3.0.0" } });
    expect(host.querySelector(".sb-sec__meta")?.textContent).toBe("v3.0.0 기준");
    expect(host.querySelectorAll(".sb-row.is-missing").length).toBeGreaterThan(0);
  });
});

describe("단축키 OS 고르기", () => {
  it("기본은 지금 OS, 고르면 그 OS 키로 바뀌고 저장", async () => {
    await mount();
    send({ os: "win", hasEditor: false });
    const keys = () => host.querySelector(".sb-row__keys")?.textContent ?? "";
    const pressed = () => host.querySelector('.sb-os__btn[aria-pressed="true"]')?.getAttribute("aria-label");
    expect(pressed()).toBe("Windows");
    expect(keys()).toContain("Ctrl");

    click(host.querySelector('.sb-os__btn[aria-label="Mac"]'));
    expect(pressed()).toBe("Mac");
    expect(keys()).toContain("⌘");
    expect(posted).toContainEqual({ type: "save", key: "keydocs:sbOs", value: "mac" });
  });

  it("저장된 OS가 확장이 알려 준 OS보다 우선", async () => {
    await mount({ "keydocs:sbOs": "mac" });
    send({ os: "win" });
    expect(host.querySelector('.sb-os__btn[aria-pressed="true"]')?.getAttribute("aria-label")).toBe("Mac");
  });
});

describe("IntelliJ 키맵 따라가기", () => {
  const km = () => host.querySelector('[role="group"][aria-label="IntelliJ 키맵"]');
  const pressed = () => km()?.querySelector('[aria-pressed="true"]')?.getAttribute("aria-label");

  it("기본은 IDE가 알려 준 키맵, 고르면 바뀌고 저장", async () => {
    await mount();
    send({ tool: "intellij", keymap: "default", hasEditor: false });
    expect(pressed()).toBe("기본 키맵");

    click(km()?.querySelector('[aria-label="VS Code 키맵"]'));
    expect(pressed()).toBe("VS Code 키맵");
    expect(posted).toContainEqual({ type: "save", key: "keydocs:sbKeymap", value: "vscode" });
  });

  it("데이터 없는 키맵(Eclipse 등)은 기본 키맵 + 안내, 고르면 안내 숨김", async () => {
    await mount();
    send({ tool: "intellij", keymap: "other", keymapName: "Eclipse", hasEditor: false });
    expect(pressed()).toBe("기본 키맵");
    expect(host.textContent).toContain("지금 키맵(Eclipse) 데이터 없음");

    click(km()?.querySelector('[aria-label="기본 키맵"]'));
    expect(host.textContent).not.toContain("데이터 없음");
  });

  it("저장된 키맵이 IDE 키맵보다 우선", async () => {
    await mount({ "keydocs:sbKeymap": "default" });
    send({ tool: "intellij", keymap: "vscode", hasEditor: false });
    expect(pressed()).toBe("기본 키맵");
  });

  it("VS Code · Cursor에는 키맵 전환 없음", async () => {
    await mount();
    send({ hasEditor: false });
    expect(km()).toBeNull();
  });
});

describe("즐겨찾기 저장", () => {
  it("저장값(meta)에서 읽고, 누르면 확장에 저장 요청", async () => {
    await mount({ "keydocs:favs": ["swiper-loop"] });
    send({ cats: [] });
    expect(titles()).toContain("즐겨찾기");
    // 그려질 때는 저장하지 않아요 (옛 값으로 덮어쓰기 방지)
    expect(posted.some((m) => m.type === "save")).toBe(false);

    click(host.querySelector(".sb-fav.is-on"));
    expect(posted).toContainEqual({ type: "save", key: "keydocs:favs", value: [] });
  });
});

describe("사이드바 영어 화면", () => {
  it("커서 위치 옵션과 펼친 설명이 영어", async () => {
    await mount();
    (await import("../lib/i18n")).setLang("en");
    act(() => root.unmount());
    const { default: SidebarApp } = await import("./SidebarApp");
    root = createRoot(host);
    act(() => root.render(<SidebarApp />));
    send({ focusId: "swiper-loop", cats: ["swiper"] });
    expect(host.textContent).toContain("Infinite loop");
    expect(host.textContent).toContain("Since v9, slides are rearranged");
    expect(host.textContent).not.toContain("무한 루프");
  });
});

describe("커서 위치 항목", () => {
  it("펼쳐 둔 항목은 아래 옵션 목록에 또 나오지 않음", async () => {
    await mount();
    send({ focusId: "swiper-loop", scope: "swiper", scopeIds: ["swiper-loop", "swiper-speed"], cats: ["swiper"] });
    const names = [...host.querySelectorAll(".sb-row__name")].map((e) => e.textContent);
    expect(names.filter((n) => n === "loop")).toHaveLength(1);
    expect(names).toContain("speed");
  });
});

describe("Mac | Win 버튼", () => {
  const osButtons = () => host.querySelectorAll('.sb-os__btn[aria-label="Mac"]').length;
  const editorHead = () => [...host.querySelectorAll(".sb-sec__head")].find((e) => e.textContent?.includes("에디터 단축키"));

  it("옵션만 보일 때는 없고, 단축키를 펼치면 나오고, 접으면 사라짐", async () => {
    await mount();
    send({ scope: "swiper", scopeIds: ["swiper-loop"], cats: ["swiper"] });
    expect(osButtons()).toBe(0);
    click(editorHead());
    expect(osButtons()).toBe(1);
    click(editorHead());
    expect(osButtons()).toBe(0);
  });
});

describe("파일 버전에 없는 옵션", () => {
  it("커서 위치 목록에서 맨 아래로 가고 배지가 붙음. 메이저만 아는 버전은 6.x로 표시", async () => {
    await mount();
    send({ scope: "swiper", scopeIds: ["swiper-rewind", "swiper-speed"], cats: ["swiper"], versions: { swiper: "6.4.0" } });
    const rows = () => [...host.querySelectorAll(".sb-row")].map((r) => [r.querySelector(".sb-row__name")?.textContent, r.classList.contains("is-missing")]);
    expect(rows()).toEqual([
      ["speed", false],
      ["rewind", true],
    ]);
    expect(host.querySelector(".sb-badge")?.textContent).toMatch(/^v[\d.]+\+/);
    send({ scope: "swiper", scopeIds: ["swiper-rewind", "swiper-speed"], cats: ["swiper"], versions: { swiper: "14.999.999" } });
    expect(rows().map(([n]) => n)).toEqual(["rewind", "speed"]);
    expect(host.querySelector(".sb-sec__meta")?.textContent).toBe("v14.x 기준");
  });
});
