// 버전 올리기 계획에 넣을 파일 고르기: 올리는 범위(폴더)의 페이지가 쓰는 파일과, 그 페이지들이 지금 쓰는 버전.
// 파일 읽기는 밖에서 (CLI는 node:fs, VS Code는 workspace.fs)
import type { Library } from "../../src/types/item";
import type { KeydocsConfig } from "./config";
import type { Project } from "./project";
import type { UpgradeFile } from "./upgrade";
import { langOf } from "./check";
import { isMinifiedPlugin } from "./minified";
import { isLibraryFile, isThirdParty, isVendorCandidate, vendorDirsOf, type ProjectVersions } from "./vendor";

export type UpgradeSource = {
  /** 팀 코드 · 외부 코드(플러그인): 경로 → 글자 */
  texts: Map<string, string>;
  external: Map<string, string>;
  /** 압축된 jQuery 플러그인 (isMinifiedPlugin) */
  minified: Map<string, string>;
  versions: ProjectVersions;
  projectOf(path: string): Promise<Project>;
  configOf(path: string): Promise<KeydocsConfig>;
  /** 올리는 범위 안인지 */
  inScope(path: string): boolean;
  /** 화면에 보일 경로 */
  shown(path: string): string;
};

/** 읽은 파일들을 팀 코드 · 외부 코드 · 압축된 플러그인으로 */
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

/** jquery.이름.js로 $.fn에 기능을 더하는 파일: 라이선스 주석이 없어도 받아 온 플러그인으로 봐요 (고치지 말고 새 버전으로) */
const isPlugin = (path: string, text: string) => /(?:^|[\\/])jquery\.[^\\/]+\.js$/i.test(path) && /\.fn\b/.test(text);

/** GSAP 2는 파일 이름이 gsap.js가 아니에요 (TweenMax.js 하나 · 플러그인마다 따로) */
const GSAP_OWN = /(?:^|[\\/])(?:gsap-core|TweenMax|TweenLite|TimelineMax|TimelineLite|EasePack|jquery\.gsap|(?:Attr|Bezier|ColorProps|CSS|CSSRule|DirectionalRotation|Easel|EndArray|Modifiers|Pixi|RoundProps|ScrollTo|Text|MotionPath|Inertia|ThrowProps|MorphSVG|DrawSVG)Plugin|ScrollTrigger|ScrollSmoother|SplitText|Draggable)(?:\.min)?\.js$/;

/** 올리는 라이브러리 자신: 통째로 바뀌는 파일이라 볼 게 없어요. 그 위에서 도는 것(jquery-ui · owl.carousel)은 봐야 해요 */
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
        // node_modules > 페이지가 실제로 불러오는 버전들 > 근처에서 짐작한 버전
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
