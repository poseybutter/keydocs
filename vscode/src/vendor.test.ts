import { describe, expect, it } from "vitest";
import { isExternalCode, pickVersions, projectVersions, scriptSrcs, scriptSrcsAt, shownVersion, srcTail, versionFromBanner, versionFromName, type Evidence, type Found } from "./vendor";
import { checkText, DATA_BASELINE } from "./check";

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
    expect(shownVersion("3.15.999")).toBe("3.15.x");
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
    expect(srcTail("../../resources/js/site/2025/gsap.min.js?ver=1")).toBe("resources/js/site/2025/gsap.min.js");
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

describe("pickVersions: 프로젝트 기본값은 가장 많이 불러오는 버전", () => {
  const ev = (version: string): Evidence => ({ lib: "jquery", version, via: "script", source: "x" });

  it("외부 예제 페이지 하나(1.4)가 기본값을 끌어내리지 않음", () => {
    expect(pickVersions([ev("3.7.1"), ev("3.7.1"), ev("3.7.1"), ev("1.4")]).jquery?.version).toBe("3.7.1");
  });
});

describe("isExternalCode: 복사해 넣은 외부 라이브러리", () => {
  it("라이선스 주석 · SDK 표기면 외부", () => {
    expect(isExternalCode("/**\n * Kakao SDK for JavaScript - v1.43.6\n *\n * Licensed under the Apache License, Version 2.0\n */\n(function(){})")).toBe(true);
    expect(isExternalCode("/*! @license MIT */\nvar a;")).toBe(true);
    expect(isExternalCode("﻿/* SPDX-License-Identifier: MIT */")).toBe(true);
  });

  it("팀 파일 주석 · 주석 없음 · 본문 속 글자는 외부 아님", () => {
    expect(isExternalCode("/* 메인 페이지 스크립트\n * Copyright 2025 example */\n$(function(){});")).toBe(false);
    expect(isExternalCode("$(function(){});")).toBe(false);
    expect(isExternalCode('var s = "/* Licensed under MIT */";')).toBe(false);
  });
});

describe("scriptSrcsAt: 주소 위치", () => {
  it("주소 글자의 시작 · 끝", () => {
    const html = '<p></p>\n<script src="a/swiper@11/x.js"></script>';
    const [hit] = scriptSrcsAt(html);
    expect(html.slice(hit.start, hit.end)).toBe("a/swiper@11/x.js");
  });
});

describe("projectVersions: 페이지마다 따로", () => {
  const texts = new Map<string, string>([
    ["/p/js/amcharts/examples/index.html", '<script src="http://ajax.googleapis.com/ajax/libs/jquery/1.4/jquery.min.js"></script>'],
    ["/p/pub/site/main.html", '<script src="../../js/lib/jquery/jquery-3.7.1.min.js"></script><script src="../../js/site/main.js"></script>'],
    ["/p/pub/site/sub.html", '<script src="../../js/lib/jquery/jquery-3.7.1.min.js"></script><script src="../../js/lib/swiper/swiper-bundle.min.js"></script>'],
    ["/p/js/site/main.js", "$(function(){});"],
    ["/p/js/other.js", "$(function(){});"],
    ["/p/WEB-INF/jsp/page.jsp", "<div>include로 스크립트를 불러오는 페이지</div>"],
  ]);
  const vendors = new Map<string, Found | undefined>([["/p/js/lib/swiper/swiper-bundle.min.js", { lib: "swiper", version: "14.2.0" }]]);
  const v = projectVersions({ texts, isMarkup: (p) => /\.(html|jsp)$/.test(p), vendors });

  it("마크업은 자기 <script> 기준", () => {
    expect(v.versionsOf("/p/js/amcharts/examples/index.html").jquery).toBe("1.4");
    expect(v.versionsOf("/p/pub/site/sub.html")).toMatchObject({ jquery: "3.7.1", swiper: "14.2.0" });
  });

  it("스크립트는 그 파일을 불러오는 페이지 기준", () => {
    expect(v.versionsOf("/p/js/site/main.js").jquery).toBe("3.7.1");
  });

  it("못 찾으면 프로젝트 기본값 (가장 많이 불러오는 버전)", () => {
    expect(v.fallback.jquery?.version).toBe("3.7.1");
    expect(v.versionsOf("/p/js/other.js").jquery).toBe("3.7.1");
    expect(v.versionsOf("/p/WEB-INF/jsp/page.jsp").jquery).toBe("3.7.1");
  });

  it("주소에 버전이 없으면 가리키는 파일의 주석 버전", () => {
    expect(v.resolveSrc("../../js/lib/swiper/swiper-bundle.min.js")).toEqual({ lib: "swiper", version: "14.2.0" });
  });
});

