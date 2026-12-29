// JSP include 따라가기: 정지 버튼이 불러온 파일에 있는 경우(공통 조각 JSP)를 오탐으로 안 알리려고.
// <%@ include file="…" %> (정적) · <jsp:include page="…"> (동적) · <c:import url="…"> · PHP include · require
import type { ProjectFs } from "./project";

/** 따라가는 깊이 · 파일 수 · 위로 올라가는 단계 */
const MAX_DEPTH = 3;
const MAX_FILES = 40;
const MAX_UP = 15;

const INCLUDE = /(?:<%@\s*include\s+file|<jsp:include\b[^>]*?\bpage|<c:import\b[^>]*?\burl)\s*=\s*(["'])([^"']+)\1/g;

/** PHP: include "inc/head.php"; · require_once(__DIR__ . '/../inc/head.php'); → 마지막 글자 부분만 */
const PHP_INCLUDE = /\b(?:include|require)(?:_once)?\b[^;'"\n]*(?:['"][A-Z_]+['"]\][^;'"\n]*)?(["'])([^"'\n]+)\1/g;

/** 파일 글자 → 불러오는 경로들. JSP 주석 안은 빼고, 실행해야 아는 경로(<%= %> · ${})는 건너뜀 */
export function includePaths(text: string): string[] {
  const out: string[] = [];
  const php = [...text.matchAll(/<\?(?:php|=)?([\s\S]*?)(?:\?>|$)/g)].flatMap((b) => [...b[1].replace(/\/\*[\s\S]*?\*\/|^\s*(?:\/\/|#).*$/gm, "").matchAll(PHP_INCLUDE)]);
  for (const m of [...text.replace(/<%--[\s\S]*?--%>/g, "").matchAll(INCLUDE), ...php]) {
    const path = m[2].split(/[?#]/)[0];
    if (path && !/<%|\$|:\/\//.test(path)) out.push(path);
  }
  return out;
}

/**
 * 불러온 파일들의 글자 (안에서 또 불러온 것까지).
 * 웹앱 루트(WebContent · webapp)를 몰라서, 파일 폴더에서 위로 올라가며 처음 있는 곳
 */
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
