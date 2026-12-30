// node_modules가 없는 프로젝트용 내장 공식 타입 (생성: scripts/build-types.mjs). 설치된 .d.ts 우선
import type { Library } from "../../src/types/item";
import data from "../../src/data/builtin-types.json";
import { LIB_LABEL, type LintEnv, type Severity } from "./lint";
import type { TypedLib, TypeKeys } from "./types";
import { tr } from "./messages";

type Table = Record<string, Record<string, { version: string; scopes: Record<string, string[]> }>>;
const TABLE = data as Table;

export const builtinMajors = (lib: TypedLib): number[] => Object.keys(TABLE[lib] ?? {}).map(Number).sort((a, b) => a - b);

const toKeys = (scopes: Record<string, string[]>): TypeKeys => new Map(Object.entries(scopes).map(([s, keys]) => [s, new Set(keys)]));

/** 버전을 모를 때 사용하는 전체 메이저 합집합 */
function unionOf(lib: TypedLib): TypeKeys {
  const out: TypeKeys = new Map();
  for (const { scopes } of Object.values(TABLE[lib] ?? {})) {
    for (const [s, keys] of Object.entries(scopes)) out.set(s, new Set([...(out.get(s) ?? []), ...keys]));
  }
  return out;
}

function laterMajor(lib: TypedLib, after: number, scope: string, key: string): string | undefined {
  const m = builtinMajors(lib).find((x) => x > after && TABLE[lib][x].scopes[scope]?.includes(key));
  return m === undefined ? undefined : tr(`${LIB_LABEL[lib as Library]} ${m}부터`, `added in ${LIB_LABEL[lib as Library]} ${m}`);
}

export type TypeNote = { label: string; severity: Severity; later?: (scope: string, key: string) => string | undefined };
export type Builtin = TypeNote & { keys: TypeKeys };

/** 메이저 마지막 버전 기준. 내장되지 않은 메이저면 undefined */
export function builtinTypes(lib: TypedLib, version: string | undefined): Builtin | undefined {
  const majors = builtinMajors(lib);
  if (!majors.length) return undefined;
  const name = LIB_LABEL[lib as Library];
  if (version === undefined) {
    return { keys: unionOf(lib), label: tr(`${name} ${majors[0]}~${majors.at(-1)} 어느 버전 공식 타입에도 없는 옵션 (버전 모름)`, `Unknown option: not in the official types of ${name} ${majors[0]}–${majors.at(-1)} (version not detected)`), severity: "info" };
  }
  const major = version.split(".")[0];
  const hit = TABLE[lib][major];
  if (!hit) return undefined;
  return {
    keys: toKeys(hit.scopes),
    label: tr(`${name} ${major} 공식 타입에 없는 옵션`, `Unknown option: not in the official ${name} ${major} types`),
    severity: "warning",
    later: (scope, key) => laterMajor(lib, Number(major), scope, key),
  };
}

export function withBuiltinTypes<E extends Pick<LintEnv, "installed" | "types" | "typeNotes">>(env: E): E {
  const types = { ...env.types };
  const typeNotes = { ...env.typeNotes };
  for (const lib of Object.keys(TABLE) as TypedLib[]) {
    if (types[lib]) continue;
    const b = builtinTypes(lib, env.installed?.[lib as Library]);
    if (!b) continue;
    types[lib] = b.keys;
    typeNotes[lib] = { label: b.label, severity: b.severity, later: b.later };
  }
  return { ...env, types, typeNotes };
}