describe("기준보다 낮은 버전 불러옴 (version-behind)", () => {
  const resolveSrc = (src: string) => versionFromName(src);

  it("keydocs 기준은 데이터의 versionRange 최솟값", () => {
    expect(DATA_BASELINE).toMatchObject({ jquery: "3.7", swiper: "14", gsap: "3", lenis: "1" });
  });

  it("CDN으로 낮은 버전을 불러오면 그 주소에 정보 하나", () => {
    const html = '<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>\n<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>\n';
    const r = checkText("a.html", html, {}, { resolveSrc });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ line: 2, severity: "info", code: "version-behind" });
    expect(r[0].message).toContain("Swiper 11.x");
    expect(r[0].message).toContain("v14");
  });

  it("기준 이상(GSAP 3.12 · jQuery 3.7.1 · Swiper 14)은 안 걸림, jQuery 3.6은 걸림", () => {
    const ok = '<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script><script src="https://code.jquery.com/jquery-3.7.1.min.js"></script><script src="https://unpkg.com/swiper@14.2.0/swiper-bundle.min.js"></script>';
    expect(checkText("a.html", ok, {}, { resolveSrc })).toEqual([]);
    const old = '<script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>';
    expect(checkText("a.html", old, {}, { resolveSrc }).map((x) => x.code)).toEqual(["version-behind"]);
  });

  it("resolveSrc 없이(VS Code 확장 등)는 이 검사 안 함", () => {
    expect(checkText("a.html", '<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>')).toEqual([]);
  });
});

describe("JSP · 라이브러리 예제 페이지", () => {
  it("JSTL <c:out>이 든 src 주소", () => {
    const jsp = `<script src="<c:out value='\${contextPath }' />/resources/js/lib/jquery/jquery-3.7.1.min.js"></script>`;
    const [hit] = scriptSrcsAt(jsp);
    expect(hit.src).toBe("<c:out value='${contextPath }' />/resources/js/lib/jquery/jquery-3.7.1.min.js");
    expect(srcTail(hit.src)).toBe("resources/js/lib/jquery/jquery-3.7.1.min.js");
    expect(versionFromName(hit.src)).toEqual({ lib: "jquery", version: "3.7.1" });
  });

  it("예제 · 데모 폴더, 라이브러리 파일과 같은 폴더의 페이지", async () => {
    const { isLibraryPage, vendorDirsOf } = await import("./vendor");
    // Windows 경로(\) 그대로
    const dirs = vendorDirsOf([String.raw`D:\p\js\lib\jquery\jquery-ui-1.13.2\jquery-ui.js`]);
    expect(isLibraryPage(String.raw`D:\p\js\amcharts\plugins\responsive\examples\index.html`, dirs)).toBe(true);
    expect(isLibraryPage(String.raw`D:\p\js\lib\jquery\jquery-ui-1.13.2\index.html`, dirs)).toBe(true);
    expect(isLibraryPage(String.raw`D:\p\pub\site\main.html`, dirs)).toBe(false);
    // 프로젝트 자체 docs/ (GitHub Pages) · 문서 폴더 안 샘플은 검사
    expect(isLibraryPage(String.raw`D:\p\docs\index.html`, dirs)).toBe(false);
    expect(isLibraryPage("C:/w/keydocs/docs/dev/fixtures/ai/t01.html", dirs)).toBe(false);
    expect(isLibraryPage("D:/p/resources/component/crosseditor/docs/sample.html", dirs)).toBe(true);
  });
});

