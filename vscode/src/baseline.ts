// keydocs.json의 baseline을 프로젝트에서 찾은 버전으로 만들고 맞추기 (CLI `keydocs config` · VS Code 명령이 같이 씀).
// 자동으로 덮어쓰지 않고 차이만 알려요: 버전이 섞인 프로젝트가 흔하고, 낮은 쪽에 맞추면 낮은 버전 경고가 조용히 사라져서
import type { Library } from "../../src/types/item";
import { langOf } from "./check";
import { CONFIG_FILE, parseConfigText, type Baseline } from "./config";
import { installedVersions, type ProjectFs } from "./project";
import { projectLibs, type LibInfo } from "./session";
import { indexFiles } from "./scan";
import { isVendorCandidate, shownVersion } from "./vendor";

/** 안 들어가는 폴더 (cli.ts의 SKIP_DIRS와 같은 목록). 점(.)으로 시작하는 폴더도 */
export const SKIP_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", "vendor", "target", "fixtures", "__fixtures__"]);
/** 훑는 파일 수 상한 (아주 큰 폴더에서 멈추지 않게) */
export const MAX_FILES = 30_000;

/** 프로젝트를 훑어 라이브러리 버전 찾기. path는 D → "/"로 나뉜 경로 글자 */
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
  // node_modules는 프로젝트 폴더에 package.json이 있을 때만 (바깥 폴더의 것을 잘못 읽지 않게)
  const npm = (await fs.readText(fs.join(root, "package.json"))) !== undefined;
  return projectLibs(index, npm ? await installedVersions(fs, root) : {});
}

/** 찾은 버전 → baseline에 적을 글자: "11.999.999"(메이저만 앎) → "11". 적을 수 없는 꼴이면 undefined */
export function baselineValue(version: string): string | undefined {
  const v = shownVersion(version).replace(/(\.x)+$/, "");
  return /^\d+(\.\d+){0,2}$/.test(v) ? v : undefined;
}

export type BaselineRow = {
  lib: Library;
  /** 지금 keydocs.json 값 */
  current?: string;
  /** 프로젝트에서 찾은 값 */
  found: string;
  status: "add" | "differs" | "same";
  info: LibInfo;
};

/** "14"는 14.2.0과 같은 것으로: 적은 자리까지만 비교 */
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

/** 지금 keydocs.json 글자(없으면 undefined) → baseline. 잘못 쓴 파일이면 errors (덮어쓰지 않게) */
export function readBaseline(text: string | undefined): { baseline: Baseline; errors: string[] } {
  if (text === undefined) return { baseline: {}, errors: [] };
  const { config, errors } = parseConfigText(text);
  return { baseline: config.baseline, errors };
}

/** 고른 항목만 baseline에 반영한 새 파일 글자. rules · $schema · 다른 baseline은 그대로 */
export function applyBaseline(text: string | undefined, rows: Pick<BaselineRow, "lib" | "found">[]): string {
  const json = text === undefined ? {} : (JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) as Record<string, unknown>);
  const baseline = { ...((json.baseline as Record<string, string>) ?? {}) };
  for (const r of rows) baseline[r.lib] = r.found;
  return JSON.stringify({ ...json, baseline }, null, 2) + "\n";
}

/** 규칙 하나 끄기: 지금 keydocs.json 글자(없으면 undefined) → 새 글자. 나머지는 그대로 */
export function applyRuleOff(text: string | undefined, rule: string): string {
  const json = text === undefined ? {} : (JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) as Record<string, unknown>);
  const rules = { ...((json.rules as Record<string, string>) ?? {}), [rule]: "off" };
  return JSON.stringify({ ...json, rules }, null, 2) + "\n";
}

export { CONFIG_FILE };
