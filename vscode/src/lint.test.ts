import { describe, expect, it } from "vitest";
import { allItems } from "../../src/data";
import { legacyRules } from "../../src/data/legacy";
import { plainCode } from "../../src/lib/snippet";
import type { SnippetItem } from "../../src/types/item";
import { closest, lint, scriptOnly, type LintEnv } from "./lint";
import { mask, scanObjects } from "./context";
import { OPTION_SCOPES } from "./options";
import { typeKeys } from "./types";

const js: LintEnv = { lang: "js" };
const hits = (text: string, env: LintEnv = js) => lint(text, env).map((f) => `${f.code}:${text.slice(f.start, f.end)}`);
const fixOf = (text: string, env: LintEnv = js) => lint(text, env).map((f) => f.fix?.text);

describe("mask · scanObjects", () => {
  it("주석 · 문자열 내용은 공백, 위치는 그대로", () => {
    const src = 'a("x{") // }\n/* { */ b';
    const m = mask(src);
    expect(m.length).toBe(src.length);
    expect(m).toBe('a("  ")     \n        b');
    expect(mask(src, true)).toBe('a("x{")     \n        b');
  });
  it("옵션 객체 키 위치 (중첩 · breakpoints 포함)", () => {
    const src = 'new Swiper(".s", {\n  loop: true,\n  autoplay: { delay: 3000 },\n  breakpoints: { 768: { slidesPerView: 2 } },\n  a: b ? c : d,\n});';
    const objs = scanObjects(mask(src), (s) => OPTION_SCOPES.has(s));
    expect(objs.map((o) => `${o.scope}=${o.keys.map((k) => k.name).join(",")}`)).toEqual([
      "swiper=loop,autoplay,breakpoints,a",
      "swiper.autoplay=delay",
      "swiper=slidesPerView",
    ]);
  });
});

