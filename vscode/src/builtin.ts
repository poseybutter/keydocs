// 내장 공식 타입: npm 패키지 .d.ts에서 뽑은 메이저별 옵션 키 (scripts/build-types.mjs → builtin-types.json).
// node_modules가 없는 JSP · CDN 프로젝트도 "그 버전에 없는 옵션"을 잡게. 설치된 .d.ts가 있으면 그쪽이 우선
import type { Library } from "../../src/types/item";
import data from "../../src/data/builtin-types.json";
import { LIB_LABEL, type LintEnv, type Severity } from "./lint";
import type { TypedLib, TypeKeys } from "./types";
import { tr } from "./messages";

type Table = Record<string, Record<string, { version: string; scopes: Record<string, string[]> }>>;
const TABLE = data as Table;

/** 이 라이브러리 · 메이저의 내장 타입이 있는지 */
export const builtinMajors = (lib: TypedLib): number[] => Object.keys(TABLE[lib] ?? {}).map(Number).sort((a, b) => a - b);

const toKeys = (scopes: Record<string, string[]>): TypeKeys => new Map(Object.entries(scopes).map(([s, keys]) => [s, new Set(keys)]));

/** 메이저 전부 합친 키 (버전을 모를 때: 어느 버전에도 없는 옵션만 잡으려고) */
function unionOf(lib: TypedLib): TypeKeys {
  const out: TypeKeys = new Map();
  for (const { scopes } of Object.values(TABLE[lib] ?? {})) {
    for (const [s, keys] of Object.entries(scopes)) out.set(s, new Set([...(out.get(s) ?? []), ...keys]));
  }
  return out;
}

/** 이 옵션이 처음 들어온 내장 메이저 (지금 메이저보다 뒤에서) → "Swiper 11부터" */
function laterMajor(lib: TypedLib, after: number, scope: string, key: string): string | undefined {
  const m = builtinMajors(lib).find((x) => x > after && TABLE[lib][x].scopes[scope]?.includes(key));
  return m === undefined ? undefined : tr(`${LIB_LABEL[lib as Library]} ${m}부터`, `added in ${LIB_LABEL[lib as Library]} ${m}`);
}

export type TypeNote = { label: string; severity: Severity; later?: (scope: string, key: string) => string | undefined };
export type Builtin = TypeNote & { keys: TypeKeys };

/**
 * 버전 → 내장 타입.
 * - 버전을 알면 그 메이저 (메이저 마지막 버전 기준: 같은 메이저 중간에 들어온 옵션은 since 검사가 맡음)
 * - 내장 안 된 메이저(Swiper 5 이하 · 13 · 새 메이저)면 undefined: 근거 없으면 안 띄움
 * - 버전을 모르면 전부 합친 키, 정보(info)로
 */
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

/** 설치된 .d.ts를 못 읽은 라이브러리에 내장 타입 채우기 */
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
