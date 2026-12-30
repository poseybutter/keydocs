import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import type { SnippetItem } from "../../src/types/item";
import { plainCode } from "../../src/lib/snippet";
import { checkText } from "./check";
import { a11yFindings } from "./a11y";

const a11y = (code: string) => a11yFindings(code);

describe("a11y-motion-stop: Swiper 자동재생 + 정지 버튼 없음", () => {
  it("AI 코드 그대로 (t02 세 모델)", () => {
    const sonnet = `new Swiper(".main-visual .swiper", {\n  loop: true,\n  autoplay: { delay: 3000, disableOnInteraction: false },\n  pagination: { el: ".swiper-pagination", clickable: true },\n});`;
    const [f] = a11y(sonnet);
    expect(f).toMatchObject({ code: "a11y-motion-stop", severity: "info" });
    expect(sonnet.slice(f.start, f.end)).toBe("autoplay");
    expect(f.message).toContain("disableOnInteraction: false라");
    const opus = `const swiper = new Swiper(".swiper", { autoplay: { delay: 5000, pauseOnMouseEnter: true }, a11y: { enabled: true } });`;
    expect(a11y(opus)).toHaveLength(1);
    expect(a11y(opus)[0].message).not.toContain("disableOnInteraction");
    expect(a11y(`new Swiper(".s", { autoplay: true });`)).toHaveLength(1);
  });

  it("정지 버튼이 있으면 안 걸림 (팀 코드 패턴)", () => {
    const ok = `const sw = new Swiper(".s", { autoplay: { delay: 3000 } });\n$(".btn-stop").on("click", function () { sw.autoplay.stop(); });\n$(".btn-play").on("click", () => sw.autoplay.start());`;
    expect(a11y(ok)).toEqual([]);
    expect(a11y(`const s = new Swiper(".s", { autoplay: {} }); btn.onclick = () => s.autoplay.pause();`)).toEqual([]);
  });

  it("팀 공통 함수 구조: click → swiperStop() → autoplay.stop() (거리가 멀어도)", () => {
    const layout = [
      'new Swiper(".a", { autoplay: { delay: 3000 } });',
      "function swiperOption(target, swiper) {",
      "  $(target).find('.play, .stop').on('click', function () { $(this).hasClass('play') ? swiperPlay() : swiperStop(); });",
      ...Array.from({ length: 12 }, (_, i) => `  // 주석 ${i} ${"-".repeat(40)}`),
      "  function swiperStop() { swiper.autoplay.stop(); }",
      "}",
    ].join("\n");
    expect(a11y(layout)).toEqual([]);
  });

  it("on.init에서 다른 파일 공통 함수에 넘기면 판단 안 함", () => {
    const main = `new Swiper(".vb-swiper", { autoplay: { delay: 5000 }, on: { init: function () { swiperOption('.vb-swiper', this, false); } } });`;
    expect(a11y(main)).toEqual([]);
    expect(a11y(`new Swiper(".a", { autoplay: true, on: { init() { swiperOption(".a", this); } } });`)).toEqual([]);
  });

  it("진행률 타이머 setInterval은 롤링 아님", () => {
    expect(a11y("manager.progressTimer = setInterval(manager.startProgressTimer, 500); // next file")).toEqual([]);
    // scroll 안의 roll
    expect(a11y("grid.scrollRowToTop(0);\ntimer = setInterval(tick, 500);")).toEqual([]);
  });

  it("자동재생 끔 · 문자열 · 주석 안 · Swiper 아닌 객체는 안 걸림", () => {
    expect(a11y(`new Swiper(".s", { autoplay: false });`)).toEqual([]);
    expect(a11y(`const video = { autoplay: true }; // swiper 아님`)).toEqual([]);
    // 주석 속 stop() 호출은 근거 아님
    expect(a11y(`new Swiper(".s", { autoplay: true }); // sw.autoplay.stop()`)).toHaveLength(1);
  });

  it("HTML · JSP <script> 안 + keydocs.json으로 끄기", () => {
    const html = `<div class="swiper"></div>\n<script>\nnew Swiper(".swiper", {\n  autoplay: { delay: 5000 },\n});\n</script>`;
    expect(checkText("a.html", html).map((r) => `${r.code}:${r.line}`)).toEqual(["a11y-motion-stop:4"]);
    expect(checkText("a.html", html, {}, { config: { baseline: {}, rules: { "a11y-motion-stop": "off" } } })).toEqual([]);
  });

  it("keydocs 스니펫 오탐 0 (자동재생 스니펫은 정지 버튼 안내가 따로 있으면 그쪽)", () => {
    const hits = allItems
      .filter((i): i is SnippetItem => i.kind === "snippet" && (i.lang === "js" || i.lang === "ts"))
      .filter((s) => a11y(plainCode(s.code)).length)
      .map((s) => s.id);
    // 옵션 조각(autoplay: {...},)은 new Swiper 밖이라 안 걸림. 뼈대 코드에 autoplay가 있으면 여기 나옴
    expect(hits).toEqual([]);
  });
});

