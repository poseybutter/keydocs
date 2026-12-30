// 프로젝트 정보: 파일 폴더에서 위로 올라가며 node_modules의 설치 버전 · .d.ts 옵션 키 찾기.
// 파일 읽는 방법만 바깥에서 받아요 → VS Code(diagnostics.ts, workspace.fs)와 CLI(cli.ts, node:fs)가 같이 씀
import type { Library } from "../../src/types/item";
import type { LintEnv } from "./lint";
import { OPTION_SCOPES } from "./options";
import { SKIP_TYPE_DIRS, TYPED_ROOT, typeKeys, type TypedLib, type TypeKeys } from "./types";

/** 라이브러리 → npm 패키지 (scripts/check-versions.mjs의 NPM 표와 같아요) */
export const NPM: Record<Library, string> = { swiper: "swiper", gsap: "gsap", lenis: "lenis", jquery: "jquery", react: "react", sass: "sass", tailwind: "tailwindcss" };
/** .d.ts를 이보다 많이 읽지 않아요 (Swiper 14 약 130개) */
const MAX_DTS = 400;
/** 위로 올라가는 최대 단계 */
const MAX_UP = 30;

/** 폴더 · 파일 읽기 창구. D는 VS Code면 Uri, CLI면 경로 문자열 */
export type ProjectFs<D> = {
  readText(at: D): Promise<string | undefined>;
  /** [이름, 폴더인지]. 못 읽으면 undefined */
  readDir(at: D): Promise<[string, boolean][] | undefined>;
  join(at: D, ...parts: string[]): D;
  /** 맨 위면 undefined */
  parent(at: D): D | undefined;
};

export type Project = Pick<LintEnv, "installed" | "types">;

/** 폴더에서 위로 올라가며 node_modules/<이름> 찾기 (모노레포 끌어올림 대응) */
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
      /* 깨진 package.json은 없는 걸로 */
    }
  }
  return undefined;
}

/** 패키지 안 .d.ts 글자들 (프레임워크 래퍼 폴더는 빼요) */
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

/** 폴더 기준 설치된 라이브러리 버전 (AI 규칙 파일 만들기에서도 사용) */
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

/** 설치 버전 + 타입 있는 라이브러리(Swiper · Lenis)의 옵션 키 */
export async function loadProject<D>(fs: ProjectFs<D>, dir: D): Promise<Project> {
  const installed: Partial<Record<Library, string>> = {};
  const types: Partial<Record<TypedLib, TypeKeys>> = {};
  await Promise.all(
    (Object.keys(NPM) as Library[]).map(async (lib) => {
      const found = await findPackage(fs, dir, NPM[lib]);
      if (!found) return;
      installed[lib] = found.version;
      if (lib in TYPED_ROOT) {
        const known = (OPTION_SCOPES.get(lib) ?? []).map((e) => e.key);
        const keys = typeKeys(lib as TypedLib, await readDts(fs, found.root), known);
        if (keys) types[lib as TypedLib] = keys;
      }
    })
  );
  return { installed, types };
}
