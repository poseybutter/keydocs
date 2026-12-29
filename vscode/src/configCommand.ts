// 명령 "keydocs: 프로젝트 설정 맞추기" 화면: 프로젝트에서 찾은 버전과 keydocs.json 비교 → 고른 것만 반영. 판단은 baseline.ts
import * as vscode from "vscode";
import { applyBaseline, compareBaseline, CONFIG_FILE, detectLibs, readBaseline, type BaselineRow } from "./baseline";
import { vsFs } from "./diagnostics";
import { LIB_LABEL } from "./lint";
import { tr } from "./messages";
import { shownVersion } from "./vendor";

/** 어디서 알았는지 (영어 화면) */
const whereText = (where: string) =>
  tr(where, where.replace(/(\d+)개 페이지/, "in $1 page(s)").replace("라이브러리 파일", "library file"));

function evidence(row: BaselineRow): string {
  const others = row.info.others?.map(([v, n]) => `${shownVersion(v)} × ${n}`).join(", ");
  return whereText(row.info.where) + (others ? tr(` · 다른 버전도 있음: ${others}`, ` · also found: ${others}`) : "");
}

export async function syncConfig() {
  const folders = vscode.workspace.workspaceFolders;
  const folder =
    folders?.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick({ placeHolder: tr("설정을 맞출 폴더", "Folder to sync settings for") });
  if (!folder) {
    if (!folders?.length) vscode.window.showWarningMessage(tr("keydocs: 폴더를 먼저 열어 주세요", "keydocs: open a folder first"));
    return;
  }
  const uri = vscode.Uri.joinPath(folder.uri, CONFIG_FILE);
  const [text, libs] = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: tr("keydocs: 프로젝트에서 버전 찾는 중", "keydocs: detecting library versions") },
    () => Promise.all([vsFs.readText(uri), detectLibs(vsFs, folder.uri, (u) => u.path)])
  );
  const { baseline, errors } = readBaseline(text);
  if (errors.length) {
    const open = tr("열기", "Open");
    if ((await vscode.window.showErrorMessage(`${CONFIG_FILE}: ${errors.join(" / ")}`, open)) === open) await vscode.window.showTextDocument(uri);
    return;
  }
  const rows = compareBaseline(libs, baseline);
  const changes = rows.filter((r) => r.status !== "same");
  if (!changes.length) {
    vscode.window.showInformationMessage(
      rows.length
        ? tr(`keydocs: ${CONFIG_FILE}이 프로젝트 버전과 같음`, `keydocs: ${CONFIG_FILE} matches the project`)
        : tr("keydocs: 프로젝트에서 라이브러리 버전을 찾지 못함", "keydocs: no library versions found in this project")
    );
    return;
  }
  const picked = await vscode.window.showQuickPick(
    changes.map((row) => ({
      label: LIB_LABEL[row.lib],
      description: row.current === undefined ? tr(`추가: ${row.found}`, `add: ${row.found}`) : `${row.current} → ${row.found}`,
      detail: evidence(row),
      picked: true,
      row,
    })),
    {
      canPickMany: true,
      title: tr("keydocs: 프로젝트 설정 맞추기", "keydocs: Sync Project Settings"),
      placeHolder: tr(`${CONFIG_FILE}에 반영할 항목`, `Choose what to write to ${CONFIG_FILE}`),
    }
  );
  if (!picked?.length) return;
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(applyBaseline(text, picked.map((p) => p.row))));
  const open = tr(`${CONFIG_FILE} 열기`, `Open ${CONFIG_FILE}`);
  const done = tr(`keydocs: ${CONFIG_FILE} 저장`, `keydocs: saved ${CONFIG_FILE}`);
  if ((await vscode.window.showInformationMessage(done, open)) === open) await vscode.window.showTextDocument(uri);
}
