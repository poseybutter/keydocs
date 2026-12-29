// npm 없는 프로젝트의 라이브러리 버전을 에디터에서: 작업 폴더의 페이지 <script src> · 라이브러리 파일로 색인을 한 번 만들고,
// 파일이 바뀌면 그 파일만 다시 읽어요. 판단은 vendor.ts · scan.ts, 여기는 VS Code 파일 목록 · 감시만
import * as vscode from "vscode";
import { MAX_FILES, SKIP_DIRS } from "./baseline";
import type { ProjectFs } from "./project";
import { indexFiles, updateIndex } from "./scan";
import { isVendorCandidate, versionsFromIndex, type ProjectIndex, type ProjectVersions } from "./vendor";

const FILES = "**/*.{html,htm,jsp,php,js}";
const SKIPPED = `**/{${[...SKIP_DIRS].join(",")},.*}/**`;
const EMPTY: ProjectIndex = { pages: [], scripts: [], vendors: [], roots: [] };
/** 저장이 몰릴 때 한 번만 알림 */
const CHANGE_DELAY_MS = 300;

type Entry = { index: ProjectIndex; versions: ProjectVersions };
const entryOf = (index: ProjectIndex): Entry => ({ index, versions: versionsFromIndex(index) });

const inSkippedDir = (path: string) => path.split("/").slice(0, -1).some((d) => SKIP_DIRS.has(d) || d.startsWith("."));

export class PageVersions implements vscode.Disposable {
  private readonly folders = new Map<string, Promise<Entry>>();
  private readonly watcher = vscode.workspace.createFileSystemWatcher(FILES);
  /** 처음 훑는 중인 작업 폴더 */
  private readonly building = new Set<string>();
  private readonly single = entryOf(EMPTY);
  /** 다 만든 색인 (기다리지 않고 바로 쓰는 화면용) */
  private readonly done = new Map<string, Entry>();
  private readonly changes = new vscode.EventEmitter<void>();
  private readonly readies = new vscode.EventEmitter<void>();
  /** 파일이 바뀌어 버전이 달라졌을 수 있음 */
  readonly onDidChange = this.changes.event;
  /** 처음 훑기 끝 */
  readonly onReady = this.readies.event;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly fs: ProjectFs<vscode.Uri>) {
    this.watcher.onDidCreate((uri) => this.refresh(uri, true));
    this.watcher.onDidChange((uri) => this.refresh(uri, true));
    this.watcher.onDidDelete((uri) => this.refresh(uri, false));
  }

  /** 이 파일이 든 작업 폴더의 버전. 폴더 밖 파일 하나만 열었으면 자기 <script> 주소로만 알 수 있어요 */
  async of(uri: vscode.Uri): Promise<ProjectVersions> {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) return this.single.versions;
    const key = folder.uri.toString();
    let entry = this.folders.get(key);
    if (!entry) {
      this.building.add(key);
      entry = this.build(folder)
        .catch(() => this.single)
        .finally(() => this.building.delete(key));
      this.folders.set(key, entry);
      void entry.then((e) => {
        this.done.set(key, e);
        this.readies.fire();
      });
    }
    return (await entry).versions;
  }

  /** 지금 바로 쓸 수 있으면 돌려주고, 아니면 훑기만 시작 (사이드바 · 자동완성이 몇 초 멈추지 않게) */
  peek(uri: vscode.Uri): ProjectVersions | undefined {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) return this.single.versions;
    void this.of(uri);
    return this.done.get(folder.uri.toString())?.versions;
  }

  /** 처음 훑는 중인지 (큰 프로젝트는 몇 초). 그동안은 틀린 버전으로 지적하지 않게 결과를 기다려요 */
  isBuilding(uri: vscode.Uri): boolean {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    return !!folder && this.building.has(folder.uri.toString());
  }

  private async build(folder: vscode.WorkspaceFolder): Promise<Entry> {
    const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, FILES), SKIPPED, MAX_FILES);
    const uris = new Map(found.map((uri) => [uri.path, uri]));
    return entryOf(await indexFiles([...uris.keys()], (path) => this.fs.readText(uris.get(path)!), [folder.uri.path]));
  }

  private refresh(uri: vscode.Uri, exists: boolean) {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    const key = folder?.uri.toString();
    const entry = key && this.folders.get(key);
    // 아직 안 만들었으면 나중에 만들 때 읽혀요
    if (!folder || !key || !entry || inSkippedDir(uri.path.slice(folder.uri.path.length))) return;
    this.folders.set(
      key,
      entry.then(async (now) => {
        // 팀 스크립트는 경로만 쓰니까 내용이 바뀐 건 상관없음
        if (exists && now.index.scripts.includes(uri.path) && !isVendorCandidate(uri.path)) return now;
        const next = entryOf(await updateIndex(now.index, uri.path, exists, () => this.fs.readText(uri)));
        this.done.set(key, next);
        this.changed();
        return next;
      })
    );
  }

  private changed() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.changes.fire(), CHANGE_DELAY_MS);
  }

  dispose() {
    clearTimeout(this.timer);
    this.watcher.dispose();
    this.changes.dispose();
    this.readies.dispose();
  }
}
