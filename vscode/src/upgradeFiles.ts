import type { Library } from "../../src/types/item";
import type { KeydocsConfig } from "./config";
import type { Project } from "./project";
import type { UpgradeFile } from "./upgrade";
import { langOf } from "./check";
import { isMinifiedPlugin } from "./minified";
import { isLibraryFile, isThirdParty, isVendorCandidate, vendorDirsOf, type ProjectVersions } from "./vendor";

export type UpgradeSource = {
  texts: Map<string, string>;
  external: Map<string, string>;
  minified: Map<string, string>;
  versions: ProjectVersions;
  projectOf(path: string): Promise<Project>;
  configOf(path: string): Promise<KeydocsConfig>;
  inScope(path: string): boolean;
  shown(path: string): string;
};

export function sortSources(all: Map<string, string>): Pick<UpgradeSource, "texts" | "external" | "minified"> {
  const out = { texts: new Map<string, string>(), external: new Map<string, string>(), minified: new Map<string, string>() };
  const vendorDirs = vendorDirsOf([...all.keys()].filter((p) => isVendorCandidate(p.slice(p.lastIndexOf("/") + 1))));
  for (const [path, text] of all) {
    if (/\.min\.js$/i.test(path)) {
      if (isMinifiedPlugin(path, text)) out.minified.set(path, text);
    } else (isThirdParty(path, text, !!langOf(path)?.markup, vendorDirs) ? out.external : out.texts).set(path, text);
  }
  return out;
}

/** 라이선스 주석이 없는 플러그인 판별 */
const isPlugin = (path: string, text: string) => /(?:^|[\\/])jquery\.[^\\/]+\.js$/i.test(path) && /\.fn\b/.test(text);

/** GSAP 2는 플러그인마다 별도 파일 */
const GSAP_OWN = /(?:^|[\\/])(?:gsap-core|TweenMax|TweenLite|TimelineMax|TimelineLite|EasePack|jquery\.gsap|(?:Attr|Bezier|ColorProps|CSS|CSSRule|DirectionalRotation|Easel|EndArray|Modifiers|Pixi|RoundProps|ScrollTo|Text|MotionPath|Inertia|ThrowProps|MorphSVG|DrawSVG)Plugin|ScrollTrigger|ScrollSmoother|SplitText|Draggable)(?:\.min)?\.js$/;

/** 통째로 교체되는 라이브러리 원본. jquery-ui 등 플러그인은 검사 대상 */
const isOwnSource = (lib: Library, path: string) => (lib === "gsap" && GSAP_OWN.test(path)) || new RegExp(String.raw`(?:^|[\\/])${lib}(?:-bundle)?(?:[.-]\d[\d.]*)?(?:\.slim)?(?:\.min)?\.js$`, "i").test(path);

export async function upgradeFiles(lib: Library, src: UpgradeSource): Promise<{ path: string; file: UpgradeFile }[]> {
  const out: { path: string; file: UpgradeFile }[] = [];
  const libOf = (v: object) => (v as Partial<Record<Library, string>>)[lib];
  for (const [path, raw] of [...src.texts, ...src.external, ...src.minified]) {
    if (isOwnSource(lib, path)) continue;
    const users = src.versions.pagesOf(path);
    if (users.length ? !users.some((u) => src.inScope(u.page)) : !src.inScope(path)) continue;
    const project = await src.projectOf(path);
    const byPage = src.versions.versionsOf(path);
    const npm = project.installed?.[lib];
    const versionsIn = (inside: boolean) => [...new Set(users.filter((u) => src.inScope(u.page) === inside).flatMap((u) => libOf(u.versions) ?? []))];
    const loaded = versionsIn(true);
    const guess = libOf(byPage);
    const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
    out.push({
      path,
      file: {
        file: src.shown(path),
        text,
        // node_modules > 페이지가 불러오는 버전 > 주변에서 추정한 버전
        current: npm ? [npm] : loaded.length ? loaded : guess ? [guess] : [],
        keep: npm ? [] : versionsIn(false),
        project: { ...project, installed: { ...byPage, ...project.installed } },
        opts: { config: await src.configOf(path) },
        shared: users.some((u) => !src.inScope(u.page)),
        external: src.external.has(path) || src.minified.has(path) || isLibraryFile(path) || isPlugin(path, text),
        minified: src.minified.has(path),
      },
    });
  }
  return out;
}
