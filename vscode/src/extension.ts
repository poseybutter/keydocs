import * as vscode from "vscode";
import { makeAgentRules } from "./agents";
import type { Library, Os, SnippetItem } from "../../src/types/item";
import { allItems } from "../../src/data";
import { categories } from "../../src/data/categories";
import { localizeItem } from "../../src/lib/localize";
import { resolveForTool } from "../../src/lib/resolve";
import { plainCode } from "../../src/lib/snippet";
import { versionLabel } from "../../src/lib/version";
import { entryDetail, entryDocs, entrySnippet, itemTitle, objectStops, prefixSnippets } from "./complete";
import { optionAt, optionCompletions } from "./options";
import { openBrackets } from "./context";
import { registerLint, SERVER_PAGES, versionsFor, vsFs } from "./diagnostics";
import { PageVersions } from "./pageVersions";
import { cursorOptions, fileCategories } from "./editorContext";
import { itemAtCursor } from "./cursorItem";
import type { EditorContext } from "../../src/lib/host";
import { findPicks, isMissing, snippetCode, toPick, type EditorTool, type Pick } from "./pick";
import { registerSidebar } from "./sidebar";
import { diagLang, setDiagLang, tr } from "./messages";
import { syncConfig } from "./configCommand";
import { previewUpgrade } from "./upgradeCommand";

// @types/node 없이 필요한 부분만 선언
declare const process: { platform: string };
const OS: Os = process.platform === "darwin" ? "mac" : "win";
// Cursor의 appName은 "Cursor"
const TOOL: EditorTool = /cursor/i.test(vscode.env.appName) ? "cursor" : "vscode";

type Item = vscode.QuickPickItem & { pick: Pick };

async function run(editor: vscode.TextEditor | undefined, pick: Pick) {
  const { action } = pick;
  if (action.type === "info") {
    const DOCS = tr("공식 문서", "Official docs");
    const choice = await vscode.window.showInformationMessage(action.message, ...(action.url ? [DOCS] : []));
    if (choice === DOCS && action.url) vscode.env.openExternal(vscode.Uri.parse(action.url));
    return;
  }
  if (!editor) return;
  // 들여쓰기 · 다중 커서 동작을 스니펫과 통일
  const snippet = action.type === "snippet" ? new vscode.SnippetString(action.code) : new vscode.SnippetString().appendText(action.text);
  if ((await editor.insertSnippet(snippet)) && action.type === "snippet") suggestOptions(objectStops(action.code));
}

/** package.json activationEvents와 함께 수정 */
const LANGUAGES = ["javascript", "typescript", "javascriptreact", "typescriptreact", "html", "vue", "svelte", "scss"];
/** HTML 본문의 따옴표(it's) 오인 방지를 위해 마지막 <script>부터 읽기 */
const SCRIPT_IN_MARKUP = new Set(["html", "vue", "svelte"]);
const isMarkup = (doc: vscode.TextDocument) => SCRIPT_IN_MARKUP.has(doc.languageId) || /\.(?:jsp|php)$/i.test(doc.uri.path);
const SELECTOR: vscode.DocumentSelector = [...LANGUAGES.map((language) => ({ language })), SERVER_PAGES];

function textBefore(doc: vscode.TextDocument, pos: vscode.Position): string | undefined {
  const text = doc.getText(new vscode.Range(new vscode.Position(0, 0), pos));
  if (!isMarkup(doc)) return text;
  const at = text.lastIndexOf("<script");
  if (at < 0) return undefined;
  const script = text.slice(text.indexOf(">", at) + 1);
  return script.includes("</script") ? undefined : script;
}

const libLabel = (s: SnippetItem) =>
  [categories.find((c) => c.id === s.category)?.label, s.library && `v${versionLabel(s.library.versionRange)}`].filter(Boolean).join(" ");