describe("옛 문법", () => {
  it("GSAP 3에서 삭제: 전역 제어 · 기본값 · ticker", () => {
    expect(hits("TweenMax.pauseAll();")).toEqual(["gsap-global-controls:TweenMax.pauseAll"]);
    expect(fixOf("TweenMax.pauseAll();")).toEqual(["gsap.globalTimeline.pause"]);
    expect(fixOf("TweenMax.globalTimeScale(0.5);")).toEqual(["gsap.globalTimeline.timeScale"]);
    expect(fixOf("TweenMax.pauseAll(true, false);")).toEqual([undefined]);
    expect(fixOf("TweenMax.killAll();")).toEqual([undefined]);
    expect(hits('TweenLite.ticker.addEventListener("tick", draw);')).toEqual(["gsap-ticker-events:TweenLite.ticker.addEventListener"]);
    expect(hits("TweenLite.defaultEase = x; CSSPlugin.defaultForce3D = false; TweenLite.selector = $;")).toEqual([
      "gsap-static-defaults:TweenLite.defaultEase",
      "gsap-static-config:CSSPlugin.defaultForce3D",
      "gsap-selector:TweenLite.selector",
    ]);
    expect(hits('gsap.to(a, { x: 1 }); ticker.addEventListener("click", f); gsap.ticker.add(f); gsap.globalTimeline.pause(); player.pauseAll();')).toEqual([]);
  });

  it("GSAP 3에서 삭제: 트윈 옵션", () => {
    expect(hits("gsap.registerPlugin(); tl.staggerFromTo(el, 1, { cycle: { x: [1] } }, { cycle: { y: [1] } }, 0.1);")).toEqual([
      "gsap-stagger-methods:staggerFromTo",
      "gsap-cycle:cycle",
      "gsap-cycle:cycle",
    ]);
    expect(hits("gsap.to(el, { colorProps: {}, skewType: 'simple', onOverwrite: f })")).toEqual(["gsap-color-props:colorProps", "gsap-skew-type:skewType", "gsap-on-overwrite:onOverwrite"]);
    expect(hits('gsap.to(el, { overwrite: "preexisting", onCompleteParams: [a, "{self}"] })')).toEqual(["gsap-overwrite-mode:preexisting", "gsap-self-param:{self}"]);
    expect(hits('gsap.to(el, { overwrite: "auto", onCompleteParams: ["self"] }); gsap.to(el, { overwrite: true })')).toEqual([]);
  });

  it("GSAP 3.13 SplitText · 3.15 yoyoEase: 그 버전부터만", () => {
    const at = (code: string, gsap: string) => lint(code, { lang: "js", installed: { gsap } }).map((f) => `${f.severity} ${f.code}`);
    const split = 'gsap.registerPlugin(SplitText); new SplitText(".a", { type: "lines", lineThreshold: 0.3, position: "absolute", specialChars: () => [] });';
    expect(at(split, "3.12.7")).toEqual([]);
    expect(at(split, "3.13.0").sort()).toEqual(["warning gsap-splittext-line-threshold", "warning gsap-splittext-position", "warning gsap-splittext-special-chars"]);
    expect(at('gsap.registerPlugin(SplitText); SplitText.create(el, { type: "words", specialChars: ["ab"] }); gsap.set(el, { position: "absolute" });', "3.13.0")).toEqual([]);
    expect(at('gsap.to(el, { yoyo: true, yoyoEase: "power2.in" });', "3.14.2")).toEqual([]);
    expect(at('gsap.to(el, { yoyo: true, yoyoEase: "power2.in" });', "3.15.0")).toEqual(["info gsap-yoyo-ease"]);
  });

  it("GSAP 2 문법", () => {
    expect(hits("TweenMax.to(el, 1, { x: 100 });")).toEqual(["gsap-tweenmax-call:TweenMax"]);
    expect(fixOf("TweenLite.from(el, { x: 1 })")).toEqual(["gsap"]);
    expect(hits("const tl = new TimelineMax({ repeat: 1 });")).toEqual(["gsap-timeline-new:new TimelineMax("]);
    expect(hits('import { TweenMax } from "gsap";')).toEqual(["gsap-old-class:TweenMax"]);
    expect(fixOf("gsap.to(el, { ease: Power3.easeInOut })")).toEqual(['"power3.inOut"']);
    expect(fixOf('gsap.to(el, { ease: "Power2.easeOut" })')).toEqual(["power2.out"]);
    expect(fixOf("gsap.to(el, { ease: Linear.easeNone })")).toEqual(['"none"']);
    expect(hits("gsap.to(el, { ease: Elastic.easeOut.config(1, 0.3) })")).toEqual([]);
    expect(hits("gsap.to(el, { cycle: { x: [1, 2] }, className: '+=on' })")).toEqual(["gsap-cycle:cycle", "gsap-classname:className"]);
    expect(hits('gsap.to(".box", { x: 100, ease: "power2.out", stagger: 0.1 })')).toEqual([]);
  });

  it("Swiper", () => {
    expect(hits('new Swiper(".s", { lazy: true, watchSlidesVisibility: true })')).toEqual([
      "swiper-lazy:lazy",
      "swiper-watch-visibility:watchSlidesVisibility",
    ]);
    expect(fixOf('import { Navigation, Pagination } from "swiper";')).toEqual(['"swiper/modules"']);
    expect(hits("import Swiper, { Navigation } from 'swiper';")).toEqual(["swiper-modules-import:'swiper'"]);
    expect(fixOf("import Swiper, { Navigation } from 'swiper';")).toEqual([undefined]);
    expect(hits('import { Swiper } from "swiper";')).toEqual([]);
    expect(fixOf('import "swiper/scss/navigation";')).toEqual(["swiper/css"]);
  });

  it("Lenis", () => {
    expect(fixOf('import Lenis from "@studio-freight/lenis";')).toEqual(["lenis"]);
    expect(fixOf("new Lenis({ wheelEventsTarget: el })")).toEqual(["eventsTarget"]);
  });

  it("jQuery: 고칠 것만, 네이티브 코드는 안 건드려요", () => {
    const src = `$(".a").bind("click", fn);
$(".a").click(function () {});
$(".a").on("click", () => {});
const f = handler.bind(this);
input.focus(options);
$(".a").size();
$.isArray(x);
$("li:first, li:first-child");`;
    expect(hits(src)).toEqual([
      "jquery-bind:bind",
      "jquery-event-shorthand:click(",
      "jquery-size:size()",
      "jquery-is-array:$.isArray",
      "jquery-position-selector::first",
    ]);
    expect(fixOf(src).slice(0, 4)).toEqual(["on", 'on("click", ', "length", "Array.isArray"]);
    expect(hits('el.click(handler);\nconst n = list.size();')).toEqual([]);
  });

  it("React 19", () => {
    const src = `import React from "react";
import ReactDOM from "react-dom";
ReactDOM.render(<App />, root);
Button.defaultProps = { size: 16 };
class Old extends React.Component {}
Old.defaultProps = { a: 1 };`;
    expect(hits(src, { lang: "jsx" })).toEqual(["react-dom-render:render", "react-default-props:defaultProps"]);
    expect(hits('import React from "react";\n<input ref="name" />', { lang: "jsx" })).toEqual(['react-string-ref:"name"']);
    expect(hits('import React from "react";\nconst a = { ref: "x" }', js)).toEqual([]);
  });

  it("Sass", () => {
    const scss: LintEnv = { lang: "scss" };
    expect(hits('@import "tokens";\n@import url("x.css");\n@import "a.css";\n.a { color: darken($c, 10%); width: map-get($m, a); }', scss)).toEqual([
      "sass-import:@import",
      "sass-color-functions:darken",
      "sass-map-get:map-get",
    ]);
    expect(hits('const s = "@import \\"x\\""', js)).toEqual([]);
  });

  it("설치된 버전이 낮으면 그 버전 기준 (아직 안 바뀐 문법은 안 띄움)", () => {
    expect(hits('new Swiper(".s", { lazy: true })', { lang: "js", installed: { swiper: "8.4.7" } })).toEqual([]);
    expect(hits("$.trim(s);", { lang: "js", installed: { jquery: "3.4.1" } })).toEqual([]);
    expect(hits("$.trim(s);", { lang: "js", installed: { jquery: "3.7.1" } })).toEqual(["jquery-trim:$.trim"]);
  });

  it("규칙 데이터: id 유일 · https 문서 · 이름 붙은 hit 그룹은 하나", () => {
    const ids = legacyRules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(legacyRules.filter((r) => !r.docsUrl.startsWith("https://")).map((r) => r.id)).toEqual([]);
    expect(legacyRules.filter((r) => "code" in r.find && /g/.test(r.find.code.flags)).map((r) => r.id)).toEqual([]);
    expect(legacyRules.filter((r) => "scope" in r.find && !OPTION_SCOPES.has(r.find.scope)).map((r) => r.id)).toEqual([]);
  });
});

