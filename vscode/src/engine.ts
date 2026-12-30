import type { Library } from "../../src/types/item";
import { applyRuleOff, CONFIG_FILE } from "./baseline";
import { basisFinder, basisText } from "./basis";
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

export type EngineHost = {
  readText(path: string): Promise<string | undefined>;
  readDir(path: string): Promise<[string, boolean][] | undefined>;
  listFiles(root: string): Promise<string[]>;
  listAll(root: string): Promise<string[]>;
};

export type EngineFix = { title: string; edits: FixEdit[] };
export type EngineFinding = Pick<Finding, "start" | "end" | "severity" | "code" | "message" | "deprecated" | "quiet" | "docsUrl"> & { fixes: EngineFix[]; basis?: string };
export type EngineResult = {
  versions: string[];
  findings: EngineFinding[];
  fixAll: FixEdit[];
};

const parentOf = (path: string): string | undefined => {
  const at = path.lastIndexOf("/");
  return at > 0 ? path.slice(0, at) : undefined;
};

export type EngineUpgrade = { markdown: string; ready: { path: string; before: string; after: string; count: number }[] };

const READ_AT_ONCE = 200;
const MAX_CHARS = 1_000_000;

/** npm install이 끝나면 바뀌는 파일 */
const PACKAGE_FILE = /\/(?:package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/;
const INDEXED = /\.(?:html?|jsp|php|js)$/i;

type Entry = { index: ProjectIndex; versions: ProjectVersions };
const entryOf = (index: ProjectIndex): Entry => ({ index, versions: versionsFromIndex(index) });
const EMPTY = entryOf({ pages: [], scripts: [], vendors: [], roots: [] });

export function createEngine(host: EngineHost, roots: string[], lang: DiagLang) {
  setDiagLang(lang);
  const fs: ProjectFs<string> = { readText: host.readText, readDir: host.readDir, join: (at, ...parts) => [at, ...parts].join("/"), parent: parentOf };
  const projects = new Map<string, Promise<Project>>();
  const configs = new Map<string, Promise<LoadedConfig<string>>>();
  const indexes = new Map<string, Promise<Entry>>();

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
      const installed = { ...pages?.versionsOf(path, kind.markup ? scriptSrcs(text) : undefined), ...project.installed };
      const mixed = mixedWithout(pages?.mixedOf(path) ?? {}, project.installed);
      const found = analyze(text, kind, { ...project, installed }, { resolveSrc: pages?.resolveSrc, config, included, ownBaselineOnly: true, mixed });
      const find = basisFinder({ path, project, pages, liveSrcs: kind.markup ? scriptSrcs(text) : undefined, readText: host.readText });
      const basisLine = async (f: Finding) => {
        const b = await find(f);
        return b && `${basisText(b)} (${b.file.split("/").pop()}${b.line ? `:${b.line}` : ""})`;
      };
      return {
        versions: usedVersions(text, kind, installed, mixed),
        findings: await Promise.all(found.map(async (f) => ({
          start: f.start,
          end: f.end,
          severity: f.severity,
          code: f.code,
          message: f.message,
          deprecated: f.deprecated,
          quiet: f.quiet,
          docsUrl: f.docsUrl,
          basis: await basisLine(f),
          fixes: fixesOf(text, f, found, kind),
        }))),
        fixAll: fixEdits(text, found),
      };
    },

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
      if (exists && index.scripts.includes(path) && !isVendorCandidate(path)) return false;
      indexes.set(root, indexes.get(root)!.then(async (e) => entryOf(await updateIndex(e.index, path, exists, host.readText))));
      return true;
    },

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
        return next.count && !file.text.includes("\uFFFD") ? [{ path, before: file.text, after: next.text, count: next.count }] : [];
      });
      return { markdown: formatPlan(planUpgrade(files.map((f) => f.file), lib, target)), ready };
    },

    async ruleOff(path: string, rule: string): Promise<{ path: string; text: string }> {
      const dir = parentOf(path) ?? "";
      const at = (await findConfig(fs, dir)).at;
      return { path: at ?? `${rootOf(path) ?? dir}/${CONFIG_FILE}`, text: applyRuleOff(at && (await host.readText(at)), rule) };
    },
  };
}
