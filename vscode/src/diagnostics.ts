// AI 코드 검사를 VS Code 화면에: 밑줄(진단) · 빠른 수정. 판단은 lint.ts, 설치 버전 · .d.ts 읽기는 project.ts, 설정은 config.ts
import * as vscode from "vscode";
import type { Library } from "../../src/types/item";
import { analyze, langOf, type FileKind } from "./check";
import { findConfig, mergeConfig, parseConfig, type KeydocsConfig, type LoadedConfig } from "./config";
import { includedTexts } from "./include";
import { tr } from "./messages";
import { LIB_LABEL, type Finding } from "./lint";
import { PageVersions } from "./pageVersions";
import { installedVersions as installedIn, loadProject, type Project, type ProjectFs } from "./project";
import { isExternalCode, isLibraryFile, scriptSrcs, shownVersion, VENDOR_LIBS, type VendorLib } from "./vendor";

const DEBOUNCE_MS = 500;

/** 확장자로 못 정할 때(저장 전 새 파일 · 다른 확장자) 언어로 */
const BY_LANGUAGE: Record<string, FileKind> = {
  javascript: { lang: "js" },
  typescript: { lang: "js" },
  javascriptreact: { lang: "jsx" },
  typescriptreact: { lang: "jsx" },
  html: { lang: "js", markup: true },
  vue: { lang: "js", markup: true },
  svelte: { lang: "js", markup: true },
  scss: { lang: "scss" },
};
/** 확장자가 먼저: PHP나 JSP 확장이 깔린 VS Code는 언어 이름이 html이 아님 */
const kindOf = (doc: vscode.TextDocument): FileKind | undefined => langOf(doc.uri.path) ?? BY_LANGUAGE[doc.languageId];
/** 자동완성 · Hover · 빠른 수정을 언어와 상관없이 켜는 파일 */
export const SERVER_PAGES: vscode.DocumentFilter = { pattern: "**/*.{jsp,php}" };

/** VS Code 파일 시스템(원격 · 가상 폴더 포함)으로 읽기 */
export const vsFs: ProjectFs<vscode.Uri> = {
  async readText(uri) {
    try {
      return new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
    } catch {
      return undefined;
    }
  },
  async readDir(uri) {
    try {
      return (await vscode.workspace.fs.readDirectory(uri)).map(([name, type]) => [name, (type & vscode.FileType.Directory) !== 0]);
    } catch {
      return undefined;
    }
  },
  join: (uri, ...parts) => vscode.Uri.joinPath(uri, ...parts),
  parent(uri) {
    const up = vscode.Uri.joinPath(uri, "..");
    return up.path === uri.path ? undefined : up;
  },
};

/** 폴더 기준 설치된 라이브러리 버전 (AI 규칙 파일 만들기 · 사이드바에서도 사용) */
export const installedVersions = (dir: vscode.Uri): Promise<Partial<Record<Library, string>>> => installedIn(vsFs, dir);

/** 폴더별 캐시. package.json이 바뀌면 비워요 */
const projects = new Map<string, Promise<Project>>();

function projectOf(doc: vscode.TextDocument): Promise<Project> {
  if (doc.isUntitled) return Promise.resolve({});
  const dir = vscode.Uri.joinPath(doc.uri, "..");
  const key = dir.toString();
  let p = projects.get(key);
  if (!p) {
    p = loadProject(vsFs, dir).catch(() => ({}));
    projects.set(key, p);
  }
  return p;
}

/** 폴더별 가장 가까운 keydocs.json. 파일이 바뀌면 비워요 */
const configs = new Map<string, Promise<LoadedConfig<vscode.Uri>>>();

function fileConfigOf(doc: vscode.TextDocument): Promise<LoadedConfig<vscode.Uri> | undefined> {
  if (doc.isUntitled) return Promise.resolve(undefined);
  const dir = vscode.Uri.joinPath(doc.uri, "..");
  const key = dir.toString();
  let p = configs.get(key);
  if (!p) {
    p = findConfig(vsFs, dir);
    configs.set(key, p);
  }
  return p;
}

/** 에디터 설정(keydocs.baseline.<라이브러리> · keydocs.rules) = 개인 기본값. 빈 값은 자동, 잘못 쓴 값은 VS Code 설정 화면이 이미 표시해서 조용히 빼요 */
function editorConfig(): KeydocsConfig {
  const c = vscode.workspace.getConfiguration("keydocs");
  const baseline = Object.fromEntries(Object.entries(c.get<Record<string, unknown>>("baseline") ?? {}).filter(([, v]) => v !== ""));
  return parseConfig({ baseline, rules: c.get("rules") ?? {} }).config;
}

