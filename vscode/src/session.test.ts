import { describe, expect, it } from "vitest";
import { projectLibs, sessionContext } from "./session";
import { vulnerabilitiesOf } from "../../src/lib/advisories";
import type { ProjectIndex } from "./vendor";

const page = (path: string, ...srcs: string[]): [string, string[]] => [path, srcs];
const ix = (pages: [string, string[]][], vendors: ProjectIndex["vendors"] = []): ProjectIndex => ({ pages, scripts: [], vendors, roots: ["/p"] });
const SW = (v: string) => `https://cdn.jsdelivr.net/npm/swiper@${v}/swiper-bundle.min.js`;
const JQ = (v: string) => `https://code.jquery.com/jquery-${v}.min.js`;

describe("projectLibs: 프로젝트에서 찾은 버전", () => {
  it("페이지에서 불러오는 버전 + 페이지 수", () => {
    const libs = projectLibs(ix([page("/p/a.html", SW("14.2.0"), JQ("3.7.1")), page("/p/b.html", SW("14.2.0"))]));
    expect(libs).toEqual([
      { lib: "jquery", version: "3.7.1", where: "<script src> 1개 페이지" },
      { lib: "swiper", version: "14.2.0", where: "<script src> 2개 페이지" },
    ]);
  });

  it("섞여 있으면 다른 버전도 (예: Swiper 12.1.3 · 14.2.0 반반)", () => {
    const libs = projectLibs(ix([page("/p/a.html", SW("12.1.3")), page("/p/b.html", SW("14.2.0"))]));
    expect(libs[0].others).toHaveLength(1);
  });

  it("node_modules가 있으면 그게 우선, React · Sass는 npm만", () => {
    const libs = projectLibs(ix([]), { swiper: "14.5.0", react: "19.2.0" });
    expect(libs).toEqual([
      { lib: "swiper", version: "14.5.0", where: "node_modules" },
      { lib: "react", version: "19.2.0", where: "node_modules" },
    ]);
  });

  it("라이브러리 파일만 있으면", () => {
    const libs = projectLibs(ix([], [["/p/js/jquery-1.12.4.min.js", { lib: "jquery", version: "1.12.4" }]]));
    expect(libs).toEqual([{ lib: "jquery", version: "1.12.4", where: "라이브러리 파일" }]);
  });
});

describe("sessionContext: 에이전트에게 줄 글", () => {
  it("찾은 게 없으면 빈 글자 (프론트엔드 프로젝트가 아니면 조용히)", () => {
    expect(sessionContext([])).toBe("");
  });

  it("버전 · 근거 · 지킬 것 · 그 버전에서 쓰지 말 것", () => {
    const text = sessionContext([{ lib: "swiper", version: "14.2.0", where: "<script src> 3개 페이지" }]);
    expect(text).toContain("- Swiper 14.2.0 (<script src> 3개 페이지)");
    expect(text).toContain("CDN 주소의 버전은 위 버전 그대로");
    expect(text).toContain("Swiper 14.2.0에서 쓰지 말 것");
    expect(text).toContain("loopedSlides");
    expect(text).not.toContain("페이지마다 다름");
  });

  it("섞여 있으면 하나를 고르지 않고 '페이지마다 다름' + 고치는 페이지 버전 따르기", () => {
    const text = sessionContext([{ lib: "swiper", version: "12.1.3", where: "<script src> 6개 페이지", others: [["14.2.0", 6]] }]);
    expect(text).toContain("- Swiper: 페이지마다 다름 (12.1.3 6개 페이지 · 14.2.0 6개 페이지)");
    expect(text).toContain("고치는 페이지가 불러오는 버전을 따르기");
  });

  it("버전이 많으면 많은 순 3개 + 외 N개", () => {
    const text = sessionContext([{ lib: "jquery", version: "2.2.4", where: "<script src> 225개 페이지", others: [["1.7.2", 11], ["1.8.3", 13], ["1.12.3", 18], ["1.9.1", 1]] }]);
    expect(text).toContain("(2.2.4 225개 페이지 · 1.12.3 18개 페이지 · 1.8.3 13개 페이지 외 2개 버전)");
  });

  it("keydocs.json 기준 버전 · 메이저만(11.x) 표시 · 길이 제한", () => {
    const text = sessionContext([{ lib: "swiper", version: "11.999.999", where: "<script src> 1개 페이지" }], { baseline: { swiper: "14" }, rules: {} });
    expect(text).toContain("Swiper 11.x");
    expect(text).toContain("- 기준 버전 (keydocs.json): Swiper 14");
    expect(text.length).toBeLessThan(10000);
  });

  it("취약한 버전과 안전한 버전, 안전한 버전이면 조용히", () => {
    const text = sessionContext([{ lib: "swiper", version: "11.0.5", where: "<script src> 3개 페이지", others: [["6.8.4", 1]] }]);
    expect(text).toContain("- Swiper 6.8.4: 알려진 보안 취약점 1건. 12.1.2부터 수정됨");
    expect(text).toContain("- Swiper 11.0.5: 알려진 보안 취약점 1건. 12.1.2부터 수정됨");
    expect(text).toContain("사용자에게 알리기");
    expect(sessionContext([{ lib: "swiper", version: "14.2.0", where: "라이브러리 파일" }])).not.toContain("보안 취약점이 있는 버전");
  });

  it("없는 라이브러리는 취약하지 않은 버전으로 안내", () => {
    const text = sessionContext([{ lib: "jquery", version: "3.7.1", where: "라이브러리 파일" }]);
    const added = /새로 추가할 때의 버전: ([^.]+(?:\.\d+)*.*?)\. 기억/.exec(text)![1];
    expect(added).toMatch(/^GSAP [\d.]+, Swiper [\d.]+, Lenis [\d.]+$/);
    for (const [, name, v] of added.matchAll(/(\w+) ([\d.]+)/g)) expect(vulnerabilitiesOf(name.toLowerCase() as "swiper", v), name).toBeUndefined();
    expect(text).toContain("정지 버튼을 같이 만들기");
  });
});