describe("버전 · 타입 · 오타", () => {
  it("설치된 버전보다 나중에 들어온 옵션", () => {
    const entry = [...OPTION_SCOPES.get("swiper")!].find((e) => e.item.since)!;
    const since = entry.item.since!.replace(/^v/, "");
    const f = lint(`new Swiper(".s", { ${entry.key}: 1 })`, { lang: "js", installed: { swiper: "3.0.0" } });
    expect(f.map((x) => x.code)).toEqual(["version"]);
    expect(f[0].message).toContain(`${since}부터`);
    expect(lint(`new Swiper(".s", { ${entry.key}: 1 })`, { lang: "js", installed: { swiper: "99.0.0" } })).toEqual([]);
  });

  const DTS = `
import type { SwiperOptions as PublicSwiperOptions } from './options';
export interface SwiperOptions extends PublicSwiperOptions { breakpoints?: { [w: number]: SwiperOptions } }
export interface SwiperOptions {
  /** 설명 { 괄호 } */
  slidesPerView?: number | 'auto';
  spaceBetween?: number | string;
  loop?: boolean;
  speed?: number;
  direction?: 'horizontal' | 'vertical';
  on?: { [event: string]: (...args: any[]) => void };
  effect?: string;
  centeredSlides?: boolean;
  initialSlide?: number;
  grabCursor?: boolean;
  autoplay?: AutoplayOptions | boolean;
}
export interface AutoplayOptions { delay?: number; disableOnInteraction?: boolean; }`;

  it(".d.ts → scope별 키", () => {
    const t = typeKeys("swiper", [DTS])!;
    expect([...t.get("swiper")!]).toContain("slidesPerView");
    expect([...t.get("swiper.autoplay")!]).toEqual(["delay", "disableOnInteraction"]);
    expect(typeKeys("swiper", ["export interface SwiperOptions { a?: 1 }"])).toBeUndefined();
  });

  it("타입에 없는 옵션은 경고 + 비슷한 이름 수정", () => {
    const types = { swiper: typeKeys("swiper", [DTS])! };
    const env: LintEnv = { lang: "js", installed: { swiper: "14.5.0" }, types };
    const src = 'new Swiper(".s", { slidePerView: 2, madeUp: 1, autoplay: { dealy: 100 }, loop: true });';
    expect(hits(src, env)).toEqual(["unknown-option:slidePerView", "unknown-option:madeUp", "unknown-option:dealy"]);
    expect(fixOf(src, env)).toEqual(["slidesPerView", undefined, "delay"]);
  });

  it("타입을 못 읽으면 데이터 기준 오타 힌트만 (GSAP 트윈은 CSS 속성이라 안 봄)", () => {
    const f = lint('new Swiper(".s", { slidesPerVeiw: 2, myCustomThing: 1 })', js);
    expect(f.map((x) => [x.code, x.severity, x.fix?.text])).toEqual([["typo", "info", "slidesPerView"]]);
    expect(lint("gsap.to(el, { opcity: 0, rotate: 30 })", js)).toEqual([]);
  });

  it("closest: 짧은 이름은 대소문자만", () => {
    expect(closest("lop", ["loop"])).toBeUndefined();
    expect(closest("Loop", ["loop"])).toBe("loop");
    expect(closest("centeredSlide", ["centeredSlides", "centeredSlidesBounds"])).toBe("centeredSlides");
    expect(closest("loop", ["loop", "Loop"])).toBeUndefined();
  });
});

