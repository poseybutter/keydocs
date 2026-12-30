import { describe, expect, it } from "vitest";
import { analyze, checkText, formatGithub, formatJson, formatText, langOf, summarize } from "./check";
import { installedVersions, loadProject, versionOfRange, type Project, type ProjectFs } from "./project";

describe("langOf: 확장자 → 검사 언어", () => {
  it("JS · TS · JSX · SCSS · 마크업", () => {
    expect(langOf("a.js")).toEqual({ lang: "js" });
    expect(langOf("a.ts")).toEqual({ lang: "js", ts: true });
    expect(langOf("a.tsx")).toEqual({ lang: "jsx", ts: true });
    expect(langOf("a.scss")).toEqual({ lang: "scss" });
    expect(langOf("a.css")).toEqual({ lang: "css" });
    expect(langOf("a.html")).toEqual({ lang: "js", markup: true });
    expect(langOf("index.jsp")).toEqual({ lang: "js", markup: true });
  });

  it("압축 파일 · 타입 선언 · 그 밖은 검사 안 함", () => {
    expect(langOf("jquery.min.js")).toBeUndefined();
    expect(langOf("swiper.d.ts")).toBeUndefined();
    expect(langOf("a.min.css")).toBeUndefined();
    expect(langOf("README")).toBeUndefined();
  });
});

describe("다른 도구와 겹치지 않기", () => {
  const codes = (file: string, text: string, project: Project, opts = {}) => analyze(text, langOf(file)!, project, opts).map((f) => f.code);
  const react = { installed: { react: "19.3.1" }, typed: { react: "19.2.0" } };
  const code = 'import ReactDOM from "react-dom";\nReactDOM.render(<A />, el);\nfunction A({ a }) { return a; }\nA.defaultProps = { a: 1 };';

  it("TypeScript가 잡는 오류는 .tsx에서 제외, 못 잡는 defaultProps는 유지", () => {
    expect(codes("a.tsx", code, react)).toEqual(["react-default-props"]);
    expect(codes("a.jsx", code, react)).toEqual(["react-dom-render", "react-default-props"]);
    expect(codes("a.tsx", code, { installed: react.installed })).toContain("react-dom-render");
    expect(codes("a.tsx", code, { ...react, typed: { react: "18.3.0" } })).toContain("react-dom-render");
    expect(codes("a.tsx", code, react, { upgrading: true })).toContain("react-dom-render");
  });

  it("설치된 타입에 없는 옵션도 .ts에서는 제외", () => {
    const types = { swiper: new Map([["swiper", new Set(["loop", "slidesPerView"])]]) };
    const swiper = 'new Swiper(".a", { slidesPerVeiw: 2 });';
    expect(codes("a.ts", swiper, { installed: { swiper: "14.2.0" }, types })).toEqual([]);
    expect(codes("a.js", swiper, { installed: { swiper: "14.2.0" }, types })).toEqual(["unknown-option"]);
  });

  it("아직 동작하는 옛 문법은 조용히, 규칙 세기를 정하면 표시", () => {
    const find = (jquery: string, rules = {}) => checkText("a.js", "if ($.isArray(a)) b();", { installed: { jquery } }, { config: { baseline: {}, rules } })[0];
    expect(find("3.7.1").deprecated).toBe(true);
    expect(find("4.0.0").deprecated).toBeUndefined();
    expect(find("3.7.1", { "jquery-is-array": "info" }).deprecated).toBeUndefined();
  });

  it("숨긴 개수를 요약에 표시", () => {
    expect(formatText([], summarize([], 3, [], 12))).toContain("12곳 숨김 (보기: --deprecated)");
  });
});

it("package.json 버전 범위 → 그 범위의 마지막 버전", () => {
  expect(["^3.3.3", "~3.3.3", "3.3.3", "16", "v1.2"].map(versionOfRange)).toEqual(["3.999.999", "3.3.999", "3.3.3", "16.999.999", "1.2.999"]);
  expect(["catalog:", "latest", "*", ">=16", "workspace:*", "^16 || ^17", "npm:x@1"].map(versionOfRange)).toEqual(Array(7).fill(undefined));
});

describe("checkText", () => {
  it("옛 문법 → 줄 · 칸 위치와 바꿀 글자", () => {
    const code = 'import { TweenMax } from "gsap";\n\nTweenMax.to(".box", 1, { x: 100 });\n';
    const r = checkText("menu.js", code);
    const hit = r.find((x) => x.line === 3);
    expect(hit).toMatchObject({ file: "menu.js", line: 3, column: 1, severity: "info", fix: "gsap" });
    expect(hit?.code).toMatch(/^gsap-/);
  });

  it("BOM이 있어도 첫 줄 칸이 안 밀림", () => {
    const a = checkText("a.js", 'import gsap from "gsap"; TweenMax.to(".a", 1, {});');
    const b = checkText("a.js", '﻿import gsap from "gsap"; TweenMax.to(".a", 1, {});');
    expect(b.map((x) => x.column)).toEqual(a.map((x) => x.column));
  });

  it("HTML은 <script> 안만, 위치는 원래 파일 기준", () => {
    const html = '<p>TweenMax</p>\n<script>\nTweenMax.to(".a", 1, {});\n</script>\n';
    const r = checkText("index.html", html);
    expect(r.map((x) => x.line)).toEqual([3]);
  });

  it("검사 안 하는 파일은 빈 결과", () => {
    expect(checkText("a.min.js", 'TweenMax.to(".a", 1, {});')).toEqual([]);
  });

  it("최신 문법은 결과 없음", () => {
    expect(checkText("a.js", 'import gsap from "gsap";\ngsap.to(".box", { x: 100, ease: "power2.out" });\n')).toEqual([]);
  });
});

