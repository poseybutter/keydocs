import { describe, expect, it } from "vitest";
import { a11yFindings } from "./a11y";
import { includedTexts, includePaths } from "./include";
import type { ProjectFs } from "./project";

const fsOf = (files: Record<string, string>): ProjectFs<string> => ({
  readText: async (at) => files[at],
  readDir: async () => undefined,
  join: (at, ...parts) => [at, ...parts].filter(Boolean).join("/"),
  parent: (at) => (at.includes("/") ? at.slice(0, at.lastIndexOf("/")) : undefined),
});

describe("JSP include", () => {
  it("경로 뽑기: 지시어 · jsp:include · c:import, JSP 주석 · 실행해야 아는 경로는 뺌", () => {
    const text = `<%@ include file="/a/ctrl.jsp" %> <jsp:include page="foot.jsp?x=1" flush="true"/>
      <c:import url='/b.jsp'/> <%-- <%@ include file="old.jsp" %> --%> <jsp:include page="\${path}/c.jsp"/>`;
    expect(includePaths(text)).toEqual(["/a/ctrl.jsp", "foot.jsp", "/b.jsp"]);
  });

  it("웹앱 루트 기준 경로 · 안에서 또 불러온 것 · 서로 부르는 파일", async () => {
    const fs = fsOf({
      "w/WebContent/inc/ctrl.jsp": '<%@ include file="btn.jsp" %>',
      "w/WebContent/inc/btn.jsp": '<button title="영상 일시정지"></button><%@ include file="ctrl.jsp" %>',
    });
    const page = '<video autoplay muted></video><%@ include file="/inc/ctrl.jsp" %>';
    const included = await includedTexts(fs, "w/WebContent/main/visual", page);
    expect(included).toHaveLength(2);
    expect(a11yFindings(page, "", included)).toEqual([]);
    expect(a11yFindings(page, "")).toHaveLength(1);
  });

  it("불러온 파일에 정지 수단이 없으면 그대로 알림", async () => {
    const page = '<video autoplay muted></video><jsp:include page="foot.jsp"/>';
    const included = await includedTexts(fsOf({ "w/foot.jsp": "<p>footer</p>" }), "w", page);
    expect(a11yFindings(page, "", included)).toHaveLength(1);
  });
});
