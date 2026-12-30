// JSP · PHP include 추적
import type { ProjectFs } from "./project";

const MAX_DEPTH = 3;
const MAX_FILES = 40;
const MAX_UP = 15;

const INCLUDE = /(?:<%@\s*include\s+file|<jsp:include\b[^>]*?\bpage|<c:import\b[^>]*?\burl)\s*=\s*(["'])([^"']+)\1/g;

/** require_once(__DIR__ . '/../inc/head.php')는 문자열 부분만 */
const PHP_INCLUDE = /\b(?:include|require)(?:_once)?\b[^;'"\n]*(?:['"][A-Z_]+['"]\][^;'"\n]*)?(["'])([^"'\n]+)\1/g;

/** 실행해야 알 수 있는 경로(<%= %> · ${}) 제외 */
export function includePaths(text: string): string[] {
  const out: string[] = [];
  const php = [...text.matchAll(/<\?(?:php|=)?([\s\S]*?)(?:\?>|$)/g)].flatMap((b) => [...b[1].replace(/\/\*[\s\S]*?\*\/|^\s*(?:\/\/|#).*$/gm, "").matchAll(PHP_INCLUDE)]);
  for (const m of [...text.replace(/<%--[\s\S]*?--%>/g, "").matchAll(INCLUDE), ...php]) {
    const path = m[2].split(/[?#]/)[0];
    if (path && !/<%|\$|:\/\//.test(path)) out.push(path);
  }
  return out;
}

/** 웹앱 루트를 알 수 없어 상위 폴더로 올라가며 첫 번째 파일 사용 */
export async function includedTexts<D>(fs: ProjectFs<D>, dir: D, text: string): Promise<string[]> {
  const out: string[] = [];
  const seen = new Set<string>();
  const follow = async (from: D, source: string, depth: number) => {
    for (const path of includePaths(source)) {
      const parts = path.split("/").filter((p) => p && p !== ".");
      let d: D | undefined = from;
      for (let i = 0; d !== undefined && i < MAX_UP && out.length < MAX_FILES; i++, d = fs.parent(d)) {
        const at = fs.join(d, ...parts);
        const key = String(at);
        if (seen.has(key)) break;
        const found = await fs.readText(at);
        if (found === undefined) continue;
        seen.add(key);
        out.push(found);
        const up = fs.parent(at);
        if (depth < MAX_DEPTH && up !== undefined) await follow(up, found, depth + 1);
        break;
      }
    }
  };
  await follow(dir, text, 1);
  return out;
}
