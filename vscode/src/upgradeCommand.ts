// 명령 "keydocs: 버전 올리기 미리 보기": 라이브러리 · 버전을 고르면 계획(upgrade.ts)을 마크다운으로 열고, 1단계 수정은 원할 때만
import * as vscode from "vscode";
import { allItems } from "../../src/data";
import { parseRange } from "../../src/lib/version";
import type { Library } from "../../src/types/item";
import { MAX_FILES, SKIP_DIRS } from "./baseline";
import { CHECK_EXTS, langOf } from "./check";
import { asVersion, emptyConfig, findConfig } from "./config";
import { vsFs } from "./diagnostics";
import { LIB_LABEL } from "./lint";
import { tr } from "./messages";
import type { PageVersions } from "./pageVersions";
import { loadProject } from "./project";
import { formatPlan, planUpgrade, prepare } from "./upgrade";
import { sortSources, upgradeFiles } from "./upgradeFiles";
import { shownVersion } from "./vendor";

const MAX_CHARS = 1_000_000;
const PARALLEL = 32;

/** 데이터 기준 버전: 처음 적혀 있는 값으로 */
function suggested(lib: Library): string {
  const item = allItems.find((i) => "library" in i && i.library?.name === lib);
  return (item && "library" in item && item.library && parseRange(item.library.versionRange)?.min) || (lib === "tailwind" ? "4.0" : "");
}

/** 폴더마다 한 번만 */
function perDir<T>(load: (dir: vscode.Uri) => Promise<T>) {
  const cache = new Map<string, Promise<T>>();
  return (path: string, base: vscode.Uri) => {
    const dir = vscode.Uri.joinPath(base.with({ path }), "..");
    let p = cache.get(dir.path);
    if (!p) cache.set(dir.path, (p = load(dir)));
    return p;
  };
}

async function readAll(folder: vscode.WorkspaceFolder, token: vscode.CancellationToken) {
  const files = `**/*.{${CHECK_EXTS.map((e) => e.slice(1)).join(",")}}`;
  const uris = (await vscode.workspace.findFiles(new vscode.RelativePattern(folder, files), `**/{${[...SKIP_DIRS].join(",")},.*}/**`, MAX_FILES)).filter((u) => langOf(u.path) || /\.min\.js$/i.test(u.path));
  const all = new Map<string, string>();
  for (let i = 0; i < uris.length && !token.isCancellationRequested; i += PARALLEL) {
    await Promise.all(
      uris.slice(i, i + PARALLEL).map(async (uri) => {
        // 저장 안 한 글자가 있으면 그걸로
        const open = vscode.workspace.textDocuments.find((d) => d.uri.path === uri.path);
        const text = open ? open.getText() : await vsFs.readText(uri);
        if (text !== undefined && text.length <= MAX_CHARS) all.set(uri.path, text);
      })
    );
  }
  return sortSources(all);
}

