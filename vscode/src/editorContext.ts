// intellij의 EditorContext.kt와 같은 규칙 유지
import type { CategoryId } from "../../src/types/item";
import { optionCompletions } from "./options";

/** import가 있는 앞 2만 자만 확인 */
const TRACES: [CategoryId, RegExp][] = [
  ["swiper", /from\s+["']swiper|require\(\s*["']swiper|\bnew\s+Swiper\s*\(/],
  ["gsap", /from\s+["']gsap|require\(\s*["']gsap|\bgsap\s*\.|\bScrollTrigger\b/],
  ["lenis", /from\s+["']lenis|require\(\s*["']lenis|\bnew\s+Lenis\s*\(/],
  ["jquery", /from\s+["']jquery|require\(\s*["']jquery|\bjQuery\s*\(|\$\(\s*(?:document|window|["'`])/],
  ["react", /from\s+["']react["']|require\(\s*["']react["']\)/],
];
const SCAN = 20_000;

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
const ALWAYS: Record<string, CategoryId[]> = { html: ["emmet"], vue: ["emmet"], svelte: ["emmet"], scss: ["scss"], sass: ["scss"] };

export function fileCategories(languageId: string, text: string): CategoryId[] {
  const head = text.slice(0, SCAN);
  const found = TRACES.filter(([, re]) => re.test(head)).map(([c]) => c);
  const always = ALWAYS[languageId] ?? [];
  const out = found.length ? [...found, ...always] : (BY_LANG[languageId] ?? []);
  return [...new Set(out)];
}

export function cursorOptions(textBefore: string | undefined): { scope?: string; ids: string[] } {
  if (textBefore === undefined) return { ids: [] };
  const entries = optionCompletions(textBefore);
  if (!entries.length) return { ids: [] };
  return { scope: entries[0].scope, ids: [...new Set(entries.map((e) => e.item.id))] };
}
