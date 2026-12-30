import { describe, expect, it } from "vitest";
import { analyze, langOf } from "./check";
import type { Project } from "./project";
import { formatPlan, planUpgrade } from "./upgrade";

const PAGE = "app/blog/[id]/page.jsx";
const hits = (file: string, text: string, next: string | undefined = "16.5.3", project: Project = {}) =>
  analyze(text, langOf(file)!, { ...project, installed: next ? { next } : {} })
    .filter((f) => f.code.startsWith("next"))
    .map((f) => `${f.quiet ? "quiet " : ""}${f.code.slice(5)}:${text.slice(f.start, f.end)}`);

describe("params · searchParams", () => {
  it.each([
    ["구조 분해", "export default function Page({ params }) { return <p>{params.id}</p>; }", "params"],
    ["옛 타입", "export default async function Page({ params }: { params: { id: string } }): Promise<{ a: 1 }> {\n  const { id } = params;\n}", "params"],
    ["props", "export default function Page(props) { const id = props.params.id; }", "props.params"],
    ["props에서 꺼내기", "export default function Page(props) { const { searchParams } = props;\n return searchParams.q; }", "searchParams"],
    ["안쪽 구조 분해", "export default function Page({ params: { id } }) { return id; }", "params"],
    ["generateMetadata", "export async function generateMetadata({ params }) { return { title: params.id }; }", "params"],
    ["이름으로 내보내기", "const Page = ({ params }) => <p>{params.id}</p>;\nexport default Page;", "params"],
    ["화살표 함수", "export default ({ params: p }) => <p>{p.id}</p>", "p"],
    ["템플릿 문자열", "export default function Page({ params }) { redirect(`/a?k=${params.key}&b=${f({ a: 1 })}`); }", "params"],
    ["도우미 함수", "async function getPost(params) { return find(params?.slug?.join()); }\nexport async function generateMetadata({ params }) { return getPost(params); }\nexport default async function Page({ params }) { await getPost(params); }", "params"],
  ])("찾기: %s", (_, text, name) => expect(hits(PAGE, text)).toEqual([`sync-params:${name}`]));

  it.each([
    ["await", "export default async function Page({ params }) { const { id } = await params; return id; }"],
    ["await props", "export default async function Page(props) { const params = await props.params; return params.id; }"],
    ["use()", '"use client";\nexport default function Page({ params }) { const { id } = use(params); return id; }'],
    ["Promise.all", "export default async function Page({ params, searchParams }) { const [p, s] = await Promise.all([params, searchParams]); return p.id; }"],
    ["useParams()", '"use client";\nexport default function Page() { const params = useParams(); return params.id; }'],
    ["await하는 도우미 함수", "async function getPost(p) { const { slug } = await p; return slug; }\nexport default async function Page({ params }) { return getPost(params); }"],
    ["템플릿 문자열의 글자", "export default function Page({ params }) { return `params.id ${a}`; }"],
    ["그대로 넘기기", "export default function Page({ params }) { return <Child params={params} />; }"],
    ["generateStaticParams의 부모 params", "export function generateStaticParams({ params }) { return [params.id]; }"],
    ["다른 컴포넌트", "function Child({ params }) { return params.id; }\nexport default function Page() { return <Child params={{ id: 1 }} />; }"],
  ])("안 찾기: %s", (_, text) => expect(hits(PAGE, text)).toEqual([]));

  it("route handler는 두 번째 인자", () => {
    expect(hits("app/api/route.js", "export async function GET(params, { params: p }) { return p.id + params.url; }")).toEqual(["sync-params:p"]);
  });

  it("app 폴더의 page · layout이 아니거나 14 이하면 제외, 15는 아직 동작", () => {
    const code = "export default function Page({ params }) { return params.id; }";
    expect(hits("components/page.jsx", code)).toEqual([]);
    expect(hits(PAGE, code, "14.2.35")).toEqual([]);
    expect(hits(PAGE, code, "")).toEqual([]);
    expect(hits(PAGE, code, "15.3.0")).toEqual(["quiet sync-params:params"]);
  });
});

describe("cookies() · headers()", () => {
  const I = 'import { cookies, headers as h } from "next/headers";\n';
  it("await 없이 읽기", () => {
    expect(hits("lib/a.js", `${I}const a = () => cookies().get("a");\nconst b = () => { const s = h(); return s.get("b"); };`)).toEqual(["sync-request-api:cookies()", "sync-request-api:h()"]);
    expect(hits("lib/a.js", 'import * as nh from "next/headers";\nnh.cookies().get("a");')).toEqual(["sync-request-api:nh.cookies()"]);
  });

  it("await · then · 넘기기 · 다른 곳의 cookies()는 제외", () => {
    expect(hits("lib/a.js", `${I}(await cookies()).get("a"); cookies().then(f); const p = cookies(); g(p); const s = await h(); s.get("a");`)).toEqual([]);
    expect(hits("lib/a.js", 'import { cookies } from "./mine";\ncookies().get("a");')).toEqual([]);
  });

  it("TypeScript는 이미 오류로 표시하므로 제외", () => {
    expect(hits("lib/a.ts", `${I}cookies().get("a");`, "16.5.3", { typed: { next: "16.5.3" } })).toEqual([]);
  });
});

it("이미지 quality: 75가 아니고 qualities 설정이 없을 때", () => {
  const code = 'import Image from "next/image";\n<Image onLoad={() => a > 1} src="/a.png" quality={90} />;\n<Image quality={75} />;\n<Other quality={90} />;';
  expect(hits("a.jsx", code)).toEqual(["image-quality:quality={90}"]);
  expect(hits("a.jsx", code, "16.5.3", { nextConfig: "module.exports = { images: { qualities: [75, 90] } }" })).toEqual([]);
  expect(hits("a.jsx", code, "16.5.3", { nextConfig: "module.exports = { images: { qualities: [80] } }" })).toEqual(["image-quality:quality={90}", "image-quality:quality={75}"]);
  expect(hits("a.jsx", code, "16.5.3", { nextConfig: "module.exports = { images: { qualities: list } }" })).toEqual([]);
  expect(hits("a.jsx", code, "15.3.0")).toEqual([]);
});

it("올리기 계획: 공식 도구 안내, await cookies()는 지금도 가능", () => {
  const file = (name: string, text: string) => ({ file: name, text, current: ["14.2.35"], project: { installed: { next: "14.2.35" } } });
  const plan = planUpgrade([file("lib/a.ts", 'import { cookies } from "next/headers";\ncookies().get("a");'), file("app/page.tsx", "export default function P({ searchParams }) { return searchParams.q; }")], "next", "16.0");
  expect(plan.items.map((i) => `${i.phase} ${i.code}`)).toEqual(["before next-sync-request-api", "together next-sync-params"]);
  expect(formatPlan(plan)).toContain("npx @next/codemod@latest upgrade latest");
});
