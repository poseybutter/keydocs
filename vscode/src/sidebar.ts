// 왼쪽 사이드바 keydocs 패널 (Webview View). 웹 빌드(vscode/webview, `npm run build:webview`)를 띄우면
// main.tsx가 isVscode()를 보고 사이드바 전용 화면(src/sidebar/SidebarApp.tsx)을 그려요.
// 주고받는 메시지 모양은 src/lib/host.ts
import * as vscode from "vscode";
import type { EditorContext } from "../../src/lib/host";
import { webviewHtml } from "./webview";

export const SIDEBAR_VIEW = "keydocs.sidebar";

type FromWeb =
  | { type: "ready" }
  | { type: "save"; key: string; value: unknown }
  | { type: "insert"; id: string; text: string }
  | { type: "focusEditor" };

/** 저장 키 접두사 (웹 localStorage와 같은 이름) */
const PREFIX = "keydocs:";
/** 커서가 움직일 때마다 보내면 많아서 잠깐 모아서 */
const CONTEXT_DELAY = 150;

export function registerSidebar(
  context: vscode.ExtensionContext,
  opts: {
    /** 처음 열 때 기본값 (저장값이 없을 때만). 예: 에디터 기준 = 지금 에디터 */
    defaults: Record<string, unknown>;
    /** id 항목을 커서 위치에 넣기. 넣을 편집기가 없으면 false */
    insert: (id: string, text: string) => Promise<boolean>;
    /** 지금 편집기 상황 */
    editorContext: () => Promise<EditorContext>;
    /** 이 일이 생기면 편집기 상황을 다시 보냄 (버전을 새로 알게 됐을 때) */
    refreshOn: vscode.Event<void>[];
    /** 넣을 대상 편집기에 포커스 */
    focusEditor: () => void;
    /** 화면 언어 (설정 · VS Code 표시 언어) */
    lang: () => "ko" | "en";
  }
) {
  const root = vscode.Uri.joinPath(context.extensionUri, "webview");
  let view: vscode.WebviewView | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pushContext = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!view?.visible) return;
      view.webview.postMessage({ type: "context", ctx: await opts.editorContext() });
    }, CONTEXT_DELAY);
  };

  /** 지금 globalState 기준으로 HTML을 새로 만들어요 (저장값이 HTML 안 meta에 들어가서, 다시 그릴 때마다 최신으로) */
  const render = async (webview: vscode.Webview) => {
    const state: Record<string, unknown> = { ...opts.defaults };
    for (const key of context.globalState.keys()) {
      if (key.startsWith(PREFIX)) state[key] = context.globalState.get(key);
    }
    let html: string;
    try {
      html = new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(root, "index.html")));
    } catch {
      webview.html = "<p>keydocs: webview 빌드 없음 (npm run build:webview)</p>";
      return;
    }
    webview.html = webviewHtml(html, { root: webview.asWebviewUri(root).toString(), cspSource: webview.cspSource, state, lang: opts.lang() });
  };

  const provider: vscode.WebviewViewProvider = {
    async resolveWebviewView(v) {
      view = v;
      const { webview } = v;
      webview.options = { enableScripts: true, localResourceRoots: [root] };
      await render(webview);

      v.onDidDispose(() => (view = undefined));
      // 패널을 접었다 펴면 VS Code가 webview를 마지막 HTML로 처음부터 다시 그려요.
      // 처음 만든 HTML(옛 저장값) 그대로면 그사이 누른 즐겨찾기가 사라져 보여서, 접히는 순간 최신 저장값으로 갈아 둬요
      // (펼 때 바꾸면 옛 HTML로 한 번 그려진 뒤라 늦어요)
      v.onDidChangeVisibility(() => {
        if (v.visible) pushContext();
        else render(webview);
      });

      webview.onDidReceiveMessage(async (msg: FromWeb) => {
        if (msg.type === "ready") pushContext();
        else if (msg.type === "save" && msg.key.startsWith(PREFIX)) await context.globalState.update(msg.key, msg.value);
        else if (msg.type === "insert") webview.postMessage({ type: "inserted", ok: await opts.insert(msg.id, msg.text) });
        else if (msg.type === "focusEditor") opts.focusEditor();
      });
    },
  };

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(SIDEBAR_VIEW, provider),
    // 언어 설정을 바꾸면 화면을 새로 그려요
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (view && e.affectsConfiguration("keydocs.language")) void render(view.webview);
    }),
    vscode.window.onDidChangeActiveTextEditor(pushContext),
    ...opts.refreshOn.map((event) => event(pushContext)),
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (e.textEditor === vscode.window.activeTextEditor) pushContext();
    })
  );
}
