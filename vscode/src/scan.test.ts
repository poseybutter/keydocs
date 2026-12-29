import { afterEach, describe, expect, it } from "vitest";
import { analyze } from "./check";
import { setDiagLang } from "./messages";
import { indexFiles, updateIndex } from "./scan";
import { scriptSrcs, versionsFromIndex } from "./vendor";

const FILES: Record<string, string> = {
  "/w/shop/list.jsp": '<script src="${contextPath}/js/lib/jquery.min.js"></script><script src="/js/shop.js"></script>',
  "/w/event/index.html": '<script src="https://cdn.jsdelivr.net/npm/swiper@8/swiper-bundle.min.js"></script><script src="../js/event.js"></script>',
  "/w/js/lib/jquery.min.js": "/*! jQuery v1.12.4 | (c) jQuery Foundation */",
  "/w/js/shop.js": "",
  "/w/js/event.js": "",
  "/w/css/a.scss": "",
};

const setup = async () => {
  const read: string[] = [];
  const reader = async (p: string) => {
    read.push(p);
    return FILES[p];
  };
  return { read, reader, index: await indexFiles(Object.keys(FILES), reader, ["/w"]) };
};

afterEach(() => setDiagLang("ko"));

describe("프로젝트 버전 색인", () => {
  it("페이지와 라이브러리 파일만 읽고, 스크립트는 불러오는 페이지의 버전으로", async () => {
    const { read, index } = await setup();
    expect(read.sort()).toEqual(["/w/event/index.html", "/w/js/lib/jquery.min.js", "/w/shop/list.jsp"]);
    const v = versionsFromIndex(index);
    expect(v.versionsOf("/w/shop/list.jsp").jquery).toBe("1.12.4");
    expect(v.versionsOf("/w/js/shop.js").jquery).toBe("1.12.4");
    expect(v.versionsOf("/w/js/event.js").swiper).toBe("8.999.999");
  });

  it("저장 전 편집 중인 페이지는 지금 글자의 <script>로", async () => {
    const v = versionsFromIndex((await setup()).index);
    const live = scriptSrcs('<script src="https://cdn.jsdelivr.net/npm/swiper@11.1.0/swiper-bundle.min.js"></script>');
    expect(v.versionsOf("/w/event/index.html", live).swiper).toBe("11.1.0");
    expect(v.versionsOf("/w/new.jsp", live).swiper).toBe("11.1.0");
  });

  it("파일 하나가 바뀌면 그 파일만 다시 읽음, 지우면 빠짐", async () => {
    const { index } = await setup();
    const read: string[] = [];
    const next = await updateIndex(index, "/w/event/index.html", true, async (p) => {
      read.push(p);
      return '<script src="https://cdn.jsdelivr.net/npm/swiper@14/swiper-bundle.min.js"></script><script src="../js/event.js"></script>';
    });
    expect(read).toEqual(["/w/event/index.html"]);
    expect(versionsFromIndex(next).versionsOf("/w/js/event.js").swiper).toBe("14.999.999");
    const gone = await updateIndex(next, "/w/js/lib/jquery.min.js", false, async () => undefined);
    expect(versionsFromIndex(gone).versionsOf("/w/js/shop.js").jquery).toBeUndefined();
  });

  it("색인을 처음부터 만든 것과 하나씩 고친 것이 같은 결과", async () => {
    const { index, reader } = await setup();
    let step = await indexFiles([], reader, ["/w"]);
    for (const p of Object.keys(FILES)) step = await updateIndex(step, p, true, reader);
    const pick = (ix: typeof index) => Object.keys(FILES).map((p) => versionsFromIndex(ix).versionsOf(p));
    expect(pick(step)).toEqual(pick(index));
  });
});