describe("a11y-motion-stop: 그 밖의 자동으로 움직이는 것 (AI 샘플 t02 · t03 · t09 모양)", () => {
  it("GSAP repeat: -1 + 마우스 올림 · reduced-motion만 → 걸림", () => {
    const opus = [
      'const tween = gsap.to(track, { x: -500, duration: 30, ease: "none", repeat: -1 });',
      'track.addEventListener("mouseenter", () => tween.pause());',
      'track.addEventListener("mouseleave", () => tween.play());',
      'if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { tween.pause(); }',
    ].join("\n");
    const [f] = a11y(opus);
    expect(opus.slice(f.start, f.end)).toBe("repeat");
    expect(f.message).toContain("끝없이 반복");
    expect(a11y('gsap.to(".a", { x: 10, repeat: 2 });')).toEqual([]);
    // 버튼 click에서 멈추면 통과
    expect(a11y(opus + '\nstopBtn.addEventListener("click", () => tween.pause());')).toEqual([]);
  });

  it("롤링 setInterval: 정지 버튼 있으면 통과, 없으면 걸림", () => {
    const sonnet = "function rolling() { $list.animate({ top: -30 }); }\nsetInterval(rolling, 3000);";
    expect(a11y(sonnet).map((f) => f.message.split("에 ")[0])).toEqual(["자동으로 넘어가는 롤링(setInterval)"]);
    const opus = '<button type="button" class="btn-stop">정지</button>\n<script>var timer = setInterval(rolling, 3000);</script>';
    expect(a11y(opus)).toEqual([]);
    // 롤링이 아닌 setInterval(시계 등)은 안 봄
    expect(a11y("setInterval(updateClock, 1000);")).toEqual([]);
    // controller 속의 roll · 각도 rotation은 롤링이 아님
    expect(a11y("const controller = new AbortController();\nconst timer = setInterval(publish, 1000);")).toEqual([]);
    expect(a11y('el.style.transition = "rotate 3s";\nhold = setInterval(() => { const rotation = 90 * t; }, 16);')).toEqual([]);
    expect(a11y("setInterval(autoRoll, 3000);")).toHaveLength(1);
  });

  it("<video autoplay>: controls · 일시정지 버튼 있으면 통과", () => {
    expect(a11y('<video autoplay muted loop playsinline poster="a.jpg"><source src="a.mp4"></video>')).toHaveLength(1);
    expect(a11y('<video autoplay muted controls src="a.mp4"></video>')).toEqual([]);
    expect(a11y('<video autoplay muted loop></video><button type="button" aria-label="영상 일시정지">❚❚</button>')).toEqual([]);
  });

  it("JSX aria-label={playing ? ...} 토글 버튼", () => {
    expect(a11y('<video autoPlay muted loop /><button onClick={toggle} aria-label={playing ? "일시정지" : "재생"} />')).toEqual([]);
  });
});

describe("swiper-container-class: v7부터 바깥 클래스 swiper", () => {
  it("HTML · JSP 마크업 class 속성", () => {
    const html = '<div class="swiper-container main-visual">\n  <div class="swiper-wrapper"></div>\n</div>\n<script src="https://cdn.jsdelivr.net/npm/swiper@14/swiper-bundle.min.js"></script>';
    const r = checkText("a.html", html);
    expect(r.map((x) => `${x.code}:${x.line}`)).toEqual(["swiper-container-class:1"]);
    expect(r[0].fix).toBe('class="swiper main-visual"');
  });

  it("안 걸리는 것: 둘 다 있음 · <swiper-container> 태그 · 수식 클래스 · v6 프로젝트 · 주석 · CSS 선택자", () => {
    expect(checkText("a.html", '<div class="swiper swiper-container"></div><!-- swiper -->')).toEqual([]);
    expect(checkText("a.html", '<swiper-container slides-per-view="3"></swiper-container>')).toEqual([]);
    expect(checkText("a.html", '<div class="swiper swiper-container-horizontal"></div>')).toEqual([]);
    expect(checkText("a.html", '<div class="swiper-container"></div>', { installed: { swiper: "6.8.4" } })).toEqual([]);
    expect(checkText("a.html", '<!-- <div class="swiper-container"> swiper -->')).toEqual([]);
    expect(checkText("a.js", 'new Swiper(".swiper-container", {});')).toEqual([]);
  });

  it("JSX className · innerHTML 문자열", () => {
    expect(checkText("a.jsx", 'import Swiper from "swiper";\nconst A = () => <div className="swiper-container" />;').map((x) => x.code)).toEqual(["swiper-container-class"]);
    expect(checkText("a.js", 'new Swiper(".s"); el.innerHTML = `<div class="swiper-container">`;').map((x) => x.code)).toEqual(["swiper-container-class"]);
  });
});

