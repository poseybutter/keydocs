import * as vscode from "vscode";
import type { EditorContext } from "../../src/lib/host";
import { webviewHtml } from "./webview";

export const SIDEBAR_VIEW = "keydocs.sidebar";

type FromWeb =
  | { type: "ready" }
  | { type: "save"; key: string; value: unknown }
  | { type: "insert"; id: string; text: string }
  | { type: "focusEditor" };

const PREFIX = "keydocs:";
const CONTEXT_DELAY = 150;

export function registerSidebar(
  context: vscode.ExtensionContext,
  opts: {
    defaults: Record<string, unknown>;
    insert: (id: string, text: string) => Promise<boolean>;
    editorContext: () => Promise<EditorContext>;
    refreshOn: vscode.Event<void>[];
    focusEditor: () => void;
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
      // 다시 펼치면 마지막 HTML로 그려짐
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