describe("에디터에서 낮은 버전 알림", () => {
  const page = '<script src="https://cdn.jsdelivr.net/npm/swiper@8/swiper-bundle.min.js"></script>';
  const codes = (baseline: Record<string, string>) =>
    analyze(page, { lang: "js", markup: true }, {}, {
      resolveSrc: versionsFromIndex({ pages: [], scripts: [], vendors: [], roots: [] }).resolveSrc,
      config: { baseline, rules: {} },
      ownBaselineOnly: true,
    });

  it("기준을 정했을 때만 알리고, 영어 화면이면 영어로", () => {
    expect(codes({})).toEqual([]);
    setDiagLang("en");
    expect(codes({ swiper: "11" }).map((f) => f.message)).toEqual(["Loads Swiper 8.x, which is below your baseline v11"]);
  });

  it("메이저만 아는 버전은 8.x로 표시", () => {
    const found = analyze('new Swiper(".a", { autoplay: { delay: 1 }, swiperElementNodeName: "X" });', { lang: "js" }, { installed: { swiper: "8.999.999" } });
    for (const f of found) expect(f.message).not.toContain("999");
  });
});

describe("끼워 넣는 조각 페이지 (JSP include · PHP include)", () => {
  const JQ = (v: string) => `<script src="https://code.jquery.com/jquery-${v}.min.js"></script>`;
  const SITE: Record<string, string> = {
    // <script>는 head에, 화면 조각은 footer · banner에 나눠 둔 구조
    "/w/a/main.jsp": '<%@ include file="inc/head.jsp" %><jsp:include page="inc/footer.jsp" />',
    "/w/a/inc/head.jsp": JQ("3.7.1") + '<script src="/js/common.js"></script>',
    "/w/a/inc/footer.jsp": '<%@ include file="banner.jsp" %>',
    "/w/a/inc/banner.jsp": "<div></div>",
    // 이름이 같은 다른 사이트의 조각
    "/w/b/main.jsp": JQ("1.12.4") + '<%@ include file="inc/footer.jsp" %>',
    "/w/b/inc/footer.jsp": "<div></div>",
    "/w/c/index.php": `<?php include_once(__DIR__ . '/inc/head.php'); require "inc/foot.php"; ?>`,
    "/w/c/inc/head.php": JQ("2.2.4"),
    "/w/c/inc/foot.php": "<div></div>",
    // 아무도 안 끼워 넣지만 같은 폴더 페이지들이 쓰는 버전이 있음
    "/w/a/inc/alone.jsp": "<div></div>",
    // 공통 폴더에 같이 있는 외부 에디터의 옛 jQuery
    "/w/a/editor/lib/jquery-1.7.2.min.js": "",
    "/w/js/common.js": "",
  };
  const jquery = async (path: string) => versionsFromIndex(await indexFiles(Object.keys(SITE), async (p) => SITE[p], ["/w"])).versionsOf(path).jquery;

  it.each([
    ["/w/a/main.jsp", "3.7.1", "head 조각의 <script>"],
    ["/w/a/inc/footer.jsp", "3.7.1", "끼워 넣는 페이지가 가진 것"],
    ["/w/a/inc/banner.jsp", "3.7.1", "조각 안의 조각"],
    ["/w/b/inc/footer.jsp", "1.12.4", "이름이 같아도 가까운 쪽"],
    ["/w/c/index.php", "2.2.4", "PHP include"],
    ["/w/c/inc/foot.php", "2.2.4", "PHP require"],
    ["/w/a/inc/alone.jsp", "3.7.1", "외부 에디터 파일보다 근처 페이지"],
    ["/w/js/common.js", "3.7.1", "조각이 불러오는 스크립트"],
  ])("%s → jQuery %s (%s)", async (path, version) => expect(await jquery(path)).toBe(version));

  it("서로 끼워 넣어도 멈추지 않음", async () => {
    const loop: Record<string, string> = { "/w/x/a.jsp": '<%@ include file="b.jsp" %>', "/w/x/b.jsp": '<%@ include file="a.jsp" %>' + JQ("3.6.0") };
    const v = versionsFromIndex(await indexFiles(Object.keys(loop), async (p) => loop[p], ["/w"]));
    expect(v.versionsOf("/w/x/a.jsp").jquery).toBe("3.6.0");
  });
});
