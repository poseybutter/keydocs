// 상위 폴더의 node_modules에서 설치 버전 · .d.ts 읽기
import type { Library } from "../../src/types/item";
import type { LintEnv } from "./lint";
import { OPTION_SCOPES } from "./options";
import { SKIP_TYPE_DIRS, TYPED_ROOT, typeKeys, type TypedLib, type TypeKeys } from "./types";

/** scripts/check-versions.mjs의 NPM 표와 동기화 */
export const NPM: Record<Library, string> = { swiper: "swiper", gsap: "gsap", lenis: "lenis", jquery: "jquery", react: "react", sass: "sass", tailwind: "tailwindcss", next: "next" };
const MAX_DTS = 400;
const MAX_UP = 30;

/** D: VS Code는 Uri, CLI는 경로 문자열 */
export type ProjectFs<D> = {
  readText(at: D): Promise<string | undefined>;
  /** [이름, 폴더 여부] */
  readDir(at: D): Promise<[string, boolean][] | undefined>;
  join(at: D, ...parts: string[]): D;
  parent(at: D): D | undefined;
};

/** typed: TypeScript 타입이 설치된 라이브러리 → 타입 버전 */
export type Project = Pick<LintEnv, "installed" | "types"> & { typed?: Partial<Record<Library, string>>; nextConfig?: string };

/** 타입이 별도 패키지인 라이브러리. 나머지는 자체 포함 */
const TYPES_PACKAGE: Partial<Record<Library, string>> = { react: "@types/react", jquery: "@types/jquery" };

/** 모노레포의 상위 node_modules 포함 */
async function findPackage<D>(fs: ProjectFs<D>, dir: D, name: string): Promise<{ root: D; version: string } | undefined> {
  let d: D | undefined = dir;
  for (let i = 0; d !== undefined && i < MAX_UP; i++, d = fs.parent(d)) {
    const root = fs.join(d, "node_modules", name);
    const pkg = await fs.readText(fs.join(root, "package.json"));
    if (pkg === undefined) continue;
    try {
      const version = JSON.parse(pkg).version;
      if (typeof version === "string") return { root, version };
    } catch {
    }
  }
  return undefined;
}

/** package.json 버전 범위 → 그 범위의 마지막 버전. "catalog:" · "latest"는 undefined */
export function versionOfRange(range: string): string | undefined {
  const m = /^\s*([\^~]|>=)?\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-[\w.]+)?\s*$/.exec(range);
  if (!m) return undefined;
  const [, mark, major, minor, patch] = m;
  if (mark === ">=") return undefined;
  if (mark === "^" || minor === undefined) return `${major}.999.999`;
  return mark === "~" || patch === undefined ? `${major}.${minor}.999` : `${major}.${minor}.${patch}`;
}

/** 설치 전 상태(CI · 새로 받은 저장소)용: 상위 폴더의 package.json에 적힌 버전 */
async function declaredVersions<D>(fs: ProjectFs<D>, dir: D): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let d: D | undefined = dir;
  for (let i = 0; d !== undefined && i < MAX_UP; i++, d = fs.parent(d)) {
    const text = await fs.readText(fs.join(d, "package.json"));
    if (text === undefined) continue;
    try {
      const pkg = JSON.parse(text) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; peerDependencies?: Record<string, string> };
      for (const [name, range] of Object.entries({ ...pkg.peerDependencies, ...pkg.devDependencies, ...pkg.dependencies })) {
        const version = typeof range === "string" ? versionOfRange(range) : undefined;
        if (version) out[name] ??= version;
      }
    } catch {
      continue;
    }
  }
  return out;
}

async function nearestNextConfig<D>(fs: ProjectFs<D>, dir: D): Promise<string | undefined> {
  let d: D | undefined = dir;
  for (let i = 0; d !== undefined && i < MAX_UP; i++, d = fs.parent(d)) {
    for (const ext of ["ts", "js", "mjs", "cjs", "mts"]) {
      const text = await fs.readText(fs.join(d, `next.config.${ext}`));
      if (text !== undefined) return text;
    }
  }
  return undefined;
}

async function readDts<D>(fs: ProjectFs<D>, root: D): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: D) => {
    const entries = await fs.readDir(dir);
    for (const [name, isDir] of entries ?? []) {
      if (out.length >= MAX_DTS) return;
      const at = fs.join(dir, name);
      if (isDir) {
        if (!SKIP_TYPE_DIRS.has(name)) await walk(at);
      } else if (name.endsWith(".d.ts")) {
        const text = await fs.readText(at);
        if (text !== undefined) out.push(text);
      }
    }
  };
  await walk(root);
  return out;
}

export async function installedVersions<D>(fs: ProjectFs<D>, dir: D): Promise<Partial<Record<Library, string>>> {
  const installed: Partial<Record<Library, string>> = {};
  await Promise.all(
    (Object.keys(NPM) as Library[]).map(async (lib) => {
      const found = await findPackage(fs, dir, NPM[lib]);
      if (found) installed[lib] = found.version;
    })
  );
  return installed;
}

export async function loadProject<D>(fs: ProjectFs<D>, dir: D): Promise<Project> {
  const installed: Partial<Record<Library, string>> = {};
  const types: Partial<Record<TypedLib, TypeKeys>> = {};
  const typed: Partial<Record<Library, string>> = {};
  const declared = await declaredVersions(fs, dir);
  await Promise.all(
    (Object.keys(NPM) as Library[]).map(async (lib) => {
      const found = await findPackage(fs, dir, NPM[lib]);
      const version = found?.version ?? declared[NPM[lib]];
      if (!version) return;
      installed[lib] = version;
      const own = TYPES_PACKAGE[lib];
      const typesVersion = own ? ((await findPackage(fs, dir, own))?.version ?? declared[own]) : version;
      if (typesVersion) typed[lib] = typesVersion;
      if (found && lib in TYPED_ROOT) {
        const known = (OPTION_SCOPES.get(lib) ?? []).map((e) => e.key);
        const keys = typeKeys(lib as TypedLib, await readDts(fs, found.root), known);
        if (keys) types[lib as TypedLib] = keys;
      }
    })
  );
  return { installed, types, typed, ...(installed.next ? { nextConfig: await nearestNextConfig(fs, dir) } : {}) };
}
