// 코드 검사 엔진: VS Code 없이 쓰는 입구 (IntelliJ 플러그인이 JCEF 안에서 돌려요). 판단은 전부 check.ts · fix.ts와 공용,
// 여기는 파일 읽기를 받아서 버전 색인 · 설정 캐시를 들고 있는 일만 (VS Code의 diagnostics.ts · pageVersions.ts 자리)
import type { Library } from "../../src/types/item";
import { applyRuleOff, CONFIG_FILE } from "./baseline";
import { analyze, langOf, type FileKind } from "./check";
import { asVersion, findConfig, type LoadedConfig } from "./config";
import { disableComment } from "./disable";
import { editsOf, fixable, fixEdits } from "./fix";
import { includedTexts } from "./include";
import { LIB_LABEL, usesLibrary, type Finding } from "./lint";
import { setDiagLang, tr, type DiagLang } from "./messages";
import { mixedWithout, usesLabel, type Mixed } from "./mixed";
import { loadProject, type Project, type ProjectFs } from "./project";
import type { FixEdit } from "./reactFix";
import { indexFiles, updateIndex } from "./scan";
import { formatPlan, planUpgrade, prepare } from "./upgrade";
import { sortSources, upgradeFiles } from "./upgradeFiles";
import { isExternalCode, isLibraryFile, isVendorCandidate, scriptSrcs, shownVersion, versionsFromIndex, type ProjectIndex, type ProjectVersions } from "./vendor";

/** 에디터가 넘겨주는 파일 창구. 경로는 전부 "/"로 나눈 절대 경로 */
export type EngineHost = {
  readText(path: string): Promise<string | undefined>;
  readDir(path: string): Promise<[string, boolean][] | undefined>;
  /** 버전 색인에 쓸 파일(html · htm · jsp · php · js) 경로. node_modules 같은 폴더는 빼고 */
  listFiles(root: string): Promise<string[]>;
  /** 검사할 수 있는 파일 전부 + .min.js (버전 올리기 계획용) */
  listAll(root: string): Promise<string[]>;
};

export type EngineFix = { title: string; edits: FixEdit[] };
export type EngineFinding = Pick<Finding, "start" | "end" | "severity" | "code" | "message" | "deprecated" | "docsUrl"> & { fixes: EngineFix[] };
export type EngineResult = {
  /** 상태 표시줄용: "jQuery 1.12.4" */
  versions: string[];
  findings: EngineFinding[];
  /** "이 파일에서 모두 고치기" */
  fixAll: FixEdit[];
};

const parentOf = (path: string): string | undefined => {
  const at = path.lastIndexOf("/");
  return at > 0 ? path.slice(0, at) : undefined;
};

export type EngineUpgrade = { markdown: string; ready: { path: string; before: string; after: string; count: number }[] };

const READ_AT_ONCE = 200;
const MAX_CHARS = 1_000_000;

