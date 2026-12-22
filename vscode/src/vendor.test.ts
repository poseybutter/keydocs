import { describe, expect, it } from "vitest";
import { pickVersions, scriptSrcs, shownVersion, srcTail, versionFromBanner, versionFromName, type Evidence } from "./vendor";
import { checkText } from "./check";

describe("versionFromName: 파일 이름 · CDN 주소", () => {
  it.each([
    ["resources/js/lib/jquery/jquery-1.12.3.min.js", "jquery", "1.12.3"],
    ["https://code.jquery.com/jquery-3.7.1.min.js", "jquery", "3.7.1"],
    ["https://code.jquery.com/jquery-3.7.1.slim.min.js", "jquery", "3.7.1"],
    ["https://cdnjs.cloudflare.com/ajax/libs/jquery/3.6.0/jquery.min.js", "jquery", "3.6.0"],
    ["https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js", "jquery", "3.7.1"],
    ["https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js", "gsap", "3.12.2"],
    ["https://cdnjs.cloudflare.com/ajax/libs/gsap/2.1.3/TweenMax.min.js", "gsap", "2.1.3"],
    ["https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js", "gsap", "3.12.5"],
    ["https://cdn.jsdelivr.net/npm/swiper@8.4.7/swiper-bundle.min.js", "swiper", "8.4.7"],
    ["https://unpkg.com/lenis@1.1.18/dist/lenis.min.js", "lenis", "1.1.18"],
    ["https://unpkg.com/@studio-freight/lenis@1.0.42/dist/lenis.min.js", "lenis", "1.0.42"],
    ["js/swiper-8.4.5.min.js", "swiper", "8.4.5"],
  ])("%s → %s %s", (s, lib, version) => {
    expect(versionFromName(s)).toEqual({ lib, version });
  });

  it("메이저만 적힌 주소는 그 메이저의 마지막 (중간 버전 옵션을 없다고 안 띄우게)", () => {
    expect(versionFromName("https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js")).toEqual({ lib: "swiper", version: "11.999.999" });
    expect(shownVersion("11.999.999")).toBe("11.x");
  });

  it("플러그인 · 버전 없는 이름은 안 걸림", () => {
    for (const s of [
      "jquery-ui-1.12.1.custom/jquery-ui.min.js",
      "jquery.form-4.3.0.js",
      "jquery.bxslider.min.js",
      "jquery.min.js",
      "swiper-bundle.min.js",
      "gsap.min.js",
      "https://cdn.jsdelivr.net/npm/swiper/swiper-bundle.min.js",
    ]) {
      expect(versionFromName(s), s).toBeUndefined();
    }
  });
});

describe("versionFromBanner: 파일 맨 위 주석", () => {
  it("jQuery · GSAP 3 · Swiper", () => {
    expect(versionFromBanner("/*! jQuery v1.12.3 | (c) jQuery Foundation | jquery.org/license */\n!function(){}")).toEqual({ lib: "jquery", version: "1.12.3" });
    expect(versionFromBanner("/*!\n * jQuery JavaScript Library v3.7.1\n * https://jquery.com/\n */")).toEqual({ lib: "jquery", version: "3.7.1" });
    expect(versionFromBanner("/*!\n * GSAP 3.12.2\n * https://greensock.com\n */")).toEqual({ lib: "gsap", version: "3.12.2" });
    expect(versionFromBanner("/**\n * Swiper 11.0.0\n * Most modern mobile touch slider\n */")).toEqual({ lib: "swiper", version: "11.0.0" });
  });

  it("GSAP 2: TweenMax 주석의 VERSION", () => {
    expect(versionFromBanner("/*!\n * VERSION: 2.1.3\n * DATE: 2019-05-17\n * UPDATES AND DOCS AT: http://greensock.com\n *\n * Includes all of the following: TweenLite, TweenMax, TimelineLite\n */")).toEqual({
      lib: "gsap",
      version: "2.1.3",
    });
  });

  it("플러그인 주석 · 본문 속 글자 · 주석 없음은 안 걸림", () => {
    expect(versionFromBanner("/*! jQuery UI - v1.11.4 - 2015-03-11 */")).toBeUndefined();
    expect(versionFromBanner("/* requires jQuery v1.7 or later */")).toBeUndefined();
    expect(versionFromBanner('var a = 1; /*! jQuery v1.12.3 */')).toBeUndefined();
    expect(versionFromBanner('!function(){ var s = "GSAP 3.12.2"; }')).toBeUndefined();
  });
});

describe("scriptSrcs · srcTail", () => {
  it("마크업의 <script src>", () => {
    const html = `<script src="\${contextPath}/resources/js/a.js"></script>\n<script type="text/javascript" src='../js/b.js?v=2'></script>\n<script>inline()</script>`;
    expect(scriptSrcs(html)).toEqual(["${contextPath}/resources/js/a.js", "../js/b.js?v=2"]);
  });

  it("컨텍스트 경로 · 상대 경로 · 쿼리 · 서버 표현식 정리", () => {
    expect(srcTail("${contextPath }/resources/js/lib/jquery/jquery-1.12.3.min.js")).toBe("resources/js/lib/jquery/jquery-1.12.3.min.js");
    expect(srcTail("../../resources/js/webzine/2025/gsap.min.js?ver=1")).toBe("resources/js/webzine/2025/gsap.min.js");
    expect(srcTail("<%=ctx%>/js/Swiper.js")).toBe("js/swiper.js");
    expect(srcTail("https://example.com/static/a.js")).toBe("static/a.js");
  });
});

describe("pickVersions", () => {
  const ev = (lib: Evidence["lib"], version: string, via: Evidence["via"]): Evidence => ({ lib, version, via, source: "x" });

  it("실제로 불러오는 것(script)이 있으면 폴더에만 있는 파일은 무시", () => {
    const out = pickVersions([ev("jquery", "1.7.2", "file"), ev("jquery", "2.2.4", "script")]);
    expect(out.jquery?.version).toBe("2.2.4");
  });

  it("여러 개면 가장 낮은 버전", () => {
    const out = pickVersions([ev("jquery", "2.2.4", "script"), ev("jquery", "1.12.3", "script"), ev("gsap", "3.12.2", "file")]);
    expect(out.jquery?.version).toBe("1.12.3");
    expect(out.gsap?.version).toBe("3.12.2");
    expect(out.swiper).toBeUndefined();
  });
});

describe("찾은 버전이 검사에 반영", () => {
  const code = '$(".btn").click(function () {});\nvar s = $.trim(" a ");\n';

  it("jQuery 1.12 프로젝트: 3.x deprecated 규칙은 안 걸림", () => {
    expect(checkText("a.js", code, { installed: { jquery: "1.12.3" } })).toEqual([]);
  });

  it("버전을 모르면 최신 기준이라 걸림", () => {
    expect(checkText("a.js", code).length).toBeGreaterThan(0);
  });

  it("GSAP 3.12 파일이 있으면 className(3.0 삭제)은 그대로 걸림", () => {
    const gsapCode = "gsap.to('body', 2, { className: 'start' });\n";
    expect(checkText("a.js", gsapCode, { installed: { gsap: "3.12.2" } }).map((r) => r.code)).toContain("gsap-classname");
  });
});
