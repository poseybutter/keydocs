import { describe, expect, it } from "vitest";
import { analyze, langOf } from "./check";
import { fixText } from "./fix";
import { indexFiles } from "./scan";
import { mixedWithout, usesLabel, type Mixed } from "./mixed";
import { versionsFromIndex } from "./vendor";

const jq = (v: string) => `<script src="https://code.jquery.com/jquery-${v}.min.js"></script>`;
const COMMON = '<script src="/js/common.js"></script>';

async function check(files: Record<string, string>, path: string, installed = {}) {
  const v = versionsFromIndex(await indexFiles(Object.keys(files), async (p) => files[p], ["/w"]));
  const mixed = mixedWithout(v.mixedOf(path), installed);
  const run = (text: string) => analyze(text, langOf(path)!, { installed: { ...v.versionsOf(path), ...installed } }, { mixed });
  return { mixed, found: run(files[path]), fixed: fixText(files[path], run).text };
}
const site = (js: string, ...versions: string[]) => ({
  "/w/js/common.js": js,
  ...Object.fromEntries(versions.map((v, i) => [`/w/p${i}.html`, jq(v) + COMMON])),
});
const shown = (list: { code: string; severity: string; message: string }[]) => list.map((f) => `${f.severity} ${f.code}${f.message.includes(" · jQuery") ? f.message.slice(f.message.indexOf(" · jQuery")) : ""}`);

describe("버전이 다른 페이지들이 같이 쓰는 공통 JS", () => {
  it("일부 버전에서만 고장 나는 코드를 어느 페이지인지와 함께 알림", async () => {
    const { mixed, found } = await check(site("const n = $(\".a\").size();", "1.7.2", "3.7.1", "3.7.1"), "/w/js/common.js");
    expect(mixed.jquery).toEqual([
      { version: "1.7.2", pages: 1, example: "/w/p0.html" },
      { version: "3.7.1", pages: 2, example: "/w/p1.html" },
    ]);
    expect(usesLabel(mixed.jquery!)).toBe("1.7.2 / 3.7.1");
    expect(shown(found)).toEqual(["warning jquery-size · jQuery 3.7.1 페이지 2곳에서 문제 (이 파일을 쓰는 3곳 중, 예: p1.html)"]);
  });

  it("새 버전에서만 deprecated인 건 안 알림, 모든 버전에서 고장이면 페이지 안내 없음", async () => {
    const { found } = await check(site('$(".a").bind("click", f);\n$(".b").live("click", f);', "1.12.4", "3.7.1"), "/w/js/common.js");
    expect(shown(found)).toEqual(["warning jquery-live"]);
  });

  it("버전이 모두 같으면 예전과 똑같음", async () => {
    const { mixed, found } = await check(site('$(".a").bind("click", f);', "3.7.1", "3.7.1"), "/w/js/common.js");
    expect(mixed).toEqual({});
    expect(shown(found)).toEqual(["info jquery-bind"]);
  });

  it("가장 낮은 버전에서 안 되는 수정은 안 함", async () => {
    const js = '$(".a").find("b").andSelf();\n$(".a").size();';
    // .addBack()은 1.8부터
    expect((await check(site(js, "1.7.2", "3.7.1"), "/w/js/common.js")).fixed).toBe('$(".a").find("b").andSelf();\n$(".a").length;');
    expect((await check(site(js, "1.12.4", "3.7.1"), "/w/js/common.js")).fixed).toBe('$(".a").find("b").addBack();\n$(".a").length;');
  });

  it("node_modules에 깔려 있으면 그 버전 하나로", async () => {
    expect((await check(site('$(".a").size();', "1.12.4", "3.7.1"), "/w/js/common.js", { jquery: "3.7.1" })).mixed).toEqual({});
  });

  it("라이브러리가 둘 다 섞여도 따로따로", async () => {
    const sw = (v: string) => `<script src="https://cdn.jsdelivr.net/npm/swiper@${v}/swiper-bundle.min.js"></script>`;
    const files = {
      "/w/js/common.js": '$(".a").size();\nnew Swiper(".s", { rewind: true });',
      "/w/a.html": jq("1.12.4") + sw("6.8.4") + COMMON,
      "/w/b.html": jq("3.7.1") + sw("11.0.0") + COMMON,
    };
    const { found } = await check(files, "/w/js/common.js");
    expect(found.map((f) => [f.code, /(jQuery|Swiper) [\d.]+ 페이지 1곳/.exec(f.message)?.[0]])).toEqual([
      ["jquery-size", "jQuery 3.7.1 페이지 1곳"],
      ["version", "Swiper 6.8.4 페이지 1곳"],
    ]);
  });
});

describe("끼워 넣는 조각", () => {
  const INC = '<%@ include file="/inc/foot.jsp" %>';
  const FOOT = '<script>$(".a").size();</script>';

  it("끼워 넣는 완성된 페이지들의 버전으로 (조각이 또 조각 안에 있어도)", async () => {
    const files = {
      "/w/inc/foot.jsp": FOOT,
      "/w/inc/wrap.jsp": INC,
      "/w/old.jsp": jq("1.12.4") + INC,
      "/w/new.jsp": jq("3.7.1") + '<%@ include file="/inc/wrap.jsp" %>',
    };
    const { mixed, found } = await check(files, "/w/inc/foot.jsp");
    expect(mixed.jquery?.map((u) => u.example)).toEqual(["/w/old.jsp", "/w/new.jsp"]);
    expect(shown(found)).toEqual(["warning jquery-size · jQuery 3.7.1 페이지 1곳에서 문제 (이 파일을 쓰는 2곳 중, 예: new.jsp)"]);
  });

  it("완성된 페이지 자신은 섞일 일이 없음, 서로 끼워 넣어도 안 멈춤", async () => {
    const files = { "/w/a.jsp": jq("1.12.4") + INC, "/w/b.jsp": jq("3.7.1") + INC, "/w/inc/foot.jsp": FOOT + '<%@ include file="/a.jsp" %>' };
    expect((await check(files, "/w/b.jsp")).mixed).toEqual({});
    expect((await check(files, "/w/inc/foot.jsp")).mixed as Mixed).toBeDefined();
  });
});