/** 여러 라이브러리 버전에 영향을 주는 파일. 잠금 파일은 npm install이 끝날 때 쓰여서 새 버전을 다시 읽을 신호 */
const PACKAGE_FILE = /\/(?:package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/;
const INDEXED = /\.(?:html?|jsp|php|js)$/i;

/** 색인과 거기서 계산한 버전 (계산도 파일이 많으면 느려서 같이 들고 있어요) */
type Entry = { index: ProjectIndex; versions: ProjectVersions };
const entryOf = (index: ProjectIndex): Entry => ({ index, versions: versionsFromIndex(index) });
const EMPTY = entryOf({ pages: [], scripts: [], vendors: [], roots: [] });

export function createEngine(host: EngineHost, roots: string[], lang: DiagLang) {
  setDiagLang(lang);
  const fs: ProjectFs<string> = { readText: host.readText, readDir: host.readDir, join: (at, ...parts) => [at, ...parts].join("/"), parent: parentOf };
  const projects = new Map<string, Promise<Project>>();
  const configs = new Map<string, Promise<LoadedConfig<string>>>();
  const indexes = new Map<string, Promise<Entry>>();

  /** 폴더마다 한 번만 계산 */
  function cached<T>(map: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
    let p = map.get(key);
    if (!p) map.set(key, (p = load()));
    return p;
  }
  const rootOf = (path: string) => roots.filter((r) => path.startsWith(r + "/")).sort((a, b) => b.length - a.length)[0];

  async function versionsOf(path: string): Promise<ProjectVersions> {
    const root = rootOf(path);
    if (!root) return EMPTY.versions;
    const build = async () => entryOf(await indexFiles(await host.listFiles(root), host.readText, [root]));
    return (await cached(indexes, root, () => build().catch(() => EMPTY))).versions;
  }

  const usedVersions = (text: string, kind: FileKind, installed: Partial<Record<Library, string>>, mixed: Mixed) => {
    const loads = kind.markup ? scriptSrcs(text).join(" ").toLowerCase() : "";
    return (Object.keys(LIB_LABEL) as Library[]).flatMap((lib) =>
      installed[lib] && (usesLibrary(lib, text, { lang: kind.lang, installed }) || loads.includes(lib)) ? [`${LIB_LABEL[lib]} ${mixed[lib] ? usesLabel(mixed[lib]) : shownVersion(installed[lib])}`] : []
    );
  };

  function fixesOf(text: string, f: Finding, all: Finding[], kind: FileKind): EngineFix[] {
    const out: EngineFix[] = [];
    if (f.fix) out.push({ title: f.fix.title, edits: editsOf(f) });
    const same = all.filter((x) => x.code === f.code);
    const count = fixable(text, same).length;
    if (count > 1) out.push({ title: tr(`이 파일의 같은 문제 ${count}곳 모두 고치기`, `Fix all ${count} of these in this file`), edits: fixEdits(text, same) });
    const { at, text: comment } = disableComment(text, f.start, f.code, kind);
    out.push({ title: tr("이 줄에서 무시", "Ignore on this line"), edits: [{ start: at, end: at, text: comment }] });
    return out;
  }

  return {
    async check(path: string, text: string): Promise<EngineResult> {
      const kind = langOf(path);
      if (!kind || isLibraryFile(path) || isExternalCode(text)) return { versions: [], findings: [], fixAll: [] };
      const dir = parentOf(path) ?? "";
      const [project, config, pages, included] = await Promise.all([
        cached(projects, dir, () => loadProject(fs, dir).catch((): Project => ({}))),
        cached(configs, dir, () => findConfig(fs, dir)),
        kind.lang === "scss" || kind.lang === "css" ? undefined : versionsOf(path),
        includedTexts(fs, dir, text),
      ]);
      // 편집 중인 페이지는 저장 전 글자의 <script>로. 우선순위: node_modules > 페이지 > keydocs.json (analyze에서)
      const installed = { ...pages?.versionsOf(path, kind.markup ? scriptSrcs(text) : undefined), ...project.installed };
      const mixed = mixedWithout(pages?.mixedOf(path) ?? {}, project.installed);
      const found = analyze(text, kind, { ...project, installed }, { resolveSrc: pages?.resolveSrc, config, included, ownBaselineOnly: true, mixed });
      return {
        versions: usedVersions(text, kind, installed, mixed),
        findings: found.map((f) => ({
          start: f.start,
          end: f.end,
          severity: f.severity,
          code: f.code,
          message: f.message,
          deprecated: f.deprecated,
          docsUrl: f.docsUrl,
          fixes: fixesOf(text, f, found, kind),
        })),
        fixAll: fixEdits(text, found),
      };
    },

    /** 파일이 생김 · 바뀜 · 지워짐. 검사 결과가 달라질 수 있으면 true */
    async changed(path: string, exists: boolean): Promise<boolean> {
      if (PACKAGE_FILE.test(path)) {
        projects.clear();
        return true;
      }
      if (path.endsWith("/" + CONFIG_FILE)) {
        configs.clear();
        return true;
      }
      const root = rootOf(path);
      const now = root && indexes.get(root);
      if (!root || !now || !INDEXED.test(path)) return false;
      const { index } = await now;
      // 팀 스크립트는 경로만 쓰니까 내용이 바뀐 건 상관없음
      if (exists && index.scripts.includes(path) && !isVendorCandidate(path)) return false;
      indexes.set(root, indexes.get(root)!.then(async (e) => entryOf(await updateIndex(e.index, path, exists, host.readText))));
      return true;
    },

    /**
     * 버전 올리기 계획. scope: 이 폴더 페이지만 (없으면 프로젝트 전체). 마크다운과, 1단계로 먼저 고칠 수 있는 파일들
     */
    async upgrade(lib: Library, to: string, root: string, scope?: string): Promise<EngineUpgrade> {
      const target = asVersion(to);
      const all = new Map<string, string>();
      const paths = (await host.listAll(root)).filter((p) => langOf(p) || /\.min\.js$/i.test(p));
      for (let i = 0; i < paths.length; i += READ_AT_ONCE)
        await Promise.all(paths.slice(i, i + READ_AT_ONCE).map(async (p) => {
          const text = await host.readText(p);
          if (text !== undefined && text.length <= MAX_CHARS) all.set(p, text.replace(/\r\n/g, "\n"));
        }));
      const files = await upgradeFiles(lib, {
        ...sortSources(all),
        versions: await versionsOf(root + "/index.html"),
        projectOf: (p) => cached(projects, parentOf(p) ?? "", () => loadProject(fs, parentOf(p) ?? "").catch((): Project => ({}))),
        configOf: (p) => cached(configs, parentOf(p) ?? "", () => findConfig(fs, parentOf(p) ?? "")),
        inScope: (p) => !scope || p.startsWith(scope + "/"),
        shown: (p) => p.slice(root.length + 1),
      });
      const ready = files.flatMap(({ path, file }) => {
        const next = prepare(file, lib, target);
        // UTF-8이 아닌 파일은 여기서 읽은 글자가 깨져 있어서 빼요
        return next.count && !file.text.includes("\uFFFD") ? [{ path, before: file.text, after: next.text, count: next.count }] : [];
      });
      return { markdown: formatPlan(planUpgrade(files.map((f) => f.file), lib, target)), ready };
    },

    /** 규칙 끄기: 고칠 keydocs.json 경로 · 새 글자 (가장 가까운 것, 없으면 프로젝트 맨 위에 새로). JSON이 깨졌으면 오류 */
    async ruleOff(path: string, rule: string): Promise<{ path: string; text: string }> {
      const dir = parentOf(path) ?? "";
      const at = (await findConfig(fs, dir)).at;
      return { path: at ?? `${rootOf(path) ?? dir}/${CONFIG_FILE}`, text: applyRuleOff(at && (await host.readText(at)), rule) };
    },
  };
}
