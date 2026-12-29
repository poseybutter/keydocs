import { describe, expect, it } from "vitest";
import { emptyConfig } from "./config";
import { indexFiles } from "./scan";
import { planUpgrade, prepare } from "./upgrade";
import { sortSources, upgradeFiles } from "./upgradeFiles";
import { versionsFromIndex } from "./vendor";

const page = (v: string, more = "") => `<script src="https://code.jquery.com/jquery-${v}.min.js"></script><script src="/js/common.js"></script>${more}`;
const FILES: Record<string, string> = {
  "/w/shop/list.jsp": page("1.12.4", '<script>$(".a").size();</script>'),
  "/w/intro/index.jsp": page("1.7.2", '<script>$(".b").size();</script>'),
  "/w/js/common.js": '$(".a").find("b").andSelf();\n$(".a").size();',
  "/w/js/alone.js": '$(".a").size();',
  "/w/js/jquery-1.12.4.js": "/*! jQuery v1.12.4 */",
  "/w/js/owl.carousel.min.js": "/*! Owl Carousel v2.2.1 */a.fn.o=function(){return b.find(c).andSelf()}",
  "/w/js/jquery-ui.js": "(function ($) { $.fn.ui = function () { return $(this).find('a').andSelf(); }; })(jQuery);",
  "/w/js/jquery-1.12.4.min.js": "/*! jQuery v1.12.4 */a.fn=1;b(c).load(function(){})",
  "/w/js/jquery.slider.js": "(function ($) { $.fn.slider = function () { return $(this).children().size(); }; })(jQuery);",
};

async function collect(scope?: string, installed?: Record<string, string>) {
  const versions = versionsFromIndex(await indexFiles(Object.keys(FILES), async (p) => FILES[p], ["/w"]));
  return upgradeFiles("jquery", {
    ...sortSources(new Map(Object.entries(FILES))),
    versions,
    projectOf: async () => ({ installed }),
    configOf: async () => emptyConfig(),
    inScope: (p) => !scope || p.startsWith(scope),
    shown: (p) => p.slice(3),
  });
}
const find = async (path: string, scope?: string) => (await collect(scope)).find((f) => f.path === path)!.file;
const phases = async (path: string, scope?: string) => planUpgrade([await find(path, scope)], "jquery", "3.7.1").items.map((i) => `${i.phase} ${i.code}`);

describe("버전 올리기: 파일 고르기", () => {
  it("전체를 올리면 페이지가 불러오는 버전 전부, 라이브러리 원본은 빼고 플러그인은 외부로", async () => {
    const all = await collect();
    expect(all.map((f) => f.path).filter((p) => /jquery-1/.test(p))).toEqual([]);
    expect((await find("/w/js/common.js")).current.sort()).toEqual(["1.12.4", "1.7.2"]);
    expect(all.filter((f) => f.file.external).map((f) => f.path)).toEqual(expect.arrayContaining(["/w/js/jquery.slider.js", "/w/js/owl.carousel.min.js", "/w/js/jquery-ui.js"]));
    // 올리는 라이브러리 위에서 도는 플러그인도 빠지지 않음
    const items = planUpgrade(all.map((f) => f.file), "jquery", "3.7.1").items.filter((i) => i.external);
    expect(items.map((i) => i.file).sort()).toEqual(["js/jquery-ui.js", "js/jquery.slider.js", "js/owl.carousel.min.js"]);
  });

  it("폴더만 올리면 그 폴더 페이지가 쓰는 파일만", async () => {
    expect((await collect("/w/shop/")).map((f) => f.path)).toEqual(["/w/shop/list.jsp", "/w/js/common.js"]);
  });

  it("안 올리는 페이지에서 안 되는 수정은 먼저 고치기에 안 넣음", async () => {
    const shared = await find("/w/js/common.js", "/w/shop/");
    expect(shared).toMatchObject({ current: ["1.12.4"], keep: ["1.7.2"], shared: true });
    // .addBack()은 1.8부터라 1.7.2를 쓰는 intro가 깨짐. .length는 어디서나 됨
    expect(await phases("/w/js/common.js", "/w/shop/")).toEqual(["together jquery-and-self", "before jquery-size"]);
    expect(prepare(shared, "jquery", "3.7.1").text).toBe('$(".a").find("b").andSelf();\n$(".a").length;');
  });

  it("node_modules에 있으면 그 버전 하나", async () => {
    expect((await collect(undefined, { jquery: "2.2.4" })).every((f) => f.file.current.join() === "2.2.4")).toBe(true);
  });
});
