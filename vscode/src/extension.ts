// 한국어로 검색해서 넣기 (Ctrl+Alt+/ / ⌘⌥/, Ctrl+Alt+K는 Claude Code가 써서 피함). 검색·표시는 pick.ts(웹 앱 search.ts 그대로), 여기선 VS Code 화면만
// + 옵션 객체 안 자동완성 · Hover (new Swiper(".x", { au| })), 접두어 뼈대 스니펫(sw-init). 판단은 context.ts · complete.ts
import * as vscode from "vscode";
import type { Os, SnippetItem } from "../../src/types/item";
import { categories } from "../../src/data/categories";
import { plainCode } from "../../src/lib/snippet";
import { versionLabel } from "../../src/lib/version";
import { entryDetail, entryDocs, entrySnippet, objectStops, optionAt, optionCompletions, prefixSnippets } from "./complete";
import { openBrackets } from "./context";
import { findPicks, snippetCode, type EditorTool, type Pick } from "./pick";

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
  if ((await editor.insertSnippet(snippet)) && action.type === "snippet") suggestOptions(objectStops(action.code));
}

/** 자동완성 · Hover를 켜는 파일. package.json activationEvents와 같이 바꿔요 */
const LANGUAGES = ["javascript", "typescript", "javascriptreact", "typescriptreact", "html", "vue", "svelte", "scss"];
/** HTML 글자의 따옴표(it's)가 문자열로 읽히지 않게 이 파일들은 마지막 <script부터 읽어요 */
const SCRIPT_IN_MARKUP = new Set(["html", "vue", "svelte"]);

/** 커서 앞 스크립트 글자. 마크업 파일에서 <script> 밖이면 undefined */
function textBefore(doc: vscode.TextDocument, pos: vscode.Position): string | undefined {
  const text = doc.getText(new vscode.Range(new vscode.Position(0, 0), pos));
  if (!SCRIPT_IN_MARKUP.has(doc.languageId)) return text;
  const at = text.lastIndexOf("<script");
  if (at < 0) return undefined;
  const script = text.slice(text.indexOf(">", at) + 1);
  return script.includes("</script") ? undefined : script;
}

const libLabel = (s: SnippetItem) =>
  [categories.find((c) => c.id === s.category)?.label, s.library && `v${versionLabel(s.library.versionRange)}`].filter(Boolean).join(" ");

/** 접두어 스니펫 목록. sw-in처럼 - 가 섞여도 거르기 되게 바꿀 범위를 직접 정해요 (JS 단어 규칙엔 - 가 없어서) */
function snippetItems(doc: vscode.TextDocument, pos: vscode.Position, lang: "js" | "html" | "scss"): vscode.CompletionItem[] {
  const typed = /[\w-]*$/.exec(doc.lineAt(pos.line).text.slice(0, pos.character))?.[0] ?? "";
  const range = new vscode.Range(pos.translate(0, -typed.length), pos);
  return prefixSnippets(lang).map((s) => {
    const item = new vscode.CompletionItem({ label: s.prefix!, description: s.title }, vscode.CompletionItemKind.Snippet);
    item.insertText = new vscode.SnippetString(snippetCode(s.code));
    item.range = range;
    item.detail = libLabel(s);
    item.documentation = new vscode.MarkdownString().appendCodeblock(plainCode(s.code), s.lang);
    // 넣은 뒤 옵션 객체 안 자리에 닿으면 옵션 목록 띄우기
    const stops = objectStops(s.code);
    if (stops) item.command = { command: SUGGEST_OPTIONS, title: "옵션 목록 띄우기", arguments: [stops] };
    return item;
  });
}

const completionProvider: vscode.CompletionItemProvider = {
  provideCompletionItems(doc, pos) {
    if (doc.languageId === "scss") return snippetItems(doc, pos, "scss");
    const text = textBefore(doc, pos);
    if (text === undefined) return snippetItems(doc, pos, "html");
    const options = optionCompletions(text);
    if (options.length === 0) {
      // 문자열 · 주석 안이면 아무것도 안 줘요
      return openBrackets(text) ? snippetItems(doc, pos, "js") : undefined;
    }
    return options.map((e) => {
      const item = new vscode.CompletionItem({ label: e.key, description: e.item.title }, vscode.CompletionItemKind.Property);
      item.insertText = new vscode.SnippetString(entrySnippet(e));
      item.detail = entryDetail(e);
      item.documentation = new vscode.MarkdownString(entryDocs(e, OS));
      return item;
    });
  },
};

/**
 * 뼈대를 넣은 뒤 남은 "옵션 객체 자리" 수. Tab으로 그 자리에 오면 옵션 목록을 바로 띄우고 하나 줄여요.
 * 스니펫 자리로 옮겨 다닐 때는 VS Code가 자동 추천을 안 띄워서(editor.suggest.snippetsPreventQuickSuggestions) 직접 띄워요
 */
const SUGGEST_OPTIONS = "keydocs.suggestOptions";
let pending = 0;
let pendingTimer: ReturnType<typeof setTimeout> | undefined;

/** 커서가 옵션 객체의 빈 키 자리면 목록 띄우기 */
function suggestHere(editor: vscode.TextEditor): boolean {
  if (!editor.selection.isEmpty) return false;
  const text = textBefore(editor.document, editor.selection.active);
  // 키를 치는 중(au|)이면 이미 목록이 떠 있어요
  if (!text || !/[{,\s]$/.test(text) || optionCompletions(text).length === 0) return false;
  vscode.commands.executeCommand("editor.action.triggerSuggest");
  return true;
}

function suggestOptions(stops: number) {
  pending = stops;
  clearTimeout(pendingTimer);
  // 뼈대를 넣고 한참 지나 다른 데서 갑자기 뜨지 않게 1분 뒤 끝내요
  pendingTimer = setTimeout(() => (pending = 0), 60_000);
  const editor = vscode.window.activeTextEditor;
  if (editor && suggestHere(editor)) pending--;
}

const hoverProvider: vscode.HoverProvider = {
  provideHover(doc, pos) {
    const range = doc.getWordRangeAtPosition(pos, /[A-Za-z_$][\w$]*/);
    if (!range) return;
    // 키 이름일 때만 (뒤에 콜론). 값 자리의 같은 이름엔 안 띄워요
    if (!/^\s*:/.test(doc.lineAt(range.end.line).text.slice(range.end.character))) return;
    const text = textBefore(doc, range.start);
    const e = text === undefined ? undefined : optionAt(text, doc.getText(range));
    return e && new vscode.Hover(new vscode.MarkdownString(entryDocs(e, OS)), range);
  },
};

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(LANGUAGES, completionProvider),
    vscode.languages.registerHoverProvider(LANGUAGES, hoverProvider),
    vscode.commands.registerCommand(SUGGEST_OPTIONS, suggestOptions),
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (pending > 0 && suggestHere(e.textEditor)) pending--;
    }),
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
