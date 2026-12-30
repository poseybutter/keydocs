// 상위 폴더의 node_modules에서 설치 버전 · .d.ts 읽기
import type { Library } from "../../src/types/item";
import type { LintEnv } from "./lint";
import { OPTION_SCOPES } from "./options";
import { SKIP_TYPE_DIRS, TYPED_ROOT, typeKeys, type TypedLib, type TypeKeys } from "./types";

/** scripts/check-versions.mjs의 NPM 표와 동기화 */
export const NPM: Record<Library, string> = { swiper: "swiper", gsap: "gsap", lenis: "lenis", jquery: "jquery", react: "react", sass: "sass", tailwind: "tailwindcss" };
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
export type Project = Pick<LintEnv, "installed" | "types"> & { typed?: Partial<Record<Library, string>> };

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
  await Promise.all(
    (Object.keys(NPM) as Library[]).map(async (lib) => {
      const found = await findPackage(fs, dir, NPM[lib]);
      if (!found) return;
      installed[lib] = found.version;
      const own = TYPES_PACKAGE[lib];
      const typesVersion = own ? (await findPackage(fs, dir, own))?.version : found.version;
      if (typesVersion) typed[lib] = typesVersion;
      if (lib in TYPED_ROOT) {
        const known = (OPTION_SCOPES.get(lib) ?? []).map((e) => e.key);
        const keys = typeKeys(lib as TypedLib, await readDts(fs, found.root), known);
        if (keys) types[lib as TypedLib] = keys;
      }
    })
  );
  return { installed, types, typed };
}
