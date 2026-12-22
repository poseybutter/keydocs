// AI 코드 검사를 VS Code 화면에: 밑줄(진단) · 빠른 수정. 판단은 lint.ts, 설치 버전 · .d.ts 읽기는 project.ts
import * as vscode from "vscode";
import type { Library } from "../../src/types/item";
import { lint, scriptOnly, type Finding, type LintLang } from "./lint";
import { installedVersions as installedIn, loadProject, type Project, type ProjectFs } from "./project";

const DEBOUNCE_MS = 500;

const LANG: Record<string, LintLang> = {
  javascript: "js",
  typescript: "js",
  javascriptreact: "jsx",
  typescriptreact: "jsx",
  html: "js",
  vue: "js",
  svelte: "js",
  scss: "scss",
};
const MARKUP = new Set(["html", "vue", "svelte"]);

/** VS Code 파일 시스템(원격 · 가상 폴더 포함)으로 읽기 */
const vsFs: ProjectFs<vscode.Uri> = {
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

const enabled = () => vscode.workspace.getConfiguration("keydocs").get<boolean>("lint.enable", true);

type Stored = { range: vscode.Range; code: string; finding: Finding };

export function registerLint(context: vscode.ExtensionContext) {
  const collection = vscode.languages.createDiagnosticCollection("keydocs");
  /** 빠른 수정용: 문서 → 진단 자리 · 수정 (VS Code가 넘겨주는 진단은 복사본이라 자리로 찾아요) */
  const stored = new Map<string, Stored[]>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  async function run(doc: vscode.TextDocument) {
    const lang = LANG[doc.languageId];
    const key = doc.uri.toString();
    if (!lang || !enabled()) {
      collection.delete(doc.uri);
      stored.delete(key);
      return;
    }
    const version = doc.version;
    const project = await projectOf(doc);
    // 읽는 사이 글자가 바뀌었으면 다음 차례에 맡겨요
    if (doc.version !== version || doc.isClosed) return;
    const raw = doc.getText();
    const text = MARKUP.has(doc.languageId) ? scriptOnly(raw) : raw;
    const findings = lint(text, { lang, ...project });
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

  context.subscriptions.push(
    collection,
    watcher,
    watcher.onDidChange(clearProjects),
    watcher.onDidCreate(clearProjects),
    watcher.onDidDelete(clearProjects),
    vscode.languages.registerCodeActionsProvider(
      Object.keys(LANG).map((language) => ({ language })),
      actions,
      { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }
    ),
    vscode.workspace.onDidOpenTextDocument((d) => schedule(d, 0)),
    vscode.workspace.onDidChangeTextDocument((e) => schedule(e.document)),
    vscode.workspace.onDidCloseTextDocument((d) => {
      clearTimeout(timers.get(d.uri.toString()));
      collection.delete(d.uri);
      stored.delete(d.uri.toString());
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("keydocs.lint.enable")) rerunAll();
    }),
    { dispose: () => timers.forEach((t) => clearTimeout(t)) }
  );
  rerunAll();
}
