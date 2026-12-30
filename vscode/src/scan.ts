// 버전 색인 생성. 스크립트는 경로만 필요
import { langOf } from "./check";
import { includePaths } from "./include";
import { isThirdParty, isVendorCandidate, scriptSrcs, vendorDirsOf, versionFromBanner, versionFromName, type Found, type ProjectIndex } from "./vendor";

type Read = (path: string) => Promise<string | undefined>;

const MAX_CHARS = 1_000_000;
const PARALLEL = 32;

const isPage = (path: string) => /\.(?:html?|jsp|php)$/i.test(path);
const isScript = (path: string) => {
  // 압축 플러그인을 불러오는 페이지 확인용
  const kind = langOf(path.replace(/\.min\.js$/i, ".js"));
  return !!kind && !kind.markup && kind.lang !== "scss" && kind.lang !== "css";
};
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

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

/** exists: false면 삭제 */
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