it("keydocs 스니펫(최신 문법)은 밑줄 없음: 오탐 검사", () => {
  const wrong = allItems
    .filter((i): i is SnippetItem => i.kind === "snippet" && i.lang !== "emmet" && i.lang !== "html")
    .flatMap((s) => {
      const lang = s.lang === "scss" ? "scss" : "jsx";
      return lint(plainCode(s.code), { lang }).map((f) => `${s.id} ${f.code}: ${plainCode(s.code).slice(f.start, f.end)}`);
    });
  expect(wrong).toEqual([]);
});

it("scriptOnly: <script> 안만 남겨요", () => {
  const html = '<p>it\'s $(".a").size()</p>\n<script>\n$(".a").size();\n</script>';
  const out = scriptOnly(html);
  expect(out.length).toBe(html.length);
  expect(hits(out)).toEqual(["jquery-size:size()"]);
});

describe("jQuery 4.0 (업그레이드 가이드 Deprecated APIs removed)", () => {
  const v = (version: string): LintEnv => ({ lang: "js", installed: { jquery: version } });
  const code = 'if ($.isNumeric(n) && jQuery.type(x) === "array") $(".a").toggleClass(true);\nvar w = $.isWindow(o); $.nodeName(el, "div"); $.camelCase("a-b"); $.cssProps.x = 1; $.fx.interval = 13;';

  it("4.0 이상에서만 새 삭제 규칙", () => {
    expect(hits(code, v("4.1.0"))).toEqual([
      "jquery-is-numeric:$.isNumeric",
      "jquery-type:jQuery.type",
      "jquery-toggle-class-boolean:toggleClass",
      "jquery-is-window:$.isWindow",
      "jquery-node-name:$.nodeName",
      "jquery-camel-case:$.camelCase",
      "jquery-css-props:$.cssProps",
      "jquery-fx-interval:$.fx.interval",
    ]);
    expect(hits(code, v("3.7.1"))).toEqual([]);
  });

  it("3.x에서 deprecated였던 건 4.0부터 '삭제'로", () => {
    const msg = (version: string) => lint("if ($.isArray(a)) $.trim(s);", v(version)).map((f) => f.message.split(". ").at(-1));
    expect(msg("3.7.1")).toEqual(["jQuery 3.2부터 사용을 권장하지 않습니다.", "jQuery 3.5부터 사용을 권장하지 않습니다."]);
    expect(msg("4.0.0")).toEqual(["jQuery 4에서 삭제됐습니다.", "jQuery 4에서 삭제됐습니다."]);
    expect(lint("$.proxy(fn, this);", v("4.1.0"))[0].message).toContain("jQuery 3.3부터 사용을 권장하지 않습니다.");
  });

  it("잡으면 안 되는 것: 클래스 이름 있는 toggleClass · DOM nodeName 속성 · 변수 boolean", () => {
    expect(hits('$(".a").toggleClass("on"); $(".a").toggleClass("on", true); if (el.nodeName === "DIV") {} $(".a").toggleClass(flag);', v("4.1.0"))).toEqual([]);
  });
});

describe("Dart Sass 2.0에서 삭제된 색 함수", () => {
  it("2.x면 삭제, 1.x면 deprecated", () => {
    const at = (v: string) => lint(".a { color: darken($c, 10%); }", { lang: "scss", installed: { sass: v } })[0].message;
    expect(at("2.3.0")).toContain("Sass 2에서 삭제됐습니다.");
    expect(at("1.99.0")).toContain("부터 사용을 권장하지 않습니다.");
  });
});

