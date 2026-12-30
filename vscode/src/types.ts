// 설치된 .d.ts → 옵션 목록. TypeScript 의존성 없이 정규식으로 읽고, 실패하면 undefined
import type { Scope } from "./context";

/** GSAP 트윈은 모든 키를 허용하므로 제외 */
export const TYPED_ROOT = { swiper: "SwiperOptions", lenis: "LenisOptions" } as const;
export type TypedLib = keyof typeof TYPED_ROOT;

export type TypeKeys = Map<Scope, Set<string>>;

type Member = { name: string; type: string };
type Block = { members: Member[]; extends: string[] };

/** 이보다 적으면 읽기 실패로 처리 (Swiper 14 약 100개, Lenis 1.3 약 27개) */
const MIN_ROOT_KEYS = 10;

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

function closeOf(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

function membersOf(body: string): Member[] {
  const out: Member[] = [];
  let depth = 0;
  let start = 0;
  const flush = (end: number) => {
    const part = body.slice(start, end);
    const m = /^\s*(?:readonly\s+)?(?:["']([^"']+)["']|([A-Za-z_$][\w$]*))\s*\??\s*([:(<])([\s\S]*)$/.exec(part);
    if (m) out.push({ name: m[1] ?? m[2], type: m[3] === ":" ? m[4] : "" });
    start = end + 1;
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "{" || c === "(" || c === "[" || c === "<") depth++;
    else if (c === "}" || c === ")" || c === "]" || (c === ">" && body[i - 1] !== "=")) depth--;
    else if (depth === 0 && (c === ";" || c === "," || c === "\n")) flush(i);
  }
  flush(body.length);
  return out;
}

/** Swiper 모듈처럼 나뉜 같은 이름의 interface 병합 */
function blocksOf(files: string[]): { blocks: Map<string, Block[]>; alias: Map<string, string> } {
  const blocks = new Map<string, Block[]>();
  const alias = new Map<string, string>();
  for (const raw of files) {
    const src = stripComments(raw);
    for (const m of src.matchAll(/\b([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)/g)) alias.set(m[2], m[1]);
    const head = /\b(?:interface\s+([A-Za-z_$][\w$]*)(?:<[^>{]*>)?(?:\s+extends\s+([^{]+))?|type\s+([A-Za-z_$][\w$]*)(?:<[^>=]*>)?\s*=)\s*\{/g;
    for (const m of src.matchAll(head)) {
      const open = m.index! + m[0].length - 1;
      const close = closeOf(src, open);
      if (close < 0) continue;
      const name = m[1] ?? m[3];
      const ext = (m[2] ?? "").split(",").map((s) => s.trim().replace(/<.*$/, "")).filter(Boolean);
      const list = blocks.get(name) ?? [];
      list.push({ members: membersOf(src.slice(open + 1, close)), extends: ext });
      blocks.set(name, list);
    }
  }
  return { blocks, alias };
}

function membersFor(name: string, data: ReturnType<typeof blocksOf>, seen = new Set<string>()): Member[] {
  const real = data.alias.get(name) ?? name;
  if (seen.has(real)) return [];
  seen.add(real);
  return (data.blocks.get(real) ?? []).flatMap((b) => [...b.members, ...b.extends.flatMap((e) => membersFor(e, data, seen))]);
}

/** known: 읽기 실패 확인용 */
export function typeKeys(lib: TypedLib, files: string[], known: string[] = []): TypeKeys | undefined {
  const data = blocksOf(files);
  const root = membersFor(TYPED_ROOT[lib], data);
  const rootKeys = new Set(root.map((m) => m.name));
  if (rootKeys.size < MIN_ROOT_KEYS) return undefined;
  if (known.length && known.filter((k) => rootKeys.has(k)).length < known.length * 0.8) return undefined;
  const out: TypeKeys = new Map([[lib, rootKeys]]);
  for (const m of root) {
    const ref = /\b([A-Z][\w$]*Options)\b/.exec(m.type)?.[1];
    if (!ref || ref === TYPED_ROOT[lib]) continue;
    const keys = membersFor(ref, data).map((x) => x.name);
    if (keys.length) out.set(`${lib}.${m.name}`, new Set([...(out.get(`${lib}.${m.name}`) ?? []), ...keys]));
  }
  return out;
}

/** 프레임워크 래퍼 타입 */
export const SKIP_TYPE_DIRS = new Set(["react", "vue", "element", "angular", "svelte", "solid", "node_modules"]);
