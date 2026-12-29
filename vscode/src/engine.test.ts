import { beforeEach, describe, expect, it } from "vitest";
import { createEngine, type EngineHost } from "./engine";
import { applyEdits } from "./fix";
import { setDiagLang } from "./messages";

const ROOT = "C:/work/site";
const JQ = '<script src="https://code.jquery.com/jquery-1.12.4.min.js"></script>\n';
let files: Record<string, string>;
let reads: string[];

const host: EngineHost = {
  readText: async (p) => (reads.push(p), files[p]),
  readDir: async (p) => {
    const names = new Map<string, boolean>();
    for (const f of Object.keys(files)) if (f.startsWith(p + "/")) names.set(f.slice(p.length + 1).split("/")[0], f.slice(p.length + 1).includes("/"));
    return names.size ? [...names] : undefined;
  },
  listAll: async (root) => Object.keys(files).filter((f) => f.startsWith(root + "/") && !f.includes("node_modules")),
  listFiles: async (root) => Object.keys(files).filter((f) => f.startsWith(root + "/") && !f.includes("node_modules") && /\.(html|jsp|js)$/.test(f)),
};
const start = () => createEngine(host, [ROOT], "en");
const codes = async (e: ReturnType<typeof start>, path: string) => (await e.check(path, files[path])).findings.map((f) => f.code);

beforeEach(() => {
  reads = [];
  files = {
    [`${ROOT}/list.jsp`]: `${JQ}<%@ include file="/inc/foot.jsp" %>\n`,
    [`${ROOT}/inc/foot.jsp`]: '<script>\n  $(".a").live("click", f);\n  $(".b").bind("click", f);\n</script>\n',
  };
  return () => setDiagLang("ko");
});

describe("검사 엔진 (IntelliJ)", () => {
  it("끼워 넣는 페이지의 버전으로 검사하고, 버전이 바뀌면 결과도 바뀜", async () => {
    const e = start();
    const foot = `${ROOT}/inc/foot.jsp`;
    const first = await e.check(foot, files[foot]);
    expect(first.versions).toEqual(["jQuery 1.12.4"]);
    // 1.12에서 .bind()는 정상
    expect(first.findings.map((f) => f.message)).toEqual([expect.stringMatching(/^Removed in jQuery 1\.9/)]);

    files[`${ROOT}/list.jsp`] = files[`${ROOT}/list.jsp`].replace("1.12.4", "3.7.1");
    expect(await e.changed(`${ROOT}/list.jsp`, true)).toBe(true);
    expect(await codes(e, foot)).toEqual(["jquery-live", "jquery-bind"]);
  });

  it("저장 안 한 글자의 <script>가 우선", async () => {
    const text = files[`${ROOT}/list.jsp`].replace("1.12.4", "3.7.1") + '<script>$("a").bind("click", f)</script>';
    expect((await start().check(`${ROOT}/list.jsp`, text)).findings.map((f) => f.code)).toEqual(["jquery-bind"]);
  });

  it("고치기 · 무시 · 모두 고치기를 글자 자리로 돌려줌", async () => {
    files = {};
    const path = `${ROOT}/a.js`;
    const text = '$(".a").bind("click", f);\n$(".b").bind("click", f);\n';
    const { findings, fixAll } = await start().check(path, text);
    expect(findings[0].fixes.map((f) => f.title)).toEqual(["Replace with 'on'", "Fix all 2 of these in this file", "Ignore on this line"]);
    expect(applyEdits(text, findings[0].fixes[0].edits)).toBe('$(".a").on("click", f);\n$(".b").bind("click", f);\n');
    expect(applyEdits(text, findings[0].fixes[2].edits)).toBe("// keydocs-disable-next-line jquery-bind\n" + text);
    expect(applyEdits(text, fixAll)).toBe(text.replaceAll("bind", "on"));
  });

  it("npm install 뒤 새 버전을 다시 읽음", async () => {
    const card = `${ROOT}/src/Card.tsx`;
    const pkg = `${ROOT}/node_modules/react/package.json`;
    files[card] = "export function Card({ size }: P) {\n  return <b>{size}</b>;\n}\nCard.defaultProps = { size: 16 };\n";
    files[pkg] = '{"version":"18.3.1"}';
    const e = start();
    expect(await codes(e, card)).toEqual([]);
    files[pkg] = '{"version":"19.2.0"}';
    expect(await e.changed(`${ROOT}/package-lock.json`, true)).toBe(true);
    expect(await codes(e, card)).toEqual(["react-default-props"]);
  });

  it("규칙 끄기: 만들 keydocs.json을 돌려주고, 저장되면 적용", async () => {
    const e = start();
    files = { [`${ROOT}/a.js`]: '$(".a").bind("click", f);' };
    expect(await codes(e, `${ROOT}/a.js`)).toEqual(["jquery-bind"]);
    const off = await e.ruleOff(`${ROOT}/a.js`, "jquery-bind");
    expect(off.path).toBe(`${ROOT}/keydocs.json`);
    files[off.path] = off.text;
    expect(await e.changed(off.path, true)).toBe(true);
    expect(await codes(e, `${ROOT}/a.js`)).toEqual([]);
  });

  it("버전 올리기 계획: 폴더만, 먼저 고칠 글자까지", async () => {
    files = {
      [`${ROOT}/shop/a.jsp`]: `${JQ}<script>\r\n$(".a").size();\r\n</script>`,
      [`${ROOT}/intro/b.jsp`]: `${JQ}<script>$(".b").size();</script>`,
    };
    const all = await start().upgrade("jquery", "3.7.1", ROOT);
    expect(all.ready.map((r) => r.path)).toEqual([`${ROOT}/shop/a.jsp`, `${ROOT}/intro/b.jsp`]);
    const shop = await start().upgrade("jquery", "3.7.1", ROOT, `${ROOT}/shop`);
    expect(shop.markdown).toContain("# Upgrade plan: jQuery 3.7.1");
    expect(shop.ready).toEqual([{ path: `${ROOT}/shop/a.jsp`, before: `${JQ}<script>\n$(".a").size();\n</script>`, after: `${JQ}<script>\n$(".a").length;\n</script>`, count: 1 }]);
  });

  it("검사 안 하는 파일 · 상관없는 변경은 조용히, 색인은 한 번만", async () => {
    const e = start();
    expect(await e.check(`${ROOT}/a.md`, "$(x).bind(1)")).toEqual({ versions: [], findings: [], fixAll: [] });
    await codes(e, `${ROOT}/list.jsp`);
    const before = reads.filter((p) => p.endsWith("list.jsp")).length;
    await codes(e, `${ROOT}/inc/foot.jsp`);
    expect(reads.filter((p) => p.endsWith("list.jsp")).length).toBe(before);
    expect(await e.changed(`${ROOT}/readme.md`, true)).toBe(false);
  });
});
