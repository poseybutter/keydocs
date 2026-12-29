// 한국어로 검색해서 넣기 (Ctrl+Alt+/ / ⌘⌥/, Ctrl+Alt+K는 Claude Code가 써서 피함). 검색·표시는 pick.ts(웹 앱 search.ts 그대로), 여기선 VS Code 화면만
// + 옵션 객체 안 자동완성 · Hover (new Swiper(".x", { au| })), 접두어 뼈대 스니펫(sw-init). 판단은 context.ts · options.ts, 보이는 글은 complete.ts
// + AI 코드 검사(옛 문법 · 버전 · 타입에 없는 옵션 · 오타 밑줄): diagnostics.ts · lint.ts
// + AI 규칙 파일 만들기(AGENTS.md + CLAUDE.md의 @AGENTS.md): agents.ts · rules.ts
// + 왼쪽 사이드바 패널(웹 화면 그대로, 복사 버튼 = 편집기에 넣기): sidebar.ts · webview.ts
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

// @types/node 없이 OS만 알면 돼서 필요한 것만 선언 (확장은 Node에서 돌아요)
declare const process: { platform: string };
const OS: Os = process.platform === "darwin" ? "mac" : "win";
// Cursor의 product.json nameLong이 "Cursor" (VS Code는 "Visual Studio Code")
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
  // text도 SnippetString으로 넣으면 들여쓰기 맞춤 · 여러 커서가 snippet과 똑같이 동작해요
  const snippet = action.type === "snippet" ? new vscode.SnippetString(action.code) : new vscode.SnippetString().appendText(action.text);
  if ((await editor.insertSnippet(snippet)) && action.type === "snippet") suggestOptions(objectStops(action.code));
}

/** 자동완성 · Hover를 켜는 파일. package.json activationEvents와 같이 바꿔요 */
const LANGUAGES = ["javascript", "typescript", "javascriptreact", "typescriptreact", "html", "vue", "svelte", "scss"];
/** HTML 글자의 따옴표(it's)가 문자열로 읽히지 않게 이 파일들은 마지막 <script부터 읽어요 */
const SCRIPT_IN_MARKUP = new Set(["html", "vue", "svelte"]);
const isMarkup = (doc: vscode.TextDocument) => SCRIPT_IN_MARKUP.has(doc.languageId) || /\.(?:jsp|php)$/i.test(doc.uri.path);
const SELECTOR: vscode.DocumentSelector = [...LANGUAGES.map((language) => ({ language })), SERVER_PAGES];

/** 커서 앞 스크립트 글자. 마크업 파일에서 <script> 밖이면 undefined */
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

