import type { Library } from "../../src/types/item";
import { LIB_LABEL, type Finding } from "./lint";
import { tr } from "./messages";
import type { Project } from "./project";
import { scriptSrcsAt, shownVersion, VENDOR_LIBS, type ProjectVersions, type VendorLib } from "./vendor";

export type Basis = { library: Library; version: string; file: string; line?: number; column?: number; length?: number; how: "script" | "file" | "installed" | "declared" };

type Input = {
  path: string;
  project: Project;
  pages?: ProjectVersions;
  liveSrcs?: string[];
  readText(file: string): Promise<string | undefined>;
};

/** 지적에 쓴 버전을 어디에서 찾았는지 */
export async function basisOf(f: Finding, { path, project, pages, liveSrcs, readText }: Input): Promise<Basis | undefined> {
  const { library, version } = f;
  if (!library || !version) return undefined;
  const source = project.sources?.[library];
  if (source && project.installed?.[library] === version) return { library, version, file: source.file, how: source.declared ? "declared" : "installed" };
  if (!(VENDOR_LIBS as string[]).includes(library)) return undefined;
  const origin = pages?.originOf(path, library as VendorLib, version, liveSrcs);
  if (!origin) return undefined;
  if (origin.src === undefined) return { library, version, file: origin.file, how: "file" };
  const text = await readText(origin.file);
  const at = text === undefined ? undefined : scriptSrcsAt(text).find((s) => s.src === origin.src);
  if (!at) return { library, version, file: origin.file, how: "script" };
  const before = text!.slice(0, at.start).split("\n");
  return { library, version, file: origin.file, how: "script", line: before.length, column: before.at(-1)!.length + 1, length: at.end - at.start };
}

export function basisText({ library, version, how }: Basis): string {
  const name = `${LIB_LABEL[library]} ${shownVersion(version)}`;
  return {
    script: tr(`여기서 불러오는 버전: ${name}`, `Loaded here: ${name}`),
    file: tr(`이 파일의 버전: ${name}`, `Version of this file: ${name}`),
    installed: tr(`설치된 버전: ${name}`, `Installed version: ${name}`),
    declared: tr(`package.json에 적힌 버전: ${name}`, `Version in package.json: ${name}`),
  }[how];
}

/** 파일마다 같은 버전은 한 번만 찾음 */
export function basisFinder(input: Input): (f: Finding) => Promise<Basis | undefined> {
  const seen = new Map<string, Promise<Basis | undefined>>();
  return (f) => {
    const key = `${f.library} ${f.version}`;
    let found = seen.get(key);
    if (!found) seen.set(key, (found = basisOf(f, input)));
    return found;
  };
}
