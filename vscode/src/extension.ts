// 한국어로 검색해서 넣기 (Ctrl+Alt+/ / ⌘⌥/, Ctrl+Alt+K는 Claude Code가 써서 피함). 검색·표시는 pick.ts(웹 앱 search.ts 그대로), 여기선 VS Code 화면만
// + 옵션 객체 안 자동완성 · Hover (new Swiper(".x", { au| })). 판단은 context.ts · complete.ts
import * as vscode from "vscode";
import type { Os } from "../../src/types/item";
import { entryDetail, entryDocs, entrySnippet, optionAt, optionCompletions } from "./complete";
import { findPicks, type EditorTool, type Pick } from "./pick";

// @types/node 없이 OS만 알면 돼서 필요한 것만 선언 (확장은 Node에서 돌아요)
declare const process: { platform: string };
const OS: Os = process.platform === "darwin" ? "mac" : "win";
// Cursor의 product.json nameLong이 "Cursor" (VS Code는 "Visual Studio Code")
const TOOL: EditorTool = /cursor/i.test(vscode.env.appName) ? "cursor" : "vscode";

type Item = vscode.QuickPickItem & { pick: Pick };

async function run(editor: vscode.TextEditor | undefined, pick: Pick) {
  const { action } = pick;
  if (action.type === "info") {
    const DOCS = "공식 문서";
    const choice = await vscode.window.showInformationMessage(action.message, ...(action.url ? [DOCS] : []));
    if (choice === DOCS && action.url) vscode.env.openExternal(vscode.Uri.parse(action.url));
    return;
  }
  if (!editor) return;
  // text도 SnippetString으로 넣으면 들여쓰기 맞춤 · 여러 커서가 snippet과 똑같이 동작해요
  const snippet = action.type === "snippet" ? new vscode.SnippetString(action.code) : new vscode.SnippetString().appendText(action.text);
  editor.insertSnippet(snippet);
}

/** 옵션 객체 자동완성 · Hover를 켜는 파일. package.json activationEvents와 같이 바꿔요 */
const LANGUAGES = ["javascript", "typescript", "javascriptreact", "typescriptreact", "html", "vue", "svelte"];
/** HTML 글자의 따옴표(it's)가 문자열로 읽히지 않게 이 파일들은 마지막 <script부터 읽어요 */
const SCRIPT_IN_MARKUP = new Set(["html", "vue", "svelte"]);

function textBefore(doc: vscode.TextDocument, pos: vscode.Position): string {
  const text = doc.getText(new vscode.Range(new vscode.Position(0, 0), pos));
  if (!SCRIPT_IN_MARKUP.has(doc.languageId)) return text;
  const at = text.lastIndexOf("<script");
  const script = at < 0 ? "" : text.slice(text.indexOf(">", at) + 1);
  return script.includes("</script") ? "" : script;
}

const completionProvider: vscode.CompletionItemProvider = {
  provideCompletionItems(doc, pos) {
    return optionCompletions(textBefore(doc, pos)).map((e) => {
      const item = new vscode.CompletionItem({ label: e.key, description: e.item.title }, vscode.CompletionItemKind.Property);
      item.insertText = new vscode.SnippetString(entrySnippet(e));
      item.detail = entryDetail(e);
      item.documentation = new vscode.MarkdownString(entryDocs(e, OS));
      return item;
    });
  },
};

const hoverProvider: vscode.HoverProvider = {
  provideHover(doc, pos) {
    const range = doc.getWordRangeAtPosition(pos, /[A-Za-z_$][\w$]*/);
    if (!range) return;
    // 키 이름일 때만 (뒤에 콜론). 값 자리의 같은 이름엔 안 띄워요
    if (!/^\s*:/.test(doc.lineAt(range.end.line).text.slice(range.end.character))) return;
    const e = optionAt(textBefore(doc, range.start), doc.getText(range));
    return e && new vscode.Hover(new vscode.MarkdownString(entryDocs(e, OS)), range);
  },
};

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(LANGUAGES, completionProvider),
    vscode.languages.registerHoverProvider(LANGUAGES, hoverProvider),
    vscode.commands.registerCommand("keydocs.search", () => {
      const editor = vscode.window.activeTextEditor;
      const qp = vscode.window.createQuickPick<Item>();
      qp.placeholder = "한국어로 검색 (예: 자동재생, 간격, 말줄임)";
      qp.matchOnDetail = false;

      const update = (q: string) => {
        // VS Code 기본 거르기는 label(영어) 기준이라 한국어 입력이면 다 숨어요 → 우리가 거른 건 alwaysShow
        qp.items = findPicks(q, OS, { tool: TOOL, languageId: editor?.document.languageId }).map((pick) => ({
          label: pick.label,
          description: pick.description,
          detail: pick.detail,
          alwaysShow: true,
          pick,
        }));
      };
      update("");
      qp.onDidChangeValue(update);
      qp.onDidAccept(() => {
        const picked = qp.selectedItems[0];
        qp.hide();
        if (picked) run(editor, picked.pick);
      });
      qp.onDidHide(() => qp.dispose());
      qp.show();
    })
  );
}

export function deactivate() {}
