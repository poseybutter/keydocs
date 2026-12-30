import { describe, expect, it } from "vitest";
import { basisFinder, basisText } from "./basis";
import type { Finding } from "./lint";
import { projectVersions, type Found } from "./vendor";

const texts: Record<string, string> = {
  "/w/inc/head.jsp": '<%@ page %>\n<script src="/js/lib/jquery.min.js"></script>\n',
  "/w/shop/list.jsp": '<%@ include file="/inc/head.jsp" %>\n<script src="/js/shop.js"></script>\n',
  "/w/new/list.html": '<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>\n  <script src="/js/other.js"></script>\n',
  "/w/js/shop.js": "$('.a').size();",
  "/w/js/other.js": "$('.a').size();",
};
const pages = projectVersions({
  texts: new Map(Object.entries(texts)),
  isMarkup: (p) => /\.(jsp|html)$/.test(p),
  vendors: new Map<string, Found | undefined>([["/w/js/lib/jquery.min.js", { lib: "jquery", version: "1.12.4" }]]),
  roots: ["/w"],
});
const f = (library: Finding["library"], version: string): Finding => ({ start: 0, end: 1, severity: "warning", code: "x", message: "", library, version });
const find = (path: string, project = {}) => basisFinder({ path, project, pages, readText: async (p) => texts[p] });

describe("지적의 근거 (버전을 찾은 곳)", () => {
  it("끼워 넣은 조각의 <script> 줄까지", async () => {
    const b = await find("/w/js/shop.js")(f("jquery", "1.12.4"));
    expect(b).toMatchObject({ file: "/w/inc/head.jsp", line: 2, column: 14, how: "script" });
    expect(basisText(b!)).toBe("여기서 불러오는 버전: jQuery 1.12.4");
  });

  it("그 버전을 불러오는 페이지를 가리킴", async () => {
    expect(await find("/w/js/other.js")(f("jquery", "3.7.1"))).toMatchObject({ file: "/w/new/list.html", line: 1 });
  });

  it("npm: 설치된 패키지 또는 package.json", async () => {
    const installed = { installed: { react: "19.2.0" }, sources: { react: { file: "/w/node_modules/react/package.json" } } };
    expect(basisText((await find("/w/a.tsx", installed)(f("react", "19.2.0")))!)).toBe("설치된 버전: React 19.2.0");
    const declared = { installed: { react: "19.999.999" }, sources: { react: { file: "/w/package.json", declared: true } } };
    expect(await find("/w/a.tsx", declared)(f("react", "19.999.999"))).toMatchObject({ file: "/w/package.json", how: "declared" });
  });

  it("버전을 모르면 근거도 없음", async () => {
    expect(await find("/w/js/shop.js")({ ...f("jquery", ""), version: undefined })).toBeUndefined();
    expect(await find("/w/js/shop.js")(f("gsap", "3.0.0"))).toBeUndefined();
  });
});