/** "-"가 단어로 인정되지 않아 바꿀 범위를 직접 지정 */
function snippetItems(doc: vscode.TextDocument, pos: vscode.Position, lang: "js" | "html" | "scss"): vscode.CompletionItem[] {
  const typed = /[\w-]*$/.exec(doc.lineAt(pos.line).text.slice(0, pos.character))?.[0] ?? "";
  const range = new vscode.Range(pos.translate(0, -typed.length), pos);
  return prefixSnippets(lang).map((s) => {
    const item = new vscode.CompletionItem({ label: s.prefix!, description: itemTitle(s) }, vscode.CompletionItemKind.Snippet);
    item.insertText = new vscode.SnippetString(snippetCode(s.code));
    item.range = range;
    item.detail = libLabel(s);
    item.documentation = new vscode.MarkdownString().appendCodeblock(plainCode(s.code), s.lang);
    const stops = objectStops(s.code);
    if (stops) item.command = { command: SUGGEST_OPTIONS, title: "옵션 목록 띄우기", arguments: [stops] };
    return item;
  });
}

const completionProvider: vscode.CompletionItemProvider = {
  async provideCompletionItems(doc, pos) {
    if (doc.languageId === "scss") return snippetItems(doc, pos, "scss");
    const text = textBefore(doc, pos);
    if (text === undefined) return snippetItems(doc, pos, "html");
    const all = optionCompletions(text);
    if (all.length === 0) {
      return openBrackets(text) ? snippetItems(doc, pos, "js") : undefined;
    }
    const versions = await versionsOf(doc);
    const options = all.filter((e) => !isMissing(e.item, versions));
    return options.map((e, i) => {
      const item = new vscode.CompletionItem({ label: e.key, description: itemTitle(e.item) }, vscode.CompletionItemKind.Property);
      // TS 전역 이름보다 위에 오도록 "0"으로 시작
      item.sortText = `0${String(i).padStart(3, "0")}`;
      item.insertText = new vscode.SnippetString(entrySnippet(e));
      item.detail = entryDetail(e);
      item.documentation = new vscode.MarkdownString(entryDocs(e, OS));
      return item;
    });
  },
};

/** 스니펫 자리 이동 중에는 자동 추천이 뜨지 않아 직접 표시 */
const SUGGEST_OPTIONS = "keydocs.suggestOptions";
let pending = 0;
let pendingTimer: ReturnType<typeof setTimeout> | undefined;

