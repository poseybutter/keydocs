// keydocs.json 기준 버전 비교 · 반영. 버전이 섞인 프로젝트가 많아 자동 덮어쓰기 금지
import type { Library } from "../../src/types/item";
import { langOf } from "./check";
import { CONFIG_FILE, parseConfigText, type Baseline } from "./config";
import { installedVersions, type ProjectFs } from "./project";
import { projectLibs, type LibInfo } from "./session";
import { indexFiles } from "./scan";
import { isVendorCandidate, shownVersion } from "./vendor";

/** cli.ts와 공용. 점(.)으로 시작하는 폴더도 제외 */
export const SKIP_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", "vendor", "target", "fixtures", "__fixtures__"]);
export const MAX_FILES = 30_000;

export async function detectLibs<D>(fs: ProjectFs<D>, root: D, path: (at: D) => string): Promise<LibInfo[]> {
  const files = new Map<string, D>();
  const walk = async (dir: D) => {
    for (const [name, isDir] of (await fs.readDir(dir)) ?? []) {
      if (files.size >= MAX_FILES) return;
      const at = fs.join(dir, name);
      if (!isDir) {
        if (isVendorCandidate(name) || (langOf(name) && !name.endsWith(".css"))) files.set(path(at), at);
      } else if (!SKIP_DIRS.has(name) && !name.startsWith(".")) await walk(at);
    }
  };
  await walk(root);
  const index = await indexFiles([...files.keys()], (p) => fs.readText(files.get(p)!), [path(root)]);
  // 바깥 폴더의 node_modules를 읽지 않도록 package.json이 있을 때만
  const npm = (await fs.readText(fs.join(root, "package.json"))) !== undefined;
  return projectLibs(index, npm ? await installedVersions(fs, root) : {});
}

/** "11.999.999" → "11". 변환 불가면 undefined */
export function baselineValue(version: string): string | undefined {
  const v = shownVersion(version).replace(/(\.x)+$/, "");
  return /^\d+(\.\d+){0,2}$/.test(v) ? v : undefined;
}

export type BaselineRow = {
  lib: Library;
  current?: string;
  found: string;
  status: "add" | "differs" | "same";
  info: LibInfo;
};

/** "14"와 14.2.0은 같은 값으로 비교 */
const covers = (current: string, found: string) => current.split(".").every((part, i) => part === found.split(".")[i]);

export function compareBaseline(libs: LibInfo[], current: Baseline): BaselineRow[] {
  return libs.flatMap((info) => {
    const found = baselineValue(info.version);
    if (!found) return [];
    const now = current[info.lib];
    const status = now === undefined ? ("add" as const) : covers(now, found) ? ("same" as const) : ("differs" as const);
    return [{ lib: info.lib, current: now, found, status, info }];
  });
}

/** errors가 있으면 덮어쓰기 금지 */
export function readBaseline(text: string | undefined): { baseline: Baseline; errors: string[] } {
  if (text === undefined) return { baseline: {}, errors: [] };
  const { config, errors } = parseConfigText(text);
  return { baseline: config.baseline, errors };
}

export function applyBaseline(text: string | undefined, rows: Pick<BaselineRow, "lib" | "found">[]): string {
  const json = text === undefined ? {} : (JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) as Record<string, unknown>);
  const baseline = { ...((json.baseline as Record<string, string>) ?? {}) };
  for (const r of rows) baseline[r.lib] = r.found;
  return JSON.stringify({ ...json, baseline }, null, 2) + "\n";
}

export function applyRuleOff(text: string | undefined, rule: string): string {
  const json = text === undefined ? {} : (JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) as Record<string, unknown>);
  const rules = { ...((json.rules as Record<string, string>) ?? {}), [rule]: "off" };
  return JSON.stringify({ ...json, rules }, null, 2) + "\n";
}

export { CONFIG_FILE };
