import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { setLang } from "./lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia;
window.scrollTo = () => {};

let host: HTMLDivElement;
let root: Root;

const mount = () => act(() => root.render(<App />));

beforeEach(() => {
  setLang("ko");
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mount();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const q = (sel: string) => host.querySelector(sel);
const all = (sel: string) => Array.from(host.querySelectorAll(sel));
const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());
const type = (text: string) => {
  const input = q(".search__input") as HTMLInputElement;
  act(() => {
    // React가 변경을 감지하도록 setter 사용
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("App 흐름", () => {
  it("헤더에서 도움말 페이지로", () => {
    expect(document.querySelector("a.header__link")?.getAttribute("href")).toBe("ko/help/");
  });

  it("언어 버튼으로 바꾸면 화면, 항목 설명, 도움말 주소가 함께 바뀌고 저장", () => {
    const button = () => q("button.header__link");
    type("spaceBetween");
    expect(q(".opt")?.textContent).toContain("슬라이드 사이 간격");
    click(button());
    expect(q(".opt")?.textContent).toContain("Space between slides");
    expect(button()?.textContent).toBe("한국어");
    expect(document.documentElement.lang).toBe("en");
    expect(q("a.header__link")?.getAttribute("href")).toBe("help/");
    expect(localStorage.getItem("keydocs:lang")).toBe('"en"');
    click(button());
    expect(q(".opt")?.textContent).toContain("슬라이드 사이 간격");
  });

  it("첫 화면은 전부 늘어놓지 않고 카테고리 카드를 보여줘요", () => {
    expect(all(".card").length).toBeGreaterThan(5);
    expect(all(".row, .opt").length).toBe(0);
  });

  it("카드를 누르면 그 카테고리로 가고, 소제목 목차가 생겨요", () => {
    click(all(".card").find((c) => c.textContent?.includes("Swiper")));
    expect(q(".hero__title")?.textContent).toBe("Swiper");
    expect(all(".jump__btn").length).toBeGreaterThan(1);
    expect(window.location.hash).toBe("#swiper");
  });

  it("태블릿 이하 메뉴: 현재 위치 버튼을 누르면 시트가 열리고, 고르면 이동하고 닫혀요", () => {
    click(all(".card").find((c) => c.textContent?.includes("Swiper")));
    const btn = q(".cat-menu")!;
    expect(btn.textContent).toContain("옵션, 문법");
    expect(btn.textContent).toContain("Swiper");
    click(btn);
    const sheet = q(".sheet") as HTMLDialogElement;
    expect(sheet.hasAttribute("open")).toBe(true);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(all(".sheet__group-title").map((e) => e.textContent)).toEqual(["단축키", "옵션, 문법", "스니펫"]);
    expect(all('.sheet__item[aria-pressed="true"]').map((e) => e.textContent)).toEqual(["Swiper"]);
    click(all(".sheet__item").find((e) => e.textContent === "Excel"));
    expect(q(".hero__title")?.textContent).toBe("Excel");
    expect(sheet.hasAttribute("open")).toBe(false);
  });

  it("검색은 전체에서 하고, 카테고리별 개수로 거를 수 있어요", () => {
    type("가운데");
    const pills = all(".hit-filter__btn");
    expect(pills.length).toBeGreaterThan(1);
    expect(pills[0].textContent).toContain("전체");
    expect(q(".hl")?.textContent).toBe("가운데");
  });

  it("옵션 줄: 메모와 공식 문서가 바로 보이고, 이름 복사 · 즐겨찾기 가능", () => {
    type("centerInsufficientSlides");
    const row = q(".opt") as HTMLElement;
    expect(row.querySelector(".opt__note")?.textContent).toContain("함께 사용 불가");
    expect(row.querySelector(".opt__default")?.textContent).toBe("기본값false");
    expect(row.querySelector(".opt__docs")?.getAttribute("target")).toBe("_blank");
    expect(row.querySelector(".opt__copy")?.getAttribute("aria-label")).toBe("centerInsufficientSlides 이름 복사");
    const star = row.querySelector(".fav") as HTMLButtonElement;
    expect(star.getAttribute("aria-pressed")).toBe("false");
    click(star);
    expect(star.getAttribute("aria-pressed")).toBe("true");
    expect(star.dataset.tip).toBe("즐겨찾기 해제");
  });

  it("고를 수 있는 값이 정해진 옵션은 값 목록 표시", () => {
    type("pagination.type");
    expect(q(".opt__values")?.textContent).toContain('"fraction"');
    type("spaceBetween");
    expect(q(".opt__values")).toBeNull();
  });

  it("버전을 고르면 그 버전에 있는 옵션만 표시, 검색하면 없는 옵션도 추가된 버전과 함께 표시", () => {
    click(all(".card").find((c) => c.textContent?.includes("Swiper")));
    const select = q("#version-select") as HTMLSelectElement;
    expect(select.selectedOptions[0].textContent).toBe("v14 (최신)");
    expect(q(".vdiff")).toBeNull();
    expect(q(".ver__safe")?.textContent).toBe("등록된 보안 취약점 없음");
    const row = (name: string) => all(".opt").find((r) => r.querySelector(".opt__name")?.textContent === name);
    expect(row("rewind")).toBeDefined();

    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "6");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(row("rewind")).toBeUndefined();
    expect(row("slidesPerView")?.querySelector(".opt__since")).toBeNull();
    expect(row("autoplay.pauseOnMouseEnter")?.querySelector(".opt__since")).not.toBeNull();
    expect((q(".vdiff") as HTMLDetailsElement).open).toBe(false);
    expect(all(".vdiff__title").map((e) => e.textContent)).toEqual(["보안 취약점 2건", "v14 마이그레이션 가이드"]);
    expect(q(".vdiff .vdiff__item")?.getAttribute("href")).toContain("https://github.com/advisories/GHSA-");
    expect(row(".swiper-container")).toBeDefined();
    expect(row("slidesPerColumn · slidesPerColumnFill")).toBeDefined();
    expect(row("watchOverflow")?.querySelector(".opt__default code")?.textContent).toBe("false");
    expect(new Set(all(".snip .badge--lib").map((e) => e.textContent))).toEqual(new Set(["Swiper v6"]));
    expect(all(".snip").map((e) => e.textContent).join()).toContain("SwiperCore.use([Navigation, Pagination])");
    const joined = all(".vdiff:last-of-type .vdiff__item").map((a) => a.textContent).join(" | ");
    expect(joined).toContain("slidesPerColumn");
    expect(joined).toContain('class="swiper-container"');
    expect(joined).toContain("loopedSlides");
    expect(all(".vdiff__item").every((a) => a.getAttribute("target") === "_blank")).toBe(true);
    expect(JSON.parse(localStorage.getItem("keydocs:libVersion")!)).toEqual({ swiper: "6" });

    type("rewind");
    expect(row("rewind")?.classList).toContain("is-missing");
    expect(row("rewind")?.querySelector(".opt__since")?.textContent).toBe("v7.4.0 이상");
    click(all(".hit-filter__btn")[0]);
    expect(all(".group__ver").map((e) => e.textContent)).toEqual(["v6"]);
  });

  it("펼칠 설명이 없는 단축키는 누를 수 없는 줄이에요", () => {
    type("굵게");
    const plain = all(".row--key").find((r) => !r.querySelector(".row__toggle"));
    expect(plain).toBeDefined();
    expect(plain!.querySelector(".row__chev")).toBeNull();
    expect(plain!.querySelector(".row__fav")).not.toBeNull();
  });

  it("지금 카테고리에 없으면 전체로 넘어가는 버튼을 보여줘요", () => {
    click(all(".card").find((c) => c.textContent?.includes("Swiper")));
    type("@use");
    expect(q(".empty__title")?.textContent).toContain("Swiper 검색 결과 없음");
    click(q(".chip--primary"));
    expect(all(".opt").length).toBeGreaterThan(0);
  });

  it("단축키는 Mac · Windows 키를 한 줄에 가로로 같이 보여줘요", () => {
    type("명령 팔레트");
    const row = all(".row--key")[0];
    const oses = Array.from(row.querySelectorAll(".keycol__os")).map((e) => e.textContent);
    expect(oses).toEqual(["Mac", "Windows"]);
    expect(row.querySelectorAll(".keycol .kbd-group").length).toBe(2);
    expect(Array.from(q(".list__head")!.children).map((e) => e.textContent)).toEqual(["기능", "Mac", "Windows", ""]);
    expect(Array.from(row.querySelectorAll(".keycol__os")).map((e) => e.textContent)).toEqual(["Mac", "Windows"]);
    expect(q(".header .seg")).toBeNull();
  });

  it("한쪽 OS 키를 모르면 그 칸은 비워 둬요", () => {
    click(all(".card").find((c) => c.textContent?.includes("한글")));
    const row = all(".row--key").find((r) => r.textContent?.includes("개체 속성"))!;
    expect(row.querySelectorAll(".keycol .kbd-group").length).toBe(1);
    expect(row.querySelector(".keycol__none")?.textContent).toContain("키 없음");
  });

  it("IntelliJ를 고르면 키맵 탭이 생기고, 기본 키맵으로 바꾸면 키가 바뀌어요", () => {
    click(all(".card").find((c) => c.textContent?.includes("에디터")));
    const segBtn = (label: string) => all(".seg__btn").find((b) => b.textContent === label);
    expect(segBtn("기본 키맵")).toBeUndefined();
    click(segBtn("IntelliJ"));
    click(segBtn("기본 키맵"));
    expect(segBtn("기본 키맵")?.getAttribute("aria-pressed")).toBe("true");
    const dup = all(".row--key").find((r) => r.textContent?.includes("줄 복제"))!;
    expect(dup.querySelector(".keycol .blind")?.textContent).toBe("Command + D");
  });

  it("목차를 누르면 누른 그 섹션이 칠해져요 (한 칸 밀리지 않게)", () => {
    click(all(".card").find((c) => c.textContent?.includes("Swiper")));
    const btns = all(".jump__btn");
    click(btns[2]);
    expect(btns[2].getAttribute("aria-current")).toBe("location");
    expect(btns.filter((b) => b.getAttribute("aria-current")).length).toBe(1);
  });
});

describe("다국어 화면 문구", () => {
  it("브라우저 언어가 한국어가 아니면 화면 문구가 영어", () => {
    act(() => root.unmount());
    setLang("en");
    root = createRoot(host);
    mount();
    expect(q(".hero__title")?.textContent).toBe("Find shortcuts and code");
    expect(all(".card__label").map((e) => e.textContent)).toContain("Editor");
    click(all(".home .chip").find((c) => c.textContent === "autoplay"));
    expect(all(".opt").length).toBeGreaterThan(0);
  });
});
