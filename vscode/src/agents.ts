// 명령 "keydocs: AI 규칙 파일 만들기" 화면: 폴더 · 라이브러리 · 팀 컨벤션 고르기 → AGENTS.md · CLAUDE.md 쓰기. 글자는 rules.ts
import * as vscode from "vscode";
import type { Library } from "../../src/types/item";
import { installedVersions } from "./diagnostics";
import { LIB_LABEL } from "./lint";
import { baseline, CONVENTIONS, LIBRARIES, previousChoices, rulesBlock, upsertBlock, withClaudeImport, type Convention } from "./rules";

type Choice = vscode.QuickPickItem & ({ lib: Library; version?: string } | { convention: Convention });

async function readText(uri: vscode.Uri): Promise<string | undefined> {
  try {
    return new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
  } catch {
    return undefined;
  }
}
const write = (uri: vscode.Uri, text: string) => vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(text));

export async function makeAgentRules() {
  const folder =
    vscode.workspace.workspaceFolders?.length === 1
      ? vscode.workspace.workspaceFolders[0]
      : await vscode.window.showWorkspaceFolderPick({ placeHolder: "AI 규칙 파일을 만들 폴더" });
  if (!folder) {
    if (!vscode.workspace.workspaceFolders?.length) vscode.window.showWarningMessage("keydocs: 폴더를 먼저 열어 주세요");
    return;
  }
  const agentsUri = vscode.Uri.joinPath(folder.uri, "AGENTS.md");
  const claudeUri = vscode.Uri.joinPath(folder.uri, "CLAUDE.md");
  const [agents, claude, installed] = await Promise.all([readText(agentsUri), readText(claudeUri), installedVersions(folder.uri)]);
  const prev = previousChoices(agents);

  // 설치된 라이브러리는 기본 선택, 지난번에 고른 것도 다시 선택. 컨벤션은 지난번에 고른 것만
  const libItems: Choice[] = LIBRARIES.map((lib) => ({
    label: LIB_LABEL[lib],
    description: installed[lib] ? `설치됨 ${installed[lib]}` : `설치 정보 없음 · v${baseline(lib)} 기준`,
    picked: !!installed[lib] || !!prev.libs?.includes(lib),
    lib,
    version: installed[lib],
  }));
  const convItems: Choice[] = (Object.keys(CONVENTIONS) as Convention[]).map((c) => ({
    label: CONVENTIONS[c].label,
    description: CONVENTIONS[c].description,
    picked: !!prev.conventions?.includes(c),
    convention: c,
  }));
  const picked = await vscode.window.showQuickPick<Choice>(
    [
      { label: "라이브러리", kind: vscode.QuickPickItemKind.Separator } as Choice,
      ...libItems,
      { label: "팀 컨벤션 (선택)", kind: vscode.QuickPickItemKind.Separator } as Choice,
      ...convItems,
    ],
    { canPickMany: true, title: "keydocs: AI 규칙 파일 만들기", placeHolder: "AGENTS.md에 넣을 것 (CDN으로 쓰는 라이브러리도 골라 주세요)" }
  );
  if (!picked) return;

  const block = rulesBlock({
    libs: picked.flatMap((p) => ("lib" in p ? [{ lib: p.lib, version: p.version }] : [])),
    conventions: picked.flatMap((p) => ("convention" in p ? [p.convention] : [])),
  });
  await write(agentsUri, upsertBlock(agents, block));
  const nextClaude = withClaudeImport(claude);
  if (nextClaude !== undefined) await write(claudeUri, nextClaude);

  const OPEN = "AGENTS.md 열기";
  const done = `keydocs: AGENTS.md ${agents === undefined ? "생성" : "갱신"}${
    nextClaude === undefined ? "" : claude === undefined ? " · CLAUDE.md 생성(@AGENTS.md)" : " · CLAUDE.md 맨 위에 @AGENTS.md 추가"
  }`;
  if ((await vscode.window.showInformationMessage(done, OPEN)) === OPEN) {
    await vscode.window.showTextDocument(agentsUri);
  }
}
