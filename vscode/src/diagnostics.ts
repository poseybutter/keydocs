// AI 코드 검사를 VS Code 화면에: 밑줄(진단) · 빠른 수정. 판단은 lint.ts, 설치 버전 · .d.ts 읽기는 project.ts, 설정은 config.ts
import * as vscode from "vscode";
import type { Library } from "../../src/types/item";
import { applyRuleOff } from "./baseline";
import { analyze, langOf, type FileKind } from "./check";
import { disableComment } from "./disable";
import { editsOf, fixable, fixEdits } from "./fix";
import type { FixEdit } from "./reactFix";
import { baselineVersions, CONFIG_FILE, findConfig, mergeConfig, parseConfig, type KeydocsConfig, type LoadedConfig } from "./config";
import { includedTexts } from "./include";
import { tr } from "./messages";
import { mixedWithout, usesLabel } from "./mixed";
import { LIB_LABEL, usesLibrary, type Finding } from "./lint";
import type { PageVersions } from "./pageVersions";
import { installedVersions as installedIn, loadProject, type Project, type ProjectFs } from "./project";
import { isExternalCode, isLibraryFile, scriptSrcs, shownVersion } from "./vendor";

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
  css: { lang: "css" },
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

type Versions = Partial<Record<Library, string>>;

/** 다른 도구의 source.fixAll과 같이 도는 종류 */
const FIX_ALL = vscode.CodeActionKind.SourceFixAll.append("keydocs");
/** 빠른 수정에서만 부르는 내부 명령 */
const RULE_OFF = "keydocs.turnRuleOff";

/** 이 파일이 실제로 쓰는 라이브러리만: 코드에 흔적이 있거나, 페이지가 <script>로 불러오는 것 */
function usedIn(text: string, kind: FileKind, versions: Versions): Versions {
  const loads = kind.markup ? scriptSrcs(text).join(" ").toLowerCase() : "";
  const used = ([lib]: [string, string | undefined]) => usesLibrary(lib as Library, text, { lang: kind.lang, installed: versions }) || loads.includes(lib);
  return Object.fromEntries(Object.entries(versions).filter(used));
}

type Stored = { range: vscode.Range; code: string; finding: Finding };

/** keydocs.json + 에디터 설정 */
async function configOf(doc: vscode.TextDocument): Promise<KeydocsConfig> {
  const file = await fileConfigOf(doc);
  return file ? mergeConfig(editorConfig(), file) : editorConfig();
}

/**
 * 이 파일이 쓰는 라이브러리 버전 (사이드바 · 자동완성 · 검색용). 코드 검사와 같은 우선순위: node_modules > 페이지 > keydocs.json · 설정.
 * 프로젝트를 처음 훑는 중이면 기다리지 않고 아는 것만
 */
export async function versionsFor(doc: vscode.TextDocument, pages: PageVersions): Promise<Partial<Record<Library, string>>> {
  const [project, config] = await Promise.all([projectOf(doc), configOf(doc)]);
  const byPage = pages.peek(doc.uri)?.versionsOf(doc.uri.path, kindOf(doc)?.markup ? scriptSrcs(doc.getText()) : undefined);
  return { ...baselineVersions(config.baseline), ...byPage, ...project.installed };
}