/** 접두어 스니펫 목록. sw-in처럼 - 가 섞여도 거르기 되게 바꿀 범위를 직접 정해요 (JS 단어 규칙엔 - 가 없어서) */
function snippetItems(doc: vscode.TextDocument, pos: vscode.Position, lang: "js" | "html" | "scss"): vscode.CompletionItem[] {
  const typed = /[\w-]*$/.exec(doc.lineAt(pos.line).text.slice(0, pos.character))?.[0] ?? "";
  const range = new vscode.Range(pos.translate(0, -typed.length), pos);
  return prefixSnippets(lang).map((s) => {
    const item = new vscode.CompletionItem({ label: s.prefix!, description: itemTitle(s) }, vscode.CompletionItemKind.Snippet);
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
  async provideCompletionItems(doc, pos) {
    if (doc.languageId === "scss") return snippetItems(doc, pos, "scss");
    const text = textBefore(doc, pos);
    if (text === undefined) return snippetItems(doc, pos, "html");
    const all = optionCompletions(text);
    if (all.length === 0) {
      // 문자열 · 주석 안이면 아무것도 안 줘요
      return openBrackets(text) ? snippetItems(doc, pos, "js") : undefined;
    }
    // 이 페이지 버전에 없는 옵션은 추천하지 않아요 (넣자마자 "없는 옵션"으로 지적됨)
    const versions = await versionsOf(doc);
    const options = all.filter((e) => !isMissing(e.item, versions));
    return options.map((e, i) => {
      const item = new vscode.CompletionItem({ label: e.key, description: itemTitle(e.item) }, vscode.CompletionItemKind.Property);
      // 빈 키 자리({ │ })에선 VS Code가 sortText(없으면 label) 순으로 섞어서 TS 전역 이름(AbortController …)이 앞에 와요.
      // TS는 sortText "11" · "15" 같은 숫자 문자열이라 "0"으로 시작하면 우리 옵션이 데이터 순서 그대로 맨 위
      item.sortText = `0${String(i).padStart(3, "0")}`;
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

/** 사이드바를 누르면 포커스가 사이드바로 가서 activeTextEditor가 비는 경우를 대비해 마지막 편집기를 기억해요 */
let lastEditor: vscode.TextEditor | undefined;

/** 사이드바 "넣기": QuickPick에서 고른 것과 같은 규칙(pick.ts)으로 넣어요. 규칙이 없으면(info) 이름 글자 그대로 */
async function insertFromSidebar(id: string, text: string): Promise<boolean> {
  const target = targetEditor();
  if (!target) return false;
  // 넣은 뒤 바로 이어서 칠 수 있게 편집기로 포커스
  const editor = await vscode.window.showTextDocument(target.document, target.viewColumn);
  const item = allItems.find((i) => i.id === id);
  const resolved = item && resolveForTool(localizeItem(item, diagLang()), TOOL);
  const pick = resolved ? toPick(resolved, OS) : undefined;
  if (pick && pick.action.type !== "info") await run(editor, pick);
  else await editor.insertSnippet(new vscode.SnippetString().appendText(text));
  return true;
}

/** 넣을 대상 편집기: 지금 편집기, 사이드바에 포커스가 있으면 마지막 편집기 */
const targetEditor = () =>
  vscode.window.activeTextEditor ?? (lastEditor && vscode.window.visibleTextEditors.includes(lastEditor) ? lastEditor : undefined);

/** 파일이 쓰는 라이브러리 버전. 코드 검사 · 사이드바 · 자동완성 · 검색이 같은 색인을 봐요 */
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
  // 선택 영역이 있으면(복사 · 이동 중) 따라가지 않아요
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

/** 화면 언어: 설정 keydocs.language가 auto면 VS Code 표시 언어 (한국어면 ko, 아니면 en) */
function displayLang(): "ko" | "en" {
  const set = vscode.workspace.getConfiguration("keydocs").get<string>("language", "auto");
  if (set === "ko" || set === "en") return set;
  return vscode.env.language.startsWith("ko") ? "ko" : "en";
}

export function activate(context: vscode.ExtensionContext) {
  setDiagLang(displayLang());
  // 진단을 다시 그리기 전에 언어부터 (진단은 다음 차례에 다시 돌아요)
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("keydocs.language")) setDiagLang(displayLang());
    })
  );
  pageVersions = new PageVersions(vsFs);
  registerLint(context, pageVersions);
  lastEditor = vscode.window.activeTextEditor;
  registerSidebar(context, {
    // 에디터 기준 탭은 처음에 지금 에디터(VS Code / Cursor)로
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
      // VS Code는 이름에 검색어가 든 항목을 맨 위로 다시 정렬해요 ("gap" → calc(100% - $gap)). 우리가 매긴 순서 그대로 두기.
      // 타입에 없는 속성이라(정식 API 아님) 없는 버전에서는 아무 일도 안 하고 예전처럼 정렬돼요
      (qp as typeof qp & { sortByLabel?: boolean }).sortByLabel = false;

      let versions: Partial<Record<Library, string>> = {};
      const update = (q: string) => {
        // VS Code 기본 거르기는 label(영어) 기준이라 한국어 입력이면 다 숨어요 → 우리가 거른 건 alwaysShow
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
