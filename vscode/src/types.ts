// 프로젝트에 설치된 라이브러리 .d.ts → 옵션 키 목록. "그 버전에 정말 없는 옵션"을 판단하는 근거
// 정규식으로 읽어서 TypeScript 컴파일러(무거운 의존성) 없이. 못 읽으면 undefined → 이 검사만 꺼요
import type { Scope } from "./context";

/** 타입을 읽을 수 있는 라이브러리와 최상위 옵션 타입 이름. GSAP 트윈 옵션은 아무 키나 받는 타입이라 제외 */
export const TYPED_ROOT = { swiper: "SwiperOptions", lenis: "LenisOptions" } as const;
export type TypedLib = keyof typeof TYPED_ROOT;

/** scope("swiper" · "swiper.autoplay") → 키 */
export type TypeKeys = Map<Scope, Set<string>>;

type Member = { name: string; type: string };
type Block = { members: Member[]; extends: string[] };

/** 이보다 적게 읽히면 파싱이 깨진 걸로 보고 안 써요 (Swiper 14 약 100개, Lenis 1.3 약 27개) */
const MIN_ROOT_KEYS = 10;

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

/** 짝 맞는 } 위치 */
function closeOf(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

/** 블록 맨 바깥 멤버: `name?: type;` · `name(...)` · `readonly name: type` */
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

/** 파일들 → 이름별 블록 (같은 이름 interface는 합쳐요: Swiper 모듈이 SwiperOptions에 키를 더하는 방식) */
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

/**
 * .d.ts 글자들 → scope별 옵션 키. 최상위 키의 타입이 XxxOptions면 그 키 안도 scope로 (swiper.autoplay)
 * @param known 데이터에 있는 키 (이게 타입에서 거의 안 보이면 파싱이 깨진 걸로 봐요)
 */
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

/** 이 폴더들은 프레임워크 래퍼 타입이라 안 읽어요 (vue/swiper.d.ts의 props 목록 등) */
export const SKIP_TYPE_DIRS = new Set(["react", "vue", "element", "angular", "svelte", "solid", "node_modules"]);