/** keydocs.json 오류는 파일 · 내용마다 한 번만 알림 */
const warned = new Set<string>();
function warnConfig(cfg: LoadedConfig<vscode.Uri>) {
  if (!cfg.at || !cfg.errors.length) return;
  const key = cfg.at.toString() + "\n" + cfg.errors.join("\n");
  if (warned.has(key)) return;
  warned.add(key);
  const open = tr("열기", "Open");
  void vscode.window
    .showWarningMessage(`keydocs.json: ${cfg.errors.join(" / ")} ${tr("(이 부분은 빼고 적용)", "(these entries are ignored)")}`, open)
    .then((pick) => {
      if (pick === open) void vscode.window.showTextDocument(cfg.at!);
    });
}

const enabled = () => vscode.workspace.getConfiguration("keydocs").get<boolean>("lint.enable", true);

/** 페이지에서 찾아 검사에 쓴 버전 (node_modules에서 찾은 건 빼고: 이미 아는 것) */
type PageLibs = Partial<Record<VendorLib, string>>;

type Stored = { range: vscode.Range; code: string; finding: Finding };

export function registerLint(context: vscode.ExtensionContext) {
  const collection = vscode.languages.createDiagnosticCollection("keydocs");
  /** 빠른 수정용: 문서 → 진단 자리 · 수정 (VS Code가 넘겨주는 진단은 복사본이라 자리로 찾아요) */
  const stored = new Map<string, Stored[]>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const pageVersions = new PageVersions(vsFs, () => rerunAll());

  /** 상태 표시줄: 지금 파일을 어느 버전 기준으로 검사하는지 (npm 없는 프로젝트에서만) */
  const status = vscode.window.createStatusBarItem("keydocs.versions", vscode.StatusBarAlignment.Right, 50);
  status.name = "keydocs";
  status.command = "keydocs.syncConfig";
  const pageLibs = new Map<string, PageLibs>();
  function showStatus() {
    const doc = vscode.window.activeTextEditor?.document;
    const libs = (doc && pageLibs.get(doc.uri.toString())) || {};
    const names = VENDOR_LIBS.flatMap((lib) => (libs[lib] ? [`${LIB_LABEL[lib]} ${shownVersion(libs[lib])}`] : []));
    const building = !!doc && pageVersions.isBuilding(doc.uri);
    if (!names.length && !building) return status.hide();
    if (building) {
      status.text = "$(sync~spin) keydocs";
      status.tooltip = tr("keydocs: 프로젝트에서 라이브러리 버전 찾는 중", "keydocs: detecting library versions in this project");
      return status.show();
    }
    status.text = names.join(" · ");
    status.tooltip = tr(
      "keydocs가 이 파일을 검사하는 버전 (<script src> · 라이브러리 파일에서 찾음). 누르면 keydocs.json에 맞추기",
      "Versions keydocs checks this file against (found in <script src> and library files). Click to sync keydocs.json"
    );
    status.show();
  }

  /** 물결 밑줄은 가늘어서 잘 안 보여요 (특히 정보 = 파랑) → 지적한 글자에 옅은 배경색. 설정 keydocs.highlight로 끔 */
  const tint = (dark: string, light: string) =>
    vscode.window.createTextEditorDecorationType({
      borderRadius: "2px",
      dark: { backgroundColor: dark },
      light: { backgroundColor: light },
    });
  const highlights = {
    warning: tint("rgba(255, 196, 0, 0.28)", "rgba(255, 184, 0, 0.30)"),
    info: tint("rgba(56, 148, 255, 0.32)", "rgba(0, 102, 255, 0.18)"),
  };
  function paint(editor: vscode.TextEditor) {
    const on = vscode.workspace.getConfiguration("keydocs").get<boolean>("highlight", true);
    const list = (on && stored.get(editor.document.uri.toString())) || [];
    for (const severity of ["warning", "info"] as const) {
      editor.setDecorations(highlights[severity], list.filter((s) => s.finding.severity === severity).map((s) => s.range));
    }
  }
  const paintDoc = (doc: vscode.TextDocument) => vscode.window.visibleTextEditors.filter((e) => e.document === doc).forEach(paint);

  function clear(doc: vscode.TextDocument) {
    collection.delete(doc.uri);
    stored.delete(doc.uri.toString());
    pageLibs.delete(doc.uri.toString());
    paintDoc(doc);
    showStatus();
  }

  async function run(doc: vscode.TextDocument) {
    const kind = kindOf(doc);
    const key = doc.uri.toString();
    const path = doc.uri.path;
    // 복사해 넣은 라이브러리 원본은 팀 코드가 아니라서 검사 안 함 (CLI와 같음)
    if (!kind || !enabled() || isLibraryFile(path) || isExternalCode(doc.getText())) return clear(doc);
    const version = doc.version;
    const pending = kind.lang === "scss" ? undefined : pageVersions.of(doc.uri);
    showStatus();
    const [project, fileConfig, pages, included] = await Promise.all([
      projectOf(doc),
      fileConfigOf(doc),
      pending,
      doc.isUntitled ? [] : includedTexts(vsFs, vscode.Uri.joinPath(doc.uri, ".."), doc.getText()),
    ]);
    // 읽는 사이 글자가 바뀌었으면 다음 차례에 맡겨요
    if (doc.version !== version || doc.isClosed) return showStatus();
    if (fileConfig) warnConfig(fileConfig);
    const config = fileConfig ? mergeConfig(editorConfig(), fileConfig) : editorConfig();
    const text = doc.getText();
    // 편집 중인 페이지는 저장 전 글자의 <script>로. 우선순위: node_modules > 페이지 > keydocs.json · 설정 (analyze에서)
    const byPage: PageLibs = pages?.versionsOf(path, kind.markup ? scriptSrcs(text) : undefined) ?? {};
    const installed = { ...byPage, ...project.installed };
    const findings = analyze(text, kind, { ...project, installed }, { resolveSrc: pages?.resolveSrc, config, included, ownBaselineOnly: true });
    pageLibs.set(key, Object.fromEntries(Object.entries(byPage).filter(([lib]) => !project.installed?.[lib as VendorLib])));
    const list: Stored[] = [];
    const diags = findings.map((f) => {
      const range = new vscode.Range(doc.positionAt(f.start), doc.positionAt(f.end));
      const d = new vscode.Diagnostic(
        range,
        f.message,
        f.severity === "warning" ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Information
      );
      d.source = "keydocs";
      // 규칙 이름을 누르면 공식 문서
      d.code = f.docsUrl ? { value: f.code, target: vscode.Uri.parse(f.docsUrl) } : f.code;
      if (f.deprecated) d.tags = [vscode.DiagnosticTag.Deprecated];
      list.push({ range, code: f.code, finding: f });
      return d;
    });
    collection.set(doc.uri, diags);
    stored.set(key, list);
    paintDoc(doc);
    showStatus();
  }

  function schedule(doc: vscode.TextDocument, delay = DEBOUNCE_MS) {
    const key = doc.uri.toString();
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key);
        void run(doc);
      }, delay)
    );
  }

  const rerunAll = () => vscode.workspace.textDocuments.forEach((d) => schedule(d, 0));

  const codeOf = (d: vscode.Diagnostic) => (typeof d.code === "object" ? String(d.code.value) : String(d.code));

  const actions: vscode.CodeActionProvider = {
    provideCodeActions(doc, _range, ctx) {
      const list = stored.get(doc.uri.toString()) ?? [];
      return ctx.diagnostics
        .filter((d) => d.source === "keydocs")
        .flatMap((d) => {
          const hit = list.find((s) => s.range.isEqual(d.range) && s.code === codeOf(d));
          const fix = hit?.finding.fix;
          if (!fix) return [];
          const action = new vscode.CodeAction(`keydocs: ${fix.title}`, vscode.CodeActionKind.QuickFix);
          action.edit = new vscode.WorkspaceEdit();
          action.edit.replace(doc.uri, d.range, fix.text);
          action.diagnostics = [d];
          action.isPreferred = true;
          return [action];
        });
    },
  };

  const watcher = vscode.workspace.createFileSystemWatcher("**/package.json");
  const clearProjects = () => {
    projects.clear();
    rerunAll();
  };
  const configWatcher = vscode.workspace.createFileSystemWatcher("**/keydocs.json");
  const clearConfigs = () => {
    configs.clear();
    rerunAll();
  };

  context.subscriptions.push(
    collection,
    highlights.warning,
    highlights.info,
    pageVersions,
    status,
    vscode.window.onDidChangeActiveTextEditor(showStatus),
    vscode.window.onDidChangeVisibleTextEditors((editors) => editors.forEach(paint)),
    watcher,
    watcher.onDidChange(clearProjects),
    watcher.onDidCreate(clearProjects),
    watcher.onDidDelete(clearProjects),
    configWatcher,
    configWatcher.onDidChange(clearConfigs),
    configWatcher.onDidCreate(clearConfigs),
    configWatcher.onDidDelete(clearConfigs),
    vscode.languages.registerCodeActionsProvider(
      [...Object.keys(BY_LANGUAGE).map((language) => ({ language })), SERVER_PAGES],
      actions,
      { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }
    ),
    vscode.workspace.onDidOpenTextDocument((d) => schedule(d, 0)),
    vscode.workspace.onDidChangeTextDocument((e) => schedule(e.document)),
    vscode.workspace.onDidCloseTextDocument((d) => {
      clearTimeout(timers.get(d.uri.toString()));
      collection.delete(d.uri);
      stored.delete(d.uri.toString());
      pageLibs.delete(d.uri.toString());
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (["keydocs.language", "keydocs.lint.enable", "keydocs.highlight", "keydocs.baseline", "keydocs.rules"].some((k) => e.affectsConfiguration(k))) rerunAll();
    }),
    { dispose: () => timers.forEach((t) => clearTimeout(t)) }
  );
  rerunAll();
}
