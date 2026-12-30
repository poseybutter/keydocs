// 웹 빌드 HTML → webview용 HTML. <base>는 history.replaceState 오류로 사용 금지

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function webviewHtml(html: string, opts: { root: string; cspSource: string; state: Record<string, unknown>; lang: "ko" | "en" }): string {
  const { root, cspSource, state, lang } = opts;
  const csp = [
    "default-src 'none'",
    `script-src ${cspSource}`,
    // React style 속성에 필요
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
      .replace(/\s*<link rel="icon"[^>]*>/, "")
      .replace(/(src|href)="\.\//g, `$1="${root}/`)
      .replace(/<head>/, `<head>\n    ${head}`)
  );
}