describe("projectVersions: 가장 가까운 상위 폴더의 라이브러리", () => {
  const texts = new Map<string, string>([
    ["/w/pub/main.html", '<script src="../js/lib/jquery-3.7.1.min.js"></script>'],
    ["/w/component/editor/js/menu.js", "$(function(){});"],
    ["/w/js/team.js", "$(function(){});"],
  ]);
  const vendors = new Map<string, Found | undefined>([
    ["/w/js/lib/jquery-3.7.1.min.js", { lib: "jquery", version: "3.7.1" }],
    ["/w/component/editor/lib/jquery-1.7.2.min.js", { lib: "jquery", version: "1.7.2" }],
  ]);
  const v = projectVersions({ texts, isMarkup: (p) => p.endsWith(".html"), vendors, roots: ["/w"] });

  it("외부 컴포넌트 파일은 자기 폴더에 든 jQuery 기준 (팀 3.7.1 규칙이 안 걸리게)", () => {
    expect(v.versionsOf("/w/component/editor/js/menu.js").jquery).toBe("1.7.2");
  });

  it("검사 시작 폴더(/w) 자체는 안 봄 → 팀 파일은 가까운 js/ 폴더의 3.7.1", () => {
    expect(v.versionsOf("/w/js/team.js").jquery).toBe("3.7.1");
  });
});

describe("라이브러리 원본 파일 건너뛰기", () => {
  it("파일 이름", async () => {
    const { isLibraryFile } = await import("./vendor");
    for (const p of ["lib/jquery.bxslider.min.js", "js/jquery-ui.js", "js/owl.carousel.min.js", "js/swiper-bundle.min.js", String.raw`D:\p\js\jquery-3.7.1.js`, "js/jquery.js"])
      expect(isLibraryFile(p), p).toBe(true);
    for (const p of ["js/jquery-team.tab.js", "js/main.js", "js/slick-init.js", "js/visual-swiper.js", "js/swiper.js", "js/gsap.js", "js/slick.js", "js/aos.js", "js/lenis.js", "js/bxslider.js", "js/scrolltrigger.js"]) expect(isLibraryFile(p), p).toBe(false);
  });

  it("라이선스 문구 없는 머리말 (Slick 1.8.1 · bxSlider · jQuery UI)", async () => {
    const { isExternalCode } = await import("./vendor");
    expect(isExternalCode("/*\n     _ _      _       _\n ___| (_) ___| | __  (_)___\n Version: 1.8.1\n  Author: Ken Wheeler\n*/\n;(function(){})")).toBe(true);
    expect(isExternalCode("/**\n * bxSlider v4.2.12\n */")).toBe(true);
    expect(isExternalCode("/*! jQuery UI - v1.13.2 - 2022-07-14 */")).toBe(true);
    expect(isExternalCode("/* 메인 비주얼 스크립트 · 작성: 퍼블리싱팀 */")).toBe(false);
  });
});

describe("isExternalCode: 긴 머리말 · 배너 · 압축 파일", () => {
  it("외부", () => {
    expect(isExternalCode("/**\n * Lib\n" + " * 설명\n".repeat(600) + " * Licensed under the Apache License\n */\n")).toBe(true);
    expect(isExternalCode("/*!\n * FullCalendar v3.10.0\n * Docs & License: https://fullcalendar.io/\n */")).toBe(true);
    expect(isExternalCode("/* xlsx.js (C) 2013-2015 SheetJS -- http://sheetjs.com */")).toBe(true);
    expect(isExternalCode('define("a",function(){var b=1;});'.repeat(300))).toBe(true);
  });

  it("팀 파일은 그대로 검사", () => {
    expect(isExternalCode("/*! 메인 스크립트 v1.0.2 */\n$(function(){});")).toBe(false);
    expect(isExternalCode("var a = 1;\n".repeat(2000))).toBe(false);
    expect(isExternalCode('<%@ page contentType="text/html" %>\n<p>' + "본문 ".repeat(3000) + "</p>")).toBe(false);
  });
});