function suggestHere(editor: vscode.TextEditor): boolean {
  if (!editor.selection.isEmpty) return false;
  const text = textBefore(editor.document, editor.selection.active);
  if (!text || !/[{,\s]$/.test(text) || optionCompletions(text).length === 0) return false;
  vscode.commands.executeCommand("editor.action.triggerSuggest");
  return true;
}

function suggestOptions(stops: number) {
  pending = stops;
  clearTimeout(pendingTimer);
  // 오래된 대기 상태가 다른 곳에서 동작하지 않도록 1분 후 해제
  pendingTimer = setTimeout(() => (pending = 0), 60_000);
  const editor = vscode.window.activeTextEditor;
  if (editor && suggestHere(editor)) pending--;
}

const hoverProvider: vscode.HoverProvider = {
  provideHover(doc, pos) {
    const range = doc.getWordRangeAtPosition(pos, /[A-Za-z_$][\w$]*/);
    if (!range) return;
    if (!/^\s*:/.test(doc.lineAt(range.end.line).text.slice(range.end.character))) return;
    const text = textBefore(doc, range.start);
    const e = text === undefined ? undefined : optionAt(text, doc.getText(range));
    return e && new vscode.Hover(new vscode.MarkdownString(entryDocs(e, OS)), range);
  },
};

/** 사이드바에 포커스가 있으면 activeTextEditor가 비는 문제 대응 */
let lastEditor: vscode.TextEditor | undefined;

async function insertFromSidebar(id: string, text: string): Promise<boolean> {
  const target = targetEditor();
  if (!target) return false;
  const editor = await vscode.window.showTextDocument(target.document, target.viewColumn);
  const item = allItems.find((i) => i.id === id);
  const resolved = item && resolveForTool(localizeItem(item, diagLang()), TOOL);
  const pick = resolved ? toPick(resolved, OS) : undefined;
  if (pick && pick.action.type !== "info") await run(editor, pick);
  else await editor.insertSnippet(new vscode.SnippetString().appendText(text));
  return true;
}

const targetEditor = () =>
  vscode.window.activeTextEditor ?? (lastEditor && vscode.window.visibleTextEditors.includes(lastEditor) ? lastEditor : undefined);

let pageVersions: PageVersions;
const versionsOf = (doc: vscode.TextDocument) => versionsFor(doc, pageVersions).catch((): Partial<Record<Library, string>> => ({}));

async function sidebarContext(): Promise<EditorContext> {
  const editor = targetEditor();
  const base = { os: OS, tool: TOOL, scopeIds: [] as string[], cats: [] as string[], versions: {} };
  if (!editor) return { ...base, hasEditor: false };
  const doc = editor.document;
  const pos = editor.selection.active;
  const opts = cursorOptions(textBefore(doc, pos));
  const cats = fileCategories(doc.languageId, doc.getText());
  // 선택 영역이 있으면 커서 추적 중지
  const focusId = editor.selection.isEmpty
    ? itemAtCursor({
        line: doc.lineAt(pos.line).text,
        col: pos.character,
        textBefore: (start) => textBefore(doc, new vscode.Position(pos.line, start)),
        cats,
        languageId: doc.languageId,
      })
    : undefined;
  return {
    ...base,
    hasEditor: true,
    scope: opts.scope,
    scopeIds: opts.ids,
    focusId,
    cats,
    versions: await versionsOf(doc),
  };
}

function displayLang(): "ko" | "en" {
  const set = vscode.workspace.getConfiguration("keydocs").get<string>("language", "auto");
  if (set === "ko" || set === "en") return set;
  return vscode.env.language.startsWith("ko") ? "ko" : "en";
}

export function activate(context: vscode.ExtensionContext) {
  setDiagLang(displayLang());
  // 진단 갱신 전에 언어 변경 필수
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("keydocs.language")) setDiagLang(displayLang());
    })
  );
  pageVersions = new PageVersions(vsFs);
  registerLint(context, pageVersions);
  lastEditor = vscode.window.activeTextEditor;
  registerSidebar(context, {
    defaults: { "keydocs:tool": TOOL },
    insert: insertFromSidebar,
    lang: displayLang,
    editorContext: sidebarContext,
    refreshOn: [pageVersions.onReady, pageVersions.onDidChange],
    focusEditor: () => {
      const e = targetEditor();
      if (e) vscode.window.showTextDocument(e.document, e.viewColumn);
    },
  });
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(SELECTOR, completionProvider),
    vscode.languages.registerHoverProvider(SELECTOR, hoverProvider),
    vscode.commands.registerCommand(SUGGEST_OPTIONS, suggestOptions),
    pageVersions,
    vscode.commands.registerCommand("keydocs.agentRules", makeAgentRules),
    vscode.commands.registerCommand("keydocs.syncConfig", syncConfig),
    vscode.commands.registerCommand("keydocs.previewUpgrade", (uri?: vscode.Uri) => previewUpgrade(pageVersions, uri)),
    vscode.window.onDidChangeActiveTextEditor((e) => {
      if (e) lastEditor = e;
    }),
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (pending > 0 && suggestHere(e.textEditor)) pending--;
    }),
    vscode.commands.registerCommand("keydocs.search", () => {
      const editor = vscode.window.activeTextEditor;
      const qp = vscode.window.createQuickPick<Item>();
      qp.placeholder = tr("한국어로 검색 (예: 자동재생, 간격, 줄 복제)", "Search options and shortcuts (try autoplay, stagger, duplicate line)");
      qp.matchOnDetail = false;
      // 비공식 속성: 검색 순서 유지용. 없는 버전에서는 무시
      (qp as typeof qp & { sortByLabel?: boolean }).sortByLabel = false;

      let versions: Partial<Record<Library, string>> = {};
      const update = (q: string) => {
        // 기본 필터가 한국어 검색 결과를 숨기는 문제 대응
        qp.items = findPicks(q, OS, { tool: TOOL, languageId: editor?.document.languageId, versions }).map((pick) => ({
          label: pick.label,
          description: pick.description,
          detail: pick.detail,
          alwaysShow: true,
          pick,
        }));
      };
      update("");
      if (editor)
        void versionsOf(editor.document).then((v) => {
          versions = v;
          update(qp.value);
        });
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
