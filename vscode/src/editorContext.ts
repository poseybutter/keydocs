// 편집기 상황 → 사이드바가 먼저 보여줄 것. vscode 모듈 없이 글자만 보고 판단해요 (vitest로 테스트)
// - 커서가 옵션 객체 키 자리: 그 객체 옵션 (자동완성과 같은 판단, options.ts)
// - 아니면 파일 흔적(import · new Swiper …)으로 카테고리, 흔적이 없으면 파일 종류로
import type { CategoryId } from "../../src/types/item";
import { optionCompletions } from "./options";

/** 파일 안 흔적 → 카테고리. 앞에서 2만 자만 봐요 (import는 보통 위에 있어서) */
const TRACES: [CategoryId, RegExp][] = [
  ["swiper", /from\s+["']swiper|require\(\s*["']swiper|\bnew\s+Swiper\s*\(/],
  ["gsap", /from\s+["']gsap|require\(\s*["']gsap|\bgsap\s*\.|\bScrollTrigger\b/],
  ["lenis", /from\s+["']lenis|require\(\s*["']lenis|\bnew\s+Lenis\s*\(/],
  ["jquery", /from\s+["']jquery|require\(\s*["']jquery|\bjQuery\s*\(|\$\(\s*(?:document|window|["'`])/],
  ["react", /from\s+["']react["']|require\(\s*["']react["']\)/],
];
const SCAN = 20_000;

/** 흔적이 없을 때 파일 종류 → 카테고리 (라이브러리 흔적 없는 .js · .ts는 순수 JavaScript) */
const BY_LANG: Record<string, CategoryId[]> = {
  scss: ["scss"],
  sass: ["scss"],
  css: ["scss"],
  html: ["emmet"],
  vue: ["emmet"],
  svelte: ["emmet"],
  javascript: ["javascript"],
  typescript: ["javascript"],
  javascriptreact: ["react"],
  typescriptreact: ["react"],
};
/** 흔적과 같이 붙이는 것: HTML 계열은 Emmet, SCSS는 SCSS */
const ALWAYS: Record<string, CategoryId[]> = { html: ["emmet"], vue: ["emmet"], svelte: ["emmet"], scss: ["scss"], sass: ["scss"] };

export function fileCategories(languageId: string, text: string): CategoryId[] {
  const head = text.slice(0, SCAN);
  const found = TRACES.filter(([, re]) => re.test(head)).map(([c]) => c);
  const always = ALWAYS[languageId] ?? [];
  const out = found.length ? [...found, ...always] : (BY_LANG[languageId] ?? []);
  return [...new Set(out)];
}

/** 커서 앞 글자 → 옵션 객체 scope와 아직 안 적은 옵션 id (데이터 순서, 같은 줄 하나만) */
export function cursorOptions(textBefore: string | undefined): { scope?: string; ids: string[] } {
  if (textBefore === undefined) return { ids: [] };
  const entries = optionCompletions(textBefore);
  if (!entries.length) return { ids: [] };
  return { scope: entries[0].scope, ids: [...new Set(entries.map((e) => e.item.id))] };
}