describe("세기: 삭제된 것만 경고", () => {
  const severity = (code: string, jquery: string) => lint(`$(init);\n${code}`, { lang: "js", installed: { jquery } }).map((f) => f.severity);

  it("아직 동작하면 정보, 그 버전에서 삭제됐으면 경고", () => {
    expect(severity('$(".a").click(function () {});', "3.7.1")).toEqual(["info"]);
    expect(severity('$(".a").live("click", fn);', "3.7.1")).toEqual(["warning"]);
    expect(severity("$.trim(x);", "3.7.1")).toEqual(["info"]);
    expect(severity("$.trim(x);", "4.0.0")).toEqual(["warning"]);
  });
});

describe("jQuery 메서드: 다른 객체의 같은 이름은 제외 (점검에서 나온 오탐)", () => {
  const found = (code: string) => lint(`$(init);\n${code}`, { lang: "js", installed: {} }).map((f) => f.code);

  it.each([
    "console.error(y);",
    "return n ? s : t.error(e);",
    "ak.error(aj.error);",
    "list.select(digit);",
    "this.select(digit);",
    "globalEmitter.unbind();",
    'uploader.bind("PostInit FilesAdded", fn);',
    "$box.load(listUrl);",
  ])("안 잡음: %s", (code) => expect(found(code)).toEqual([]));

  it.each([
    ["base.context.load(function () {});", "jquery-load-shorthand"],
    ["$(img).load(onLoad);", "jquery-load-shorthand"],
    ["$('a').find('b').first().click(onClick);", "jquery-event-shorthand"],
    ["this.$el.change(onChange);", "jquery-event-shorthand"],
    ["parent.scroll(function () {});", "jquery-event-shorthand"],
    ["el.unbind('click');", "jquery-unbind"],
    ["el.bind('click', fn);", "jquery-bind"],
    ["$(window).unbind();", "jquery-unbind"],
  ])("잡음: %s", (code, id) => expect(found(code)).toContain(id));
});

describe("jQuery 1.9 · 3.0 업그레이드 가이드 규칙", () => {
  const codes = (text: string, jquery = "3.7.1") => lint(text, { lang: "js", installed: { jquery } }).map((f) => f.code);

  it.each([
    ['$.ajax(o).success(function () {});', "jquery-ajax-success"],
    ['$.getJSON(url, { a: (1) })\n  .done(f)\n  .error(g);', "jquery-ajax-success"],
    ['$("#a").removeAttr("checked");', "jquery-remove-attr-checked"],
    ['$(document).on("ready", init);', "jquery-ready-event"],
    ['$(document).bind("ready", function () {});', "jquery-ready-event"],
    ['var none = $("#");', "jquery-hash-selector"],
    ["if ($.browser.msie) {}", "jquery-browser"],
    ['$(".a").toggle(function () { a(1, 2); }, function () {});', "jquery-toggle-functions"],
    ['$(".a").on("hover", f);', "jquery-hover-event"],
    ['$(".list").on("hover", "li", f);', "jquery-hover-event"],
  ])("잡기: %s", (text, code) => expect(codes(text)).toContain(code));

  it.each([
    "$.ajax({ url: u, success: function () {}, error: f });",
    "$.validator.success(f); toast.success(msg); $(x); toast.error(function () {});",
    '$("#a").removeAttr("disabled");',
    '$(".w").on("ready", f); player.on("ready", f); $(x);',
    '$("#top"); $("#" + id); $(".a").find("#b");',
    "$(x); navigator.browser; $.browserSync;",
    "jQuery.browser = {};\njQuery.browser.msie = false;",
    "$(x); const n = map.size(); channel.size(); d3.min(a.sankey.size()); this.items.size();",
    '$(".a").toggle(function () {}); $(".a").toggle("slow", function () {}); $(".a").toggle(on);',
    '$(".a").addClass("hover"); $(".a").on("mouseenter hover-in", f);',
  ])("안 잡기: %s", (text) => expect(codes(text)).toEqual([]));

  it(".size(): 이동 메서드 뒤 · $()를 넣은 변수는 jQuery로", () => {
    expect(codes("$(x); box.children('table').size(); var rows = $('tr'); rows.size();")).toEqual(["jquery-size", "jquery-size"]);
  });

  it("요청 뒤의 .error(함수)를 이벤트로 잘못 보지 않음", () => {
    expect(codes("$.ajax(o).error(function () {});")).toEqual(["jquery-ajax-success"]);
    expect(codes("$.ajax(o).error(function () {});", "2.2.4")).toEqual([]);
    expect(codes('$("img").error(function () {});')).toEqual(["jquery-load-shorthand"]);
  });
});

