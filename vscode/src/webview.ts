// 웹 빌드 index.html → 사이드바 webview용 HTML. vscode 모듈을 안 써서 vitest로 검사해요
//
// - 상대 경로(./assets/…)를 확장 파일 주소(asWebviewUri)로: webview 문서 주소와 파일 주소가 달라서 그대로는 안 열려요
//   (<base>를 쓰면 history.replaceState가 다른 출처라 막혀서 경로만 바꿔요)
// - CSP: 확장 파일 스크립트·스타일·폰트만. 인라인 스크립트 없음 (크롬 확장과 같은 조건)
// - 저장값은 <meta name="keydocs-state">에 JSON으로 (lib/host.ts가 읽어요)

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function webviewHtml(html: string, opts: { root: string; cspSource: string; state: Record<string, unknown>; lang: "ko" | "en" }): string {
  const { root, cspSource, state, lang } = opts;
  const csp = [
    "default-src 'none'",
    `script-src ${cspSource}`,
    // React가 style 속성을 쓰고, Vite가 CSS 파일을 link로 넣어요
    `style-src ${cspSource} 'unsafe-inline'`,
    `font-src ${cspSource}`,
    `img-src ${cspSource} data:`,
  ].join("; ");
  const head = [
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    `<meta name="keydocs-lang" content="${lang}">`,
    `<meta name="keydocs-state" content="${escapeAttr(JSON.stringify(state))}">`,
  ].join("\n    ");
  return (
    html
      // 파비콘은 webview에서 안 써요
      .replace(/\s*<link rel="icon"[^>]*>/, "")
      .replace(/(src|href)="\.\//g, `$1="${root}/`)
      .replace(/<head>/, `<head>\n    ${head}`)
  );
}
