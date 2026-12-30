// 프로젝트 파일 목록 → 버전 색인(ProjectIndex). 버전 판단에 쓰는 것만 읽어요: 페이지(<script src>) · 라이브러리 파일(맨 위 주석).
// 스크립트는 어느 페이지가 불러오는지만 알면 돼서 경로만. 파일 읽기는 주입 (VS Code 확장 · CLI config 명령 공용)
import { langOf } from "./check";
import { includePaths } from "./include";
import { isThirdParty, isVendorCandidate, scriptSrcs, vendorDirsOf, versionFromBanner, versionFromName, type Found, type ProjectIndex } from "./vendor";

type Read = (path: string) => Promise<string | undefined>;

const MAX_CHARS = 1_000_000;
/** 한 번에 여는 파일 수 (수천 개를 한꺼번에 열지 않게) */
const PARALLEL = 32;

const isPage = (path: string) => /\.(?:html?|jsp|php)$/i.test(path);
const isScript = (path: string) => {
  // .min.js는 검사는 안 해도, 어느 페이지가 불러오는지는 알아야 해요 (압축된 플러그인)
  const kind = langOf(path.replace(/\.min\.js$/i, ".js"));
  return !!kind && !kind.markup && kind.lang !== "scss" && kind.lang !== "css";
};
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** 순서를 지키면서 PARALLEL개씩 */
async function mapLimit<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker));
  return out;
}

async function vendorEntry(path: string, read: Read): Promise<[string, Found | null]> {
  const byName = versionFromName(path);
  if (byName) return [path, byName];
  const text = await read(path);
  return [path, (text !== undefined && versionFromBanner(text)) || null];
}

type Page = { path: string; srcs: string[]; includes: string[] };

async function readPage(path: string, read: Read, vendorDirs: Set<string>): Promise<Page[]> {
  const text = await read(path);
  if (text === undefined || text.length > MAX_CHARS || isThirdParty(path, text, true, vendorDirs)) return [];
  return [{ path, srcs: scriptSrcs(text), includes: includePaths(text) }];
}

const pagesOf = (list: Page[]): [string, string[]][] => list.map((p) => [p.path, p.srcs]);
const includesOf = (list: Page[]): [string, string[]][] => list.flatMap((p) => (p.includes.length ? [[p.path, p.includes] as [string, string[]]] : []));

export async function indexFiles(paths: string[], read: Read, roots: string[]): Promise<ProjectIndex> {
  const vendors = await mapLimit(paths.filter((p) => isVendorCandidate(nameOf(p))), (p) => vendorEntry(p, read));
  const vendorDirs = vendorDirsOf(vendors.map(([p]) => p));
  const pages = (await mapLimit(paths.filter(isPage), (p) => readPage(p, read, vendorDirs))).flat();
  return { pages: pagesOf(pages), includes: includesOf(pages), scripts: paths.filter(isScript), vendors, roots };
}

/** 파일 하나가 생김 · 바뀜 · 지워짐(exists: false) → 그 파일만 다시 읽은 새 색인 */
export async function updateIndex(index: ProjectIndex, path: string, exists: boolean, read: Read): Promise<ProjectIndex> {
  const others = <T>(list: [string, T][]) => list.filter(([p]) => p !== path);
  const vendors = others(index.vendors);
  const pages = others(index.pages);
  const includes = others(index.includes ?? []);
  const scripts = index.scripts.filter((p) => p !== path);
  if (exists) {
    if (isVendorCandidate(nameOf(path))) vendors.push(await vendorEntry(path, read));
    if (isPage(path)) {
      const page = await readPage(path, read, vendorDirsOf(vendors.map(([p]) => p)));
      pages.push(...pagesOf(page));
      includes.push(...includesOf(page));
    }
    if (isScript(path)) scripts.push(path);
  }
  return { ...index, pages, includes, scripts, vendors };
}