describe("출력", () => {
  const results = checkText("menu.js", 'import { TweenMax } from "gsap";\nTweenMax.to(".box", 1, { x: 100 });\n');

  it("사람용: 파일:줄:칸 + 요약 한 줄", () => {
    const out = formatText(results, summarize(results, 1));
    expect(out).toMatch(/^menu\.js:2:1 {2}정보 {2}.* → gsap {2}\[gsap-tweenmax-call\]$/m);
    expect(out.trim().split("\n").at(-1)).toBe("파일 1개 검사: 경고 0개 · 정보 2개");
    expect(formatText([], summarize([], 3))).toBe("✓ 파일 3개 검사, 문제 없음\n");
  });

  it("JSON: summary + results", () => {
    const json = JSON.parse(formatJson(results, summarize(results, 1)));
    expect(json.summary.files).toBe(1);
    expect(json.results[0]).toHaveProperty("line");
  });
});

describe("project: node_modules 찾기 (가짜 파일 시스템)", () => {
  const files: Record<string, string> = {
    "/app/node_modules/swiper/package.json": JSON.stringify({ version: "8.4.7" }),
    "/node_modules/gsap/package.json": JSON.stringify({ version: "3.12.5" }),
    "/app/node_modules/lenis/package.json": "{ 깨진 json",
  };
  const fs: ProjectFs<string> = {
    readText: async (p) => files[p],
    readDir: async () => [],
    join: (p, ...parts) => [p.replace(/\/$/, ""), ...parts].join("/"),
    parent: (p) => (p === "/" || p === "" ? undefined : p.slice(0, p.lastIndexOf("/")) || "/"),
  };

  it("위로 올라가며 찾기 (모노레포 끌어올림) · 깨진 package.json은 없는 걸로", async () => {
    expect(await installedVersions(fs, "/app/src")).toEqual({ swiper: "8.4.7", gsap: "3.12.5" });
  });

  it("설치 버전이 검사에 반영 (Swiper 8에선 v9 삭제 규칙 안 걸림)", async () => {
    const project = await loadProject(fs, "/app/src");
    const code = 'import Swiper from "swiper";\nnew Swiper(".x", { lazy: true });\n';
    const withV8 = checkText("a.js", code, project).filter((r) => r.code.includes("lazy"));
    const latest = checkText("a.js", code).filter((r) => r.code.includes("lazy"));
    expect(withV8).toEqual([]);
    expect(latest.length).toBeGreaterThan(0);
  });
});

describe("--format github (GitHub Actions)", () => {
  it("경고는 ::warning, 정보는 ::notice + 파일 · 줄 · 칸 · 제목", () => {
    const html = '<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>\n<script>$(".a").live("click", f);</script>';
    const results = checkText("src/a,b.html", html, {}, { resolveSrc: (src) => (src.includes("swiper@11") ? { lib: "swiper", version: "11.999.999" } : undefined), config: { baseline: { swiper: "14" }, rules: { "vulnerable-version": "off" } } });
    const out = formatGithub(results, summarize(results, 1)).split("\n");
    expect(out[0]).toMatch(/^::notice file=src\/a%2Cb\.html,line=1,col=14,endLine=1,endColumn=\d+,title=keydocs version-behind::불러오는 버전\(Swiper 11\.x\)이 keydocs\.json에 정한 14보다 낮습니다\./);
    expect(out[1]).toMatch(/^::warning file=src\/a%2Cb\.html,line=2,col=\d+,.*title=keydocs jquery-live::.*jQuery 1\.9에서 삭제됐습니다\. \(https:\/\/api\.jquery\.com\/live\/\)$/);
    expect(out.at(-2)).toContain("경고 1개 · 정보 1개");
  });

  it("메시지 속 % · 줄바꿈 이스케이프, 결과 없으면 요약만", () => {
    const r = [{ file: "a.js", line: 1, column: 1, endLine: 1, endColumn: 2, severity: "info" as const, code: "x", message: "100%\n둘째 줄" }];
    expect(formatGithub(r, summarize(r, 1)).split("\n")[0]).toBe("::notice file=a.js,line=1,col=1,endLine=1,endColumn=2,title=keydocs x::100%25%0A둘째 줄");
    expect(formatGithub([], summarize([], 2))).toBe("✓ 파일 2개 검사, 문제 없음\n");
  });
});

describe("사람용 출력: 같은 내용 묶기", () => {
  const code = 'import { TweenMax } from "gsap";\n';
  const results = Array.from({ length: 12 }, (_, i) => checkText(`f${i}.js`, code)).flat();
  const sum = summarize(results, 12);

  it("10곳 이상이면 곳 수 · 파일 수 · 예시 3곳", () => {
    const out = formatText(results, sum);
    expect(out).toMatch(/\[gsap-[\w-]+\] {2}12곳 · 파일 12개\n {4}f0\.js:1:\d+\n {4}f1\.js:1:\d+\n {4}f2\.js:1:\d+\n {4}외 9곳/);
    expect(out).toContain("--all");
    expect(out).not.toContain("f11.js");
  });

  it("--all이면 전부, 10곳 미만은 그대로", () => {
    expect(formatText(results, sum, {}, [], { all: true })).toContain("f11.js:1:");
    expect(formatText(results.slice(0, 9), sum)).not.toContain("곳 · 파일");
  });
});