describe("Sass 2 · React 18 · Swiper 9 규칙", () => {
  const scss = (text: string, sass = "2.3.0") => lint(text, { lang: "scss", installed: { sass } }).map((f) => `${f.severity} ${f.code}`);
  const react = (text: string, v: string) => lint(text, { lang: "jsx", installed: { react: v } }).map((f) => `${f.severity} ${f.code}`);

  it.each([
    [".a { width: $w / 2; }", "sass-slash-div"],
    [".a { margin: -$gap/2; }", "sass-slash-div"],
    [".a { width: ($a + $b) / 2; }", "sass-slash-div"],
    [".a { width: percentage($a / $b); }", "sass-slash-div"],
    [".a { color: transparentize($c, 0.5); }", "sass-color-functions"],
    ["@if feature-exists(at-error) { a { b: c; } }", "sass-feature-exists"],
    [".a { color: saturate($c, 10%); }", "sass-color-functions"],
    [".a { color: saturate(color.mix($a, $b), 10%); }", "sass-color-functions"],
    [".a { --r: #{red($c)}; }", "sass-color-channel"],
    [".a { width: lightness($c); }", "sass-color-channel"],
    ["@if $a { a { b: c; } } @elseif $b { a { b: d; } }", "sass-elseif"],
    [".a { border-radius: $r / 2; }", "sass-slash-div"],
    [".a { width: $a * 2 / 3; }", "sass-slash-div"],
    [".a { grid-area: 0 ($a / 2); }", "sass-slash-div"],
    [".a { aspect-ratio: percentage($a / $b); }", "sass-slash-div"],
  ])("Sass 2에서 고장: %s", (text, code) => expect(scss(text)).toContain(`warning ${code}`));

  it.each([
    ".a { font: 12px/1.5 $font; grid-area: 1 / 2 / 3; }",
    ".a { width: calc($w / 2); height: calc((100% - #{$h}) / 2); }",
    ".a { width: math.div($a, 2); color: rgb($r $g $b / 50%); }",
    ".a { background: url($path) center / cover; }",
    ".a { filter: saturate(1.2); }",
    "// $a / 2\n/* $b / 2 */ .a { color: red; }",
    "@if $a == 1 { a { b: c; } } @else if ($a == 2) { a { b: d; } }",
    '.a { width: if(sass($a): 1px; else: 2px); }',
    ".a { aspect-ratio: $w / $h; grid-area: $r / 2 / 3; font: $size/$lh $font; border-radius: $a / $b; }",
    ".a { filter: saturate(1.5) hue-rotate(90deg); color: color.channel($c, 'red'); }",
    "@function hue($x) { @return $x; } .a { width: hue(1); }",
    ".a { @include red(); background: $red; }",
    ".a { width: round($a / 3); height: hypot($a / 3, 1px); }",
  ])("안 잡기: %s", (text) => expect(scss(text)).toEqual([]));

  it("aspect-ratio의 /는 1.x에서는 나누기", () => {
    expect(scss(".a { aspect-ratio: $w / $h; }", "1.109.0")).toEqual(["info sass-slash-div"]);
  });

  it("Sass 1.x에서는 아직 동작해서 정보", () => {
    expect(scss(".a { width: $w / 2; }", "1.90.0")).toEqual(["info sass-slash-div"]);
    expect(scss(".a { width: if($a, 1px, 2px); }", "1.95.0")).toEqual(["info sass-if-function"]);
    expect(scss(".a { width: if($a, 1px, 2px); }", "1.94.0")).toEqual([]);
  });

  it("ReactDOM.render: 17 정상 · 18 정보 · 19 고장", () => {
    const code = 'import ReactDOM from "react-dom";\nReactDOM.render(<A />, el);';
    expect(["17.0.2", "18.3.1", "19.0.0"].map((v) => react(code, v))).toEqual([[], ["info react-dom-render"], ["warning react-dom-render"]]);
  });

  it("Swiper 9에서 없어진 프레임워크 컴포넌트", () => {
    const at = (swiper: string) => lint('import { Swiper } from "swiper/svelte";', { lang: "js", installed: { swiper } }).map((f) => f.code);
    expect([at("8.4.7"), at("9.0.0")]).toEqual([[], ["swiper-framework-import"]]);
  });
});
