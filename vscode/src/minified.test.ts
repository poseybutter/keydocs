import { describe, expect, it } from "vitest";
import { isMinifiedPlugin, minifiedFindings, pluginVersion } from "./minified";
import { formatPlan, planUpgrade } from "./upgrade";

const codes = (text: string, from = "1.12.4", to = "3.7.1") => minifiedFindings(text, from, to, undefined).map((f) => f.code);

describe("압축된 jQuery 플러그인", () => {
  it.each([
    ['!function(a){b.find("[data-merge]").andSelf("[data-merge]").attr("x")}(jQuery)', "jquery-and-self"],
    ['c("<img />").load(function(){l(a.loadCallback)})', "jquery-load-shorthand"],
    ['e(this).children().size()>1', "jquery-size"],
  ])("찾기: %s", (text, code) => expect(codes(text)).toEqual([code]));

  it("이미 지난 버전에서 없어진 건 새 문제가 아님", () => {
    expect(codes("if(a.browser.msie&&a.browser.version<9)b()", "1.8.3")).toEqual(["jquery-browser"]);
    expect(codes("if(a.browser.msie&&a.browser.version<9)b()", "1.12.4")).toEqual([]);
    expect(codes("a.andSelf()", "1.8.3", "2.2.4")).toEqual([]);
  });

  it.each([
    ["직접 만든 size", "a.fn.v=function(){return 0===b(this).size()},size:function(){return 1}"],
    ["다른 객체의 browser", "S.UA.browser.msie&&r(o.browser.name,o.browser.version)"],
    ["주소를 넘기는 .load", 'a("#b").load("/x.html")'],
  ])("안 찾기: %s", (_, text) => expect(codes(text, "1.7.2")).toEqual([]));

  it.each([
    ["$가 a로 바뀐 코드", "!function(a){a.fn.v=function(b){a.isFunction(b)&&b(a.trim(c),a.now())}}(jQuery)", ["jquery-now", "jquery-trim", "jquery-is-function"]],
    ["jQuery 그대로", "jQuery.fn.v=1;jQuery.parseJSON(b)", ["jquery-parse-json"]],
    ["참 · 거짓 toggleClass", 'a.fn.v=1;a(b).toggleClass(!0);a(b).toggleClass("on",!0)', ["jquery-toggle-class-boolean"]],
  ])("jQuery 4에서 삭제: %s", (_, text, found) => {
    expect(codes(text, "3.7.1", "4.0").sort()).toEqual([...found].sort());
    // 3.x에서는 아직 동작
    expect(codes(text, "1.12.4", "3.7.1")).toEqual([]);
  });

  it.each([
    ["글자의 trim() · 다른 이름의 isFunction", "a.fn.v=1;b.trim();a.trim();_.isFunction(b);c.type(d)"],
    ["플러그인이 직접 만든 $.trim", "a.fn.v=1;a.trim=a.trim||function(b){return b};a.trim(c)"],
  ])("jQuery 4에서도 됨: %s", (_, text) => expect(codes(text, "3.7.1", "4.0")).toEqual([]));

  it("$.ajax().success().error()는 이벤트 단축이 아님", () => {
    expect(codes("a.fn.v=1;x.success(function(b){}).error(function(b){})")).toEqual(["jquery-ajax-success"]);
  });

  it("플러그인 판별 · 버전", () => {
    expect(isMinifiedPlugin("js/owl.carousel.min.js", "a.fn.owl=1")).toBe(true);
    expect(isMinifiedPlugin("js/jquery-migrate-3.4.1.min.js", "a.fn.x=1")).toBe(false);
    expect(isMinifiedPlugin("js/d3.min.js", "a.size()")).toBe(false);
    expect(pluginVersion("js/owl.carousel.min.js", "/**\n * Owl Carousel v2.3.4\n */!function(){}")).toBe("2.3.4");
    expect(pluginVersion("a.min.js", "!function(){var a=1.5}")).toBeUndefined();
    // 합친 파일: 앞에 있는 다른 라이브러리의 버전을 읽지 않음
    expect(pluginVersion("jquery.customSelect.min.js", "/*\n * jQuery UI 1.7.1\n */")).toBeUndefined();
    expect(pluginVersion("jquery-ui.min.js", "/*! jQuery UI - v1.13.2 */")).toBe("1.13.2");
  });

  it("계획에는 외부 플러그인으로, 지금 버전과 함께", () => {
    const file = { file: "js/owl.carousel.min.js", text: "/*! Owl Carousel v2.2.1 */a.fn.o=1;b.find(c).andSelf()", current: ["1.12.4"], project: {}, external: true, minified: true };
    const plan = planUpgrade([file], "jquery", "3.7.1");
    expect(plan.items).toMatchObject([{ code: "jquery-and-self", external: true, auto: false, version: "2.2.1" }]);
    expect(planUpgrade([file], "react", "19.0").items).toEqual([]);
    // 이미 3.x를 쓰는 페이지면 올리기와 상관없이 지금도 고장
    const now = planUpgrade([{ ...file, current: ["3.6.0"] }], "jquery", "4.0");
    expect(now.items).toEqual([]);
    expect(now.brokenPlugins).toEqual([{ file: "js/owl.carousel.min.js", version: "2.2.1", message: expect.stringContaining("andSelf") }]);
    expect(formatPlan({ ...plan, files: 1, from: [["1.12.4", 1]] })).toContain("js/owl.carousel.min.js:1 (지금 v2.2.1)");
  });
});