/** target: 탐색기에서 폴더를 눌러 실행하면 그 폴더 페이지만 */
export async function previewUpgrade(pageVersions: PageVersions, target?: vscode.Uri) {
  const folder = target ? vscode.workspace.getWorkspaceFolder(target) : (vscode.workspace.workspaceFolders?.length ?? 0) > 1 ? await vscode.window.showWorkspaceFolderPick() : vscode.workspace.workspaceFolders?.[0];
  if (!folder) return void vscode.window.showWarningMessage(tr("keydocs: 폴더를 먼저 열어 주세요", "keydocs: open a folder first"));
  const title = tr("keydocs: 버전 올리기 미리 보기", "keydocs: Preview Upgrade");
  const picked = await vscode.window.showQuickPick(
    (Object.keys(LIB_LABEL) as Library[]).map((lib) => ({ label: LIB_LABEL[lib], lib })),
    { title, placeHolder: tr("올릴 라이브러리", "Library to upgrade") }
  );
  if (!picked) return;
  const to = await vscode.window.showInputBox({
    title,
    prompt: tr(`${picked.label}를 어느 버전으로 올릴지 (예: 3.7.1). 파일은 바꾸지 않음`, `Version to upgrade ${picked.label} to (e.g. 3.7.1). No files are changed`),
    value: suggested(picked.lib),
    validateInput: (v) => (/^\d+(?:\.\d+){0,2}$/.test(v.trim()) ? undefined : tr("숫자로 된 버전 (예: 4.0)", "Enter a version number (e.g. 4.0)")),
  });
  if (!to) return;
  const version = asVersion(to.trim());

  const files = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: tr("keydocs: 프로젝트 읽는 중", "keydocs: reading the project"), cancellable: true }, async (_, token) => {
    const [sources, versions] = await Promise.all([readAll(folder, token), pageVersions.of(folder.uri.with({ path: folder.uri.path + "/index.html" }))]);
    if (token.isCancellationRequested) return undefined;
    const projects = perDir((dir) => loadProject(vsFs, dir).catch(() => ({})));
    const configs = perDir((dir) => findConfig(vsFs, dir).catch(emptyConfig));
    const scope = target && target.path !== folder.uri.path ? target.path + "/" : undefined;
    return upgradeFiles(picked.lib, {
      ...sources,
      versions,
      projectOf: (p) => projects(p, folder.uri),
      configOf: (p) => configs(p, folder.uri),
      inScope: (p) => !scope || p.startsWith(scope),
      shown: (p) => p.slice(folder.uri.path.length + 1),
    });
  });
  if (!files) return;

  const plan = planUpgrade(files.map((f) => f.file), picked.lib, version);
  // 미리 보기는 /로 시작하는 경로를 첫 번째 작업 폴더 기준으로 열어요 (file://은 막힘). 다른 폴더면 링크 없이
  const linkOf = folder.index === 0 ? (file: string, line: number) => `/${encodeURI(file)}#L${line}` : undefined;
  const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: formatPlan(plan, { linkOf }) });
  // 정리된 화면으로. 원문은 저장하거나 복사할 수 있게 탭으로 남겨 둬요
  await vscode.window.showTextDocument(doc, { preview: false });
  await vscode.commands.executeCommand("markdown.showPreview", doc.uri);

  const ready = files.map((f) => ({ ...f, next: prepare(f.file, picked.lib, version) })).filter((f) => f.next.count);
  if (!ready.length) return;
  const count = ready.reduce((n, f) => n + f.next.count, 0);
  const fix = tr(`${count}곳 먼저 고치기`, `Fix ${count} now`);
  const answer = await vscode.window.showInformationMessage(
    tr(
      `keydocs: 1단계 ${count}곳(파일 ${ready.length}개)은 지금 버전에서도 되는 코드로 자동 수정 가능`,
      `keydocs: ${count} step 1 changes in ${ready.length} ${ready.length === 1 ? "file" : "files"} can be fixed now. The new code also works on your current version`
    ),
    fix
  );
  if (answer !== fix) return;
  const edit = new vscode.WorkspaceEdit();
  for (const { path, next } of ready) {
    // 계획을 보는 사이 바뀐 파일은 건너뛰기. 저장은 사용자가 확인하고 직접
    const open = await vscode.workspace.openTextDocument(folder.uri.with({ path }));
    const before = files.find((f) => f.path === path)!.file.text;
    if (open.getText().replace(/\r\n/g, "\n") !== before.replace(/\r\n/g, "\n") || before.includes("\uFFFD")) continue;
    edit.replace(open.uri, new vscode.Range(open.positionAt(0), open.positionAt(open.getText().length)), next.text);
  }
  const done = await vscode.workspace.applyEdit(edit);
  if (done) void vscode.window.showInformationMessage(tr(`keydocs: 파일 ${edit.size}개 수정, 저장 전. ${picked.label} ${shownVersion(plan.from[0][0])}에서 확인 후 먼저 배포`, `keydocs: changed ${edit.size} ${edit.size === 1 ? "file" : "files"}, not saved yet. Test them on ${picked.label} ${shownVersion(plan.from[0][0])} and ship them first`));
}
