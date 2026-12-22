// AI 코드 검사를 VS Code 화면에: 밑줄(진단) · 빠른 수정 · 설치된 버전과 .d.ts 읽기. 판단은 lint.ts
import * as vscode from "vscode";
import type { Library } from "../../src/types/item";
import { OPTION_SCOPES } from "./options";
import { lint, scriptOnly, type Finding, type LintEnv, type LintLang } from "./lint";
import { SKIP_TYPE_DIRS, TYPED_ROOT, typeKeys, type TypedLib, type TypeKeys } from "./types";

/** 라이브러리 → npm 패키지 (scripts/check-versions.mjs의 NPM 표와 같아요) */
const NPM: Record<Library, string> = { swiper: "swiper", gsap: "gsap", lenis: "lenis", jquery: "jquery", react: "react", sass: "sass" };
/** .d.ts를 이보다 많이 읽지 않아요 (Swiper 14 약 130개) */
const MAX_DTS = 400;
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

type Project = Pick<LintEnv, "installed" | "types">;

async function readText(uri: vscode.Uri): Promise<string | undefined> {
  try {
    return new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
  } catch {
    return undefined;
  }
}

/** 문서 폴더에서 위로 올라가며 node_modules/<이름> 찾기 (모노레포 끌어올림 대응) */
async function findPackage(dir: vscode.Uri, name: string): Promise<{ root: vscode.Uri; version: string } | undefined> {
  for (let d = dir, i = 0; i < 30; i++) {
    const root = vscode.Uri.joinPath(d, "node_modules", name);
    const pkg = await readText(vscode.Uri.joinPath(root, "package.json"));
    if (pkg !== undefined) {
      try {
        const version = JSON.parse(pkg).version;
        if (typeof version === "string") return { root, version };
      } catch {
        /* 깨진 package.json은 없는 걸로 */
      }
    }
    const parent = vscode.Uri.joinPath(d, "..");
    if (parent.path === d.path) return undefined;
    d = parent;
  }
  return undefined;
}

/** 패키지 안 .d.ts 글자들 (프레임워크 래퍼 폴더는 빼요) */
async function readDts(root: vscode.Uri): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: vscode.Uri) => {
    let entries: [string, vscode.FileType][];
    try {
      entries = await vscode.workspace.fs.readDirectory(dir);
    } catch {
      return;
    }
    for (const [name, type] of entries) {
      if (out.length >= MAX_DTS) return;
      const uri = vscode.Uri.joinPath(dir, name);
      if (type & vscode.FileType.Directory) {
        if (!SKIP_TYPE_DIRS.has(name)) await walk(uri);
      } else if (name.endsWith(".d.ts")) {
        const text = await readText(uri);
        if (text !== undefined) out.push(text);
      }
    }
  };
  await walk(root);
  return out;
}

/** 폴더 기준 설치된 라이브러리 버전 (AI 규칙 파일 만들기에서도 사용) */
export async function installedVersions(dir: vscode.Uri): Promise<Partial<Record<Library, string>>> {
  const installed: Partial<Record<Library, string>> = {};
  await Promise.all(
    (Object.keys(NPM) as Library[]).map(async (lib) => {
      const found = await findPackage(dir, NPM[lib]);
      if (found) installed[lib] = found.version;
    })
  );
  return installed;
}

async function loadProject(dir: vscode.Uri): Promise<Project> {
  const installed: Partial<Record<Library, string>> = {};
  const types: Partial<Record<TypedLib, TypeKeys>> = {};
  await Promise.all(
    (Object.keys(NPM) as Library[]).map(async (lib) => {
      const found = await findPackage(dir, NPM[lib]);
      if (!found) return;
      installed[lib] = found.version;
      if (lib in TYPED_ROOT) {
        const known = (OPTION_SCOPES.get(lib) ?? []).map((e) => e.key);
        const keys = typeKeys(lib as TypedLib, await readDts(found.root), known);
        if (keys) types[lib as TypedLib] = keys;
      }
    })
  );
  return { installed, types };
}

/** 폴더별 캐시. package.json이 바뀌면 비워요 */
const projects = new Map<string, Promise<Project>>();

function projectOf(doc: vscode.TextDocument): Promise<Project> {
  if (doc.isUntitled) return Promise.resolve({});
  const dir = vscode.Uri.joinPath(doc.uri, "..");
  const key = dir.toString();
  let p = projects.get(key);
  if (!p) {
    p = loadProject(dir).catch(() => ({}));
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
