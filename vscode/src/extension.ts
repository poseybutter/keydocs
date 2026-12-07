// 한국어로 검색해서 넣기 (Ctrl+Alt+/ / ⌘⌥/, Ctrl+Alt+K는 Claude Code가 써서 피함). 검색·표시는 pick.ts(웹 앱 search.ts 그대로), 여기선 VS Code 화면만
import * as vscode from "vscode";
import type { Os } from "../../src/types/item";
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

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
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