export function registerLint(context: vscode.ExtensionContext, pageVersions: PageVersions) {
  const collection = vscode.languages.createDiagnosticCollection("keydocs");
  /** 빠른 수정용: 문서 → 진단 자리 · 수정 (VS Code가 넘겨주는 진단은 복사본이라 자리로 찾아요) */
  const stored = new Map<string, Stored[]>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  /** 상태 표시줄: 지금 파일이 쓰는 라이브러리와, 검사 기준으로 삼은 버전 */
  const status = vscode.window.createStatusBarItem("keydocs.versions", vscode.StatusBarAlignment.Right, 50);
  status.name = "keydocs";
  status.command = "keydocs.syncConfig";
  /** 문서 → 라이브러리마다 보여 줄 버전 글자 (페이지마다 다르면 "1.12.4 / 3.7.1") */
  const usedLibs = new Map<string, Versions>();
  function showStatus() {
    const doc = vscode.window.activeTextEditor?.document;
    const libs = (doc && usedLibs.get(doc.uri.toString())) || {};
    const names = (Object.keys(LIB_LABEL) as Library[]).flatMap((lib) => (libs[lib] ? [`${LIB_LABEL[lib]} ${libs[lib]}`] : []));
    const building = !!doc && pageVersions.isBuilding(doc.uri);
    if (!names.length && !building) return status.hide();
    if (building) {
      status.text = "$(sync~spin) keydocs";
      status.tooltip = tr("keydocs: 프로젝트에서 라이브러리 버전 찾는 중", "keydocs: detecting library versions in this project");
      return status.show();
    }
    status.text = names.join(" · ");
    status.tooltip = tr(
      "keydocs가 이 파일을 검사할 때 기준으로 삼는 버전. 누르면 keydocs.json에 저장할 수 있음",
      "Versions keydocs checks this file against. Click to save them in keydocs.json"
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
    usedLibs.delete(doc.uri.toString());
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
    const pending = kind.lang === "scss" || kind.lang === "css" ? undefined : pageVersions.of(doc.uri);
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
    const byPage: Versions = pages?.versionsOf(path, kind.markup ? scriptSrcs(text) : undefined) ?? {};
    const installed = { ...byPage, ...project.installed };
    const mixed = mixedWithout(pages?.mixedOf(path) ?? {}, project.installed);
    const findings = analyze(text, kind, { ...project, installed }, { resolveSrc: pages?.resolveSrc, config, included, ownBaselineOnly: true, mixed });
    const shown = Object.entries(usedIn(text, kind, installed)).map(([lib, v]) => [lib, mixed[lib as Library] ? usesLabel(mixed[lib as Library]!) : shownVersion(v!)]);
    usedLibs.set(key, Object.fromEntries(shown));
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
      const editOf = (edits: FixEdit[]) => {
        const edit = new vscode.WorkspaceEdit();
        for (const e of edits) edit.replace(doc.uri, new vscode.Range(doc.positionAt(e.start), doc.positionAt(e.end)), e.text);
        return edit;
      };
      const all = list.map((s) => s.finding);
      // 저장할 때 자동 수정: editor.codeActionsOnSave의 source.fixAll · source.fixAll.keydocs
      if (ctx.only && FIX_ALL.intersects(ctx.only)) {
        const edits = fixEdits(doc.getText(), all);
        if (!edits.length) return [];
        const action = new vscode.CodeAction(tr("keydocs: 모두 고치기", "keydocs: Fix all"), FIX_ALL);
        action.edit = editOf(edits);
        return [action];
      }
      return ctx.diagnostics
        .filter((d) => d.source === "keydocs")
        .flatMap((d) => {
          const hit = list.find((s) => s.range.isEqual(d.range) && s.code === codeOf(d));
          if (!hit) return [];
          const quick = (title: string) => {
            const action = new vscode.CodeAction(`keydocs: ${title}`, vscode.CodeActionKind.QuickFix);
            action.diagnostics = [d];
            return action;
          };
          const out: vscode.CodeAction[] = [];
          const { fix, code, start } = hit.finding;
          if (fix) {
            const one = quick(fix.title);
            one.edit = editOf(editsOf(hit.finding));
            one.isPreferred = true;
            out.push(one);
          }
          const same = all.filter((f) => f.code === code);
          const count = fixable(doc.getText(), same).length;
          if (count > 1) {
            const every = quick(tr(`이 파일의 같은 문제 ${count}곳 모두 고치기`, `Fix all ${count} of these in this file`));
            every.edit = editOf(fixEdits(doc.getText(), same));
            out.push(every);
          }
          const kind = kindOf(doc);
          if (kind) {
            const line = quick(tr("이 줄에서 무시", "Ignore on this line"));
            const comment = disableComment(doc.getText(), start, code, kind);
            line.edit = new vscode.WorkspaceEdit();
            line.edit.insert(doc.uri, doc.positionAt(comment.at), comment.text);
            out.push(line);
          }
          if (!doc.isUntitled) {
            const off = quick(tr(`이 프로젝트에서 규칙 끄기 (${code})`, `Turn off ${code} in this project`));
            off.command = { command: RULE_OFF, title: off.title, arguments: [doc.uri, code] };
            out.push(off);
          }
          return out;
        });
    },
  };

  /** keydocs.json(가장 가까운 것, 없으면 작업 폴더 맨 위에 새로)에 "규칙": "off" */
  async function turnRuleOff(uri: vscode.Uri, rule: string) {
    const near = await findConfig(vsFs, vscode.Uri.joinPath(uri, ".."));
    const root = vscode.workspace.getWorkspaceFolder(uri)?.uri ?? vscode.Uri.joinPath(uri, "..");
    const at = near.at ?? vscode.Uri.joinPath(root, CONFIG_FILE);
    try {
      await vscode.workspace.fs.writeFile(at, new TextEncoder().encode(applyRuleOff(near.at && (await vsFs.readText(at)), rule)));
    } catch {
      void vscode.window.showErrorMessage(tr(`keydocs: ${CONFIG_FILE}을 고칠 수 없음. JSON 형식 확인 필요`, `keydocs: could not update ${CONFIG_FILE}. Check that it is valid JSON`));
      return;
    }
    const open = tr("열기", "Open");
    const done = tr(`keydocs: ${rule} 규칙을 끔 (${CONFIG_FILE})`, `keydocs: turned off ${rule} (${CONFIG_FILE})`);
    if ((await vscode.window.showInformationMessage(done, open)) === open) await vscode.window.showTextDocument(at);
  }

  /** 명령 "이 파일에서 모두 고치기" */
  async function fixActive() {
    const editor = vscode.window.activeTextEditor;
    const edits = editor ? fixEdits(editor.document.getText(), (stored.get(editor.document.uri.toString()) ?? []).map((s) => s.finding)) : [];
    if (!editor || !edits.length) {
      void vscode.window.showInformationMessage(tr("keydocs: 자동으로 고칠 것 없음", "keydocs: nothing to fix automatically"));
      return;
    }
    const doc = editor.document;
    await editor.edit((b) => edits.forEach((e) => b.replace(new vscode.Range(doc.positionAt(e.start), doc.positionAt(e.end)), e.text)));
    vscode.window.setStatusBarMessage(tr(`keydocs: ${edits.length}곳 고침`, `keydocs: fixed ${edits.length}`), 4000);
  }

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
    pageVersions.onDidChange(() => rerunAll()),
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
      { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix, FIX_ALL] }
    ),
    vscode.commands.registerCommand(RULE_OFF, turnRuleOff),
    vscode.commands.registerCommand("keydocs.fixAll", fixActive),
    vscode.workspace.onDidOpenTextDocument((d) => schedule(d, 0)),
    vscode.workspace.onDidChangeTextDocument((e) => schedule(e.document)),
    vscode.workspace.onDidCloseTextDocument((d) => {
      clearTimeout(timers.get(d.uri.toString()));
      collection.delete(d.uri);
      stored.delete(d.uri.toString());
      usedLibs.delete(d.uri.toString());
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (["keydocs.language", "keydocs.lint.enable", "keydocs.highlight", "keydocs.baseline", "keydocs.rules"].some((k) => e.affectsConfiguration(k))) rerunAll();
    }),
    { dispose: () => timers.forEach((t) => clearTimeout(t)) }
  );
  rerunAll();
}
