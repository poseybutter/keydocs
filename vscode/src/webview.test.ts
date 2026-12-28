import { describe, expect, it } from "vitest";
import { webviewHtml } from "./webview";

const BUILT = `<!DOCTYPE html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <script type="module" crossorigin src="./assets/index-abc.js"></script>
    <link rel="stylesheet" crossorigin href="./assets/index-abc.css">
  </head>
  <body><div id="root"></div></body>
</html>`;

const ROOT = "https://file+.vscode-resource.vscode-cdn.net/ext/webview";
const out = (state: Record<string, unknown> = {}) => webviewHtml(BUILT, { root: ROOT, cspSource: "https://*.vscode-cdn.net", state, lang: "en" });

describe("webviewHtml", () => {
  it("상대 경로를 확장 파일 주소로", () => {
    expect(out()).toContain(`src="${ROOT}/assets/index-abc.js"`);
    expect(out()).toContain(`href="${ROOT}/assets/index-abc.css"`);
    expect(out()).not.toContain('"./');
  });

  it("파비콘 빼기", () => {
    expect(out()).not.toContain("favicon");
  });

  it("CSP: 확장 파일 스크립트만 (인라인 · eval 없음)", () => {
    const csp = /Content-Security-Policy" content="([^"]+)"/.exec(out())?.[1] ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toMatch(/script-src https:\/\/\*\.vscode-cdn\.net(;|$)/);
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
  });

  it("저장값을 meta에 JSON으로 (따옴표 · 꺾쇠 이스케이프)", () => {
    const state = { "keydocs:favs": ['a"b', "<x>"], "keydocs:tool": "cursor" };
    const html = out(state);
    const raw = /name="keydocs-state" content="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(raw).not.toMatch(/[<>"]/);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const content = doc.querySelector<HTMLMetaElement>('meta[name="keydocs-state"]')?.content ?? "";
    expect(JSON.parse(content)).toEqual(state);
  });
});