describe("a11y-motion-stop: jQuery 슬라이더 (Slick · bxSlider)", () => {
  it("Slick autoplay: true + 정지 버튼 없음 → 걸림, pauseOnHover · pauseOnFocus만으로는 부족", () => {
    const code = '$(".visual").slick({ autoplay: true, autoplaySpeed: 3000, pauseOnHover: true, pauseOnFocus: true, dots: true });';
    const [f] = a11y(code);
    expect(code.slice(f.start, f.end)).toBe("autoplay");
    expect(f.message).toContain("Slick");
    expect(a11y('$(".visual").slick({ autoplay: false });')).toEqual([]);
    expect(a11y('$(".visual").slick({ dots: true });')).toEqual([]);
  });

  it("Slick 정지 버튼: click에서 slickPause · 정지 버튼 글자", () => {
    const base = '$(".visual").slick({ autoplay: true });\n';
    expect(a11y(base + '$(".btn-pause").on("click", function () { $(".visual").slick("slickPause"); });')).toEqual([]);
    expect(a11y(base + "$('.btn-ctrl').on('click', function () { $('.visual').slick($(this).hasClass('on') ? 'slickPlay' : 'slickPause'); });")).toEqual([]);
    expect(a11y('<button type="button" class="pause">일시정지</button><script>' + base + "</script>")).toEqual([]);
  });

  it("bxSlider auto: true → 걸림, autoControls: true · autoStart: false · stopAuto 버튼이면 통과", () => {
    const [f] = a11y('var slider = $(".banner").bxSlider({ auto: true, pause: 4000 });');
    expect(f.message).toContain("bxSlider");
    expect(a11y('$(".banner").bxSlider({ auto: true, autoControls: true });')).toEqual([]);
    expect(a11y('$(".banner").bxSlider({ auto: true, autoStart: false });')).toEqual([]);
    expect(a11y('var s = $(".banner").bxSlider({ auto: true }); $(".stop").on("click", function () { s.stopAuto(); });')).toEqual([]);
  });
});

describe("a11y-motion-stop: 실제 프로젝트에서 나온 오탐", () => {
  it("GNB 메뉴 닫기 타이머(slideDown 옆 setInterval)는 롤링 아님", () => {
    expect(a11y("$('.menu-bg').slideDown(300);\ninterval = setInterval(\"closeMenu()\", 500);")).toEqual([]);
    // slide 자체는 그대로 잡음
    expect(a11y("function nextSlide() {}\nsetInterval(nextSlide, 3000);")).toHaveLength(1);
  });

  it("주석 처리한 <video autoplay>는 안 봄", () => {
    expect(a11y('<video src="a.mp4" loop muted></video>\n<!-- <video src="a.mp4" autoplay loop muted></video> -->')).toEqual([]);
  });

  it("slickPause가 click이 아닌 슬라이드 이벤트 안이면 정지 수단 아님", () => {
    const code = "$v.slick({ autoplay: true, pauseOnHover: false });\n$v.on('beforeChange', function () { $v.slick('slickPause', true); setTimeout(function () { $v.slick('slickPlay', true); }, 800); });";
    expect(a11y(code)).toHaveLength(1);
  });
});

describe("a11y-motion-stop: 이미지 버튼 · onclick · 단어 경계", () => {
  it("<a><img alt=\"정지\"></a> · onclick=\"x.pause()\" 이미지 버튼", () => {
    const video = '<video src="a.mp4" autoplay muted loop></video>';
    expect(a11y(video + '<a href="#v" onclick="rollVisual.pause(); return false;"><img src="stop.png" alt="정지" /></a>')).toEqual([]);
    expect(a11y(video + '<a href="#v" onclick="rollVisual.pause(); return false;"><img src="stop.png" alt="" /></a>')).toEqual([]);
  });

  it("범위 끝에서 잘린 slideDown도 슬라이드로 안 봄", () => {
    const pad = "x".repeat(205);
    expect(a11y(`interval = setInterval(close, 500);${pad.slice(0, 165)}\n$('.menu-bg').slideDown(300);`)).toEqual([]);
  });

  it("Display · replay 같은 다른 단어의 play는 정지 버튼 아님", () => {
    expect(a11y('<video src="a.mp4" autoplay muted loop></video><a href="/display">Display settings</a>')).toHaveLength(1);
  });
});
