import { describe, expect, it } from "vitest";
import { ADVISORIES, vulnerabilitiesOf } from "../../src/lib/advisories";
import { checkText } from "./check";
import { versionFromName } from "./vendor";

const page = (html: string, file = "a.html") => checkText(file, html, {}, { resolveSrc: versionFromName });
const cdn = (v: string) => `<script src="https://cdn.jsdelivr.net/npm/swiper@${v}/swiper-bundle.min.js"></script>`;
const codes = (r: { code: string }[]) => r.map((x) => x.code);

describe("vulnerabilitiesOf", () => {
  it("다른 취약점에 걸리지 않는 버전을 안내", () => {
    expect(vulnerabilitiesOf("swiper", "6.4.0")?.safe).toBe("12.1.2");
    expect(vulnerabilitiesOf("jquery", "1.12.4")?.safe).toBe("3.5.0");
    expect(vulnerabilitiesOf("gsap", "2.1.3")?.safe).toBe("3.6.0");
    expect(vulnerabilitiesOf("swiper", "12.1.2")).toBeUndefined();
    expect(vulnerabilitiesOf("lenis", "1.0.0")).toBeUndefined();
  });

  it("모든 기록의 범위는 앞 버전이 더 낮음", () => {
    for (const a of ADVISORIES) for (const [from, fixed] of a.ranges) expect(vulnerabilitiesOf(a.library as "swiper", from!)?.advisories.length, `${a.id} ${from} ${fixed}`).toBeGreaterThan(0);
  });
});

describe("vulnerable-version", () => {
  it("심각은 경고, 보통은 정보, 원문 링크", () => {
    const [swiper] = page(cdn("11.0.5"));
    expect(swiper).toMatchObject({ code: "vulnerable-version", severity: "warning", docsUrl: "https://github.com/advisories/GHSA-hmx5-qpq5-p643" });
    expect(swiper.message).toBe("Swiper 11.0.5에는 알려진 보안 취약점이 1건 있습니다(프로토타입 오염). 12.1.2 이상으로 올리세요.");
    const [jquery] = page('<script src="/js/jquery-1.12.4.min.js"></script>');
    expect(jquery).toMatchObject({ code: "vulnerable-version", severity: "info" });
    expect(jquery.message).toContain("3.5.0 이상");
  });

  it("CDN 버전 범위는 마지막 버전 기준", () => {
    expect(codes(page(cdn("11")))).toEqual(["vulnerable-version"]);
    expect(codes(page(cdn("12")))).not.toContain("vulnerable-version");
    expect(codes(page(cdn("12.1")))).not.toContain("vulnerable-version");
    expect(codes(page(cdn("12.0")))).toContain("vulnerable-version");
    expect(codes(page('<script src="/js/jquery-1.9.js"></script>'))).toContain("vulnerable-version");
  });

  it("주석 처리된 script 제외", () => {
    expect(page(`<!-- ${cdn("11")} -->\n<%-- ${cdn("11")} --%>`, "a.jsp")).toEqual([]);
    expect(page(`<!--[if lt IE 9]><script src="/js/jquery-1.12.4.min.js"></script><![endif]-->`)).toEqual([]);
  });

  it("CDN import, importmap", () => {
    const url = "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.mjs";
    expect(codes(checkText("a.js", `import Swiper from "${url}";`))).toEqual(["vulnerable-version"]);
    expect(codes(checkText("a.js", `// import Swiper from "${url}";`))).toEqual([]);
    expect(codes(page(`<script type="importmap">{ "imports": { "swiper": "${url}" } }</script>`))).toEqual(["vulnerable-version"]);
    expect(checkText("a.js", 'import Swiper from "swiper";', { installed: { swiper: "11.0.0" } })).toEqual([]);
  });

  it("규칙 끄기", () => {
    expect(codes(checkText("a.html", cdn("11"), {}, { resolveSrc: versionFromName, config: { baseline: {}, rules: { "vulnerable-version": "off" } } }))).not.toContain("vulnerable-version");
  });
});
