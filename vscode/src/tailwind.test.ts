import { describe, expect, it } from "vitest";
import { analyze, langOf } from "./check";
import { formatPlan, planUpgrade } from "./upgrade";

const at = (file: string, text: string, tailwind: string | undefined = "4.3.5", upgrading = false) =>
  analyze(text, langOf(file)!, { installed: tailwind ? { tailwind } : {} }, { upgrading }).filter((f) => f.code.startsWith("tailwind"));
const hits = (file: string, text: string, tailwind?: string) => at(file, text, tailwind).map((f) => `${f.code.slice(9)}:${text.slice(f.start, f.end)}`);
const planned = (file: string, text: string) => at(file, text, "4.3.5", true).map((f) => `${f.code.slice(9)}:${text.slice(f.start, f.end)}`);

describe("Tailwind 4: 공식 도구가 지나치는 것", () => {
  it("투명도 클래스: JSX · 상수 · JSP · Vue · @apply", () => {
    expect(hits("a.tsx", 'const a = "bg-opacity-50"; <p className={cn("hover:text-opacity-75", on && "bg-black")} />')).toEqual(["opacity:bg-opacity-50", "opacity:text-opacity-75"]);
    expect(hits("a.jsp", `<div class="p-2 \${a > 1 ? "x" : 'y'} bg-opacity-[0.3]"></div>`)).toEqual(["opacity:bg-opacity-[0.3]"]);
    expect(hits("a.css", ".a { @apply bg-black bg-opacity-50; }")).toEqual(["opacity:bg-opacity-50"]);
    // 가이드에는 삭제라고 적혀 있지만 4.3.5에서 동작하는 것 · 클래스가 아닌 글자 · 주석
    expect(hits("a.tsx", '<p className="flex-shrink-0 overflow-ellipsis bg-black/50 my-bg-opacity-50 opacity-50" />')).toEqual([]);
    expect(hits("a.html", "<p>bg-opacity-50</p><!-- <p class='bg-opacity-50'> -->")).toEqual([]);
    expect(hits("a.tsx", '// "bg-opacity-50"')).toEqual([]);
  });

  it("transform을 따로 쓰는 속성: scale · rotate · translate가 같이 있을 때만", () => {
    expect(hits("a.tsx", '<p className="scale-150 transition-[opacity,transform] focus:transform-none" />')).toEqual(["transition-transform:transition-[opacity,transform]", "transform-none:transform-none"]);
    expect(hits("a.tsx", '<p className="skew-x-3 transition-[transform] transform-none" />')).toEqual([]);
    expect(hits("a.tsx", '<p className="scale-150 transition-[transform,scale] transition-transform" />')).toEqual([]);
  });

  it("같은 태그 안에 나눠 적은 클래스", () => {
    const one = ["transition-transform:transition-[opacity,transform]"];
    expect(hits("a.svelte", '<p class="p-2 transition-[opacity,transform]" class:translate-y-3={on && !off}>')).toEqual(one);
    expect(hits("a.vue", `<p class="transition-[opacity,transform]" :class="{ 'scale-105': n > 1 }"/>`)).toEqual(one);
    expect(hits("a.tsx", '<p onClick={() => go()} className={cn("transition-[opacity,transform]", on && "scale-105")} />')).toEqual(one);
    // 다른 태그의 scale은 상관없음
    expect(hits("a.html", '<p class="scale-105"><b class="transition-[opacity,transform]"></b><i class="scale-105"></i></p>')).toEqual([]);
    expect(hits("a.tsx", 'const a = "transition-[opacity,transform]"; <p className="scale-105" />')).toEqual([]);
  });

  it("따로 묶이는 CSS의 @apply", () => {
    expect(hits("a.module.css", "/* @apply */ .a { @apply flex; } .b { @apply p-2; }")).toEqual(["apply-reference:@apply"]);
    expect(hits("a.module.css", '@reference "../app.css"; .a { @apply flex; }')).toEqual([]);
    expect(hits("a.vue", "<template><p/></template><style scoped>p { @apply flex; }</style>")).toEqual(["apply-reference:@apply"]);
    // 메인 CSS가 불러오는 파일일 수 있음 · html의 <style>은 Tailwind가 안 봄
    expect(hits("a.css", ".a { @apply flex; }")).toEqual([]);
    expect(hits("a.html", "<style>p { @apply flex; }</style>")).toEqual([]);
  });

  it("Sass: 파일마다 한 번", () => {
    expect(hits("a.scss", "$c: red;\n@tailwind utilities;\n.a { @apply flex; }")).toEqual(["sass:@tailwind"]);
    expect(hits("a.svelte", '<style lang="scss">p { @apply flex; }</style>')).toEqual(["sass:@apply"]);
    expect(hits("a.scss", ".a { color: red; } // @apply")).toEqual([]);
  });

  it("설정 · resolveConfig", () => {
    expect(hits("tailwind.config.js", "module.exports = { corePlugins: { float: false }, safelist: ['a'], theme: { separator: 1 } }")).toEqual(["config-options:corePlugins", "config-options:safelist"]);
    expect(hits("other.js", "module.exports = { safelist: [] }")).toEqual([]);
    expect(hits("a.ts", 'import r from "tailwindcss/resolveConfig"; import c from "tailwindcss/colors";')).toEqual(["resolve-config:tailwindcss/resolveConfig"]);
  });

  it("3이거나 버전을 모르면 안 띄움", () => {
    const code = '<p className="bg-opacity-50" />';
    expect(hits("a.tsx", code, "3.4.19")).toEqual([]);
    expect(at("a.tsx", code, "")).toEqual([]);
  });

  it("조립한 이름 · hidden 속성은 올리기 계획에서만", () => {
    const code = 'const a = `p-2 shadow-${size}`; const b = "rounded-" + size; const c = `text-${size}`;';
    expect(hits("a.ts", code)).toEqual([]);
    expect(planned("a.ts", code)).toEqual(["assembled-class:shadow-", "assembled-class:rounded-"]);
    expect(planned("a.html", '<button type="button" hidden class="flex p-2">')).toEqual(["hidden-display:hidden"]);
    expect(planned("a.tsx", '<p hidden={off} className="grid" />')).toEqual(["hidden-display:hidden"]);
    expect(planned("a.html", '<p class="hidden md:flex"></p><p hidden class="md:flex"></p><p hidden="until-found" class="flex"></p>')).toEqual([]);
  });
});

it("올리기 계획: 공식 도구 먼저, 투명도는 지금도 고칠 수 있음", () => {
  const file = (name: string, text: string) => ({ file: name, text, current: ["3.4.19"], project: { installed: { tailwind: "3.4.19" } } });
  const plan = planUpgrade([file("a.tsx", '<p className="bg-opacity-50" hidden />'), file("b.module.css", ".a { @apply flex; }"), file("names.ts", 'export const DIM = "bg-opacity-20";'), file("c.ts", "const a = 1;")], "tailwind", "4.3.999");
  expect(plan.items.map((i) => `${i.phase} ${i.code}`)).toEqual(["before tailwind-opacity", "together tailwind-apply-reference", "before tailwind-opacity"]);
  expect(plan.files).toBe(3);
  const md = formatPlan(plan);
  expect(md).toContain("npx @tailwindcss/upgrade");
  expect(md).toContain("#browser-requirements");
});
