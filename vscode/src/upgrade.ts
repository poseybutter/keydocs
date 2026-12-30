import type { Library } from "../../src/types/item";
import { legacyRules } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import { analyze, langOf, type CheckOptions } from "./check";
import { applyEdits, fixEdits, fixable } from "./fix";
import { LIB_LABEL, usesLibrary, type Finding } from "./lint";
import { isEnglish, tr } from "./messages";
import { minifiedFindings, pluginVersion } from "./minified";
import { REPLACEMENT_SINCE } from "./mixed";
import type { Project } from "./project";
import { shownVersion } from "./vendor";

export type Phase = "before" | "together" | "later";

export type UpgradeItem = {
  file: string;
  line: number;
  code: string;
  message: string;
  phase: Phase;
  auto: boolean;
  docsUrl?: string;
  shared: boolean;
  external: boolean;
  version?: string;
};

export type UpgradeFile = {
  file: string;
  text: string;
  current: string[];
  /** 함께 쓰지만 올리지 않는 페이지의 버전 */
  keep?: string[];
  project: Project;
  opts?: CheckOptions;
  shared?: boolean;
  external?: boolean;
  minified?: boolean;
};

export type UpgradePlan = {
  lib: Library;
  to: string;
  from: [string, number][];
  files: number;
  items: UpgradeItem[];
  brokenNow: number;
  brokenPlugins: { file: string; version?: string; message: string }[];
};

/** GSAP 4는 아직 베타 */
export const notReleased = (lib: Library, to: string): boolean => lib === "gsap" && compareVersions(to, "4.0") >= 0;

const RULES = new Map(legacyRules.map((r) => [r.id, r]));
const keyOf = (f: Finding) => `${f.code}@${f.start}`;

function lineOf(text: string, offset: number): number {
  let n = 1;
  for (let i = text.indexOf("\n"); i >= 0 && i < offset; i = text.indexOf("\n", i + 1)) n++;
  return n;
}

const worksNow = (code: string, lowest: string) => {
  const since = REPLACEMENT_SINCE[code];
  return since !== undefined && compareVersions(lowest, since) >= 0;
};

const lowestOf = (versions: string[]) => versions.reduce((a, b) => (compareVersions(b, a) < 0 ? b : a));

function diff(f: UpgradeFile, lib: Library, to: string): { fresh: Finding[]; brokenNow: number } {
  const kind = langOf(f.file)!;
  const at = (version: string, upgrading = false) => analyze(f.text, kind, { ...f.project, installed: { ...f.project.installed, [lib]: version }, types: undefined }, { ...f.opts, mixed: undefined, upgrading });
  const now = new Map(at(lowestOf(f.current)).map((x) => [keyOf(x), x]));
  const next = at(to, true);
  const fresh = next.filter((x) => {
    const before = now.get(keyOf(x));
    return x.code !== "version-behind" && (!before || (before.severity !== "warning" && x.severity === "warning"));
  });
  return { fresh, brokenNow: next.filter((x) => now.get(keyOf(x))?.severity === "warning" && x.severity === "warning" && RULES.get(x.code)?.library === lib).length };
}

export function planUpgrade(files: UpgradeFile[], lib: Library, to: string): UpgradePlan {
  const items: UpgradeItem[] = [];
  const from = new Map<string, number>();
  const brokenPlugins: UpgradePlan["brokenPlugins"] = [];
  let brokenNow = 0;
  let looked = 0;
  for (const f of files) {
    const kind = langOf(f.file);
    const current = f.current.filter((v) => compareVersions(v, to) < 0);
    if (f.minified) {
      if (lib !== "jquery") continue;
      const version = pluginVersion(f.file, f.text);
      const gone = current.length ? minifiedFindings(f.text, lowestOf(current), to, isEnglish() ? "en" : "ko") : [];
      if (f.current.length) {
        const highest = f.current.reduce((x, y) => (compareVersions(y, x) > 0 ? y : x));
        for (const x of minifiedFindings(f.text, undefined, highest, isEnglish() ? "en" : "ko")) brokenPlugins.push({ file: f.file, version, message: x.message });
      }
      if (!gone.length) continue;
      looked++;
      for (const v of current) from.set(v, (from.get(v) ?? 0) + 1);
      for (const x of gone) items.push({ file: f.file, line: 1, ...x, phase: "together", auto: false, shared: !!f.shared, external: true, version });
      continue;
    }
    if (!kind || !current.length) continue;
    const uses = usesLibrary(lib, f.text, { lang: kind.lang, installed: f.project.installed });
    if (!uses && lib !== "tailwind" && lib !== "next") continue;
    const { fresh, brokenNow: broken } = diff({ ...f, current }, lib, to);
    if (!uses && !fresh.length) continue;
    looked++;
    for (const v of current) from.set(v, (from.get(v) ?? 0) + 1);
    brokenNow += broken;
    const auto = new Set(f.external ? [] : fixable(f.text, fresh).map(keyOf));
    for (const x of fresh) {
      items.push({
        file: f.file,
        line: lineOf(f.text, x.start),
        code: x.code,
        message: x.message,
        phase: x.severity !== "warning" ? "later" : worksNow(x.code, lowestOf([...current, ...(f.keep ?? [])])) ? "before" : "together",
        auto: auto.has(keyOf(x)),
        docsUrl: x.docsUrl,
        shared: !!f.shared,
        external: !!f.external,
      });
    }
  }
  return { lib, to, from: [...from].sort((a, b) => compareVersions(a[0], b[0])), files: looked, items, brokenNow, brokenPlugins };
}

export function prepare(f: UpgradeFile, lib: Library, to: string): { text: string; count: number } {
  const current = f.current.filter((v) => compareVersions(v, to) < 0);
  if (notReleased(lib, to) || f.external || f.minified || !langOf(f.file) || !current.length) return { text: f.text, count: 0 };
  let text = f.text;
  let count = 0;
  for (let pass = 0; pass < 5; pass++) {
    const { fresh } = diff({ ...f, text, current }, lib, to);
    const ready = fixable(text, fresh.filter((x) => x.severity === "warning" && worksNow(x.code, lowestOf([...current, ...(f.keep ?? [])]))));
    if (!ready.length) break;
    text = applyEdits(text, fixEdits(text, ready));
    count += ready.length;
  }
  return { text, count };
}

const BY_HAND: Partial<Record<Library, { from: string; ko: string; en: string; url: string }[]>> = {
  jquery: [
    { from: "1.9", ko: '`.attr("checked")` · `.attr("value")`로 지금 상태를 읽는 곳: `.prop()` · `.val()`이어야 함', en: 'Code that reads the current state with `.attr("checked")` or `.attr("value")` needs `.prop()` or `.val()`', url: "https://jquery.com/upgrade-guide/1.9/#attr-versus-prop-" },
    { from: "3.0", ko: "`$(함수)` 안의 코드가 항상 나중에 실행됨: 바로 실행된다고 믿은 순서가 있는지", en: "Code in `$(handler)` always runs later: check for code that relied on it running immediately", url: "https://jquery.com/upgrade-guide/3.0/#breaking-change-document-ready-handlers-are-now-asynchronous" },
    { from: "3.0", ko: "`.width()` · `.height()`가 소수를 돌려줄 수 있음: 정수로 계산하는 레이아웃", en: "`.width()` and `.height()` can return decimals: check layout maths that expects integers", url: "https://jquery.com/upgrade-guide/3.0/#breaking-change-width-height-css-quot-width-quot-and-css-quot-height-quot-can-return-non-integer-values" },
    { from: "3.0", ko: "아무것도 안 고른 여러 개 선택 상자의 `.val()`이 `null` 대신 `[]`", en: "`.val()` on an empty multiple select returns `[]` instead of `null`", url: "https://jquery.com/upgrade-guide/3.0/#breaking-change-select-multiple-with-nothing-selected-returns-an-empty-array" },
    { from: "3.5", ko: "`<div/>`처럼 닫은 태그를 넣는 HTML 글자: `<div></div>`로", en: "HTML strings with self-closed tags such as `<div/>` need `<div></div>`", url: "https://jquery.com/upgrade-guide/3.5/" },
  ],
  react: [
    { from: "18.0", ko: "같은 순간의 setState 여러 번이 한 번에 처리됨 (자동 배칭): 중간 상태를 바로 읽는 코드", en: "Multiple setState calls are batched automatically: check code that reads state in between", url: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#automatic-batching" },
    { from: "18.0", ko: "개발 중 StrictMode에서 effect가 두 번 실행됨: 정리 함수가 빠진 useEffect", en: "Effects run twice in development with StrictMode: look for useEffect without a cleanup function", url: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#updates-to-strict-mode" },
    { from: "19.0", ko: "`<script>`로 불러오는 UMD 파일이 없어짐: CDN으로 쓰는 페이지는 ESM 주소로", en: "UMD builds are gone: pages that load React with a script tag need an ESM CDN", url: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide#umd-builds-removed" },
    { from: "19.0", ko: "TypeScript 타입 변화 (useRef 인자 필수 등): `npx types-react-codemod@latest preset-19 ./src`", en: "TypeScript type changes, such as the required useRef argument: `npx types-react-codemod@latest preset-19 ./src`", url: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide#typescript-changes" },
  ],
  swiper: [
    { from: "9.0", ko: "`loop`가 슬라이드를 복제하지 않고 순서를 바꿈: 복제된 슬라이드를 직접 다루는 코드, 슬라이드 수가 적은 곳", en: "`loop` rearranges slides instead of duplicating them: check code that touches duplicates and sliders with few slides", url: "https://swiperjs.com/migration-guide-v9" },
    { from: "12.0", ko: "이전 · 다음 화살표가 글꼴에서 SVG로 바뀜: `.swiper-button-next::after`로 모양을 바꾼 CSS", en: "Navigation arrows are now SVG instead of a font: check CSS that styles `.swiper-button-next::after`", url: "https://github.com/nolimits4web/swiper/blob/master/CHANGELOG.md" },
    { from: "14.0", ko: "Chrome · Edge 110, Safari 16.4, Firefox 110 이상만 지원", en: "Requires Chrome or Edge 110, Safari 16.4 or Firefox 110", url: "https://github.com/nolimits4web/swiper/blob/master/CHANGELOG.md" },
  ],
  gsap: [
    { from: "3.0", ko: "`overwrite` 기본값이 `\"auto\"`에서 `false`로 바뀜: 같은 요소에 트윈이 겹치는 곳(hover 등). 예전처럼 하려면 `gsap.defaults({ overwrite: \"auto\" })` 한 번", en: "The default `overwrite` changed from `\"auto\"` to `false`: check tweens that overlap on the same element, such as hover effects. Call `gsap.defaults({ overwrite: \"auto\" })` once to keep the old behavior", url: "https://gsap.com/resources/3-migration/#overwriting" },
    { from: "3.0", ko: "플러그인 파일도 3용으로 같이 바꾸고 `gsap.registerPlugin()`으로 등록", en: "Replace plugin files with their GSAP 3 versions too, and register them with `gsap.registerPlugin()`", url: "https://gsap.com/resources/3-migration/#loading-plugins" },
    { from: "3.0", ko: "`RoughEase` · `SlowMo` · `ExpoScaleEase`는 EasePack 파일을 따로 불러와야 함", en: "`RoughEase`, `SlowMo` and `ExpoScaleEase` need the separate EasePack file", url: "https://gsap.com/resources/3-migration/#easing-optional" },
    { from: "3.0", ko: "콜백 안의 `this.target`은 `this.targets()`(배열)로", en: "`this.target` inside callbacks is now `this.targets()`, an array", url: "https://gsap.com/resources/3-migration/#callback-scope" },
    { from: "3.0", ko: "`timeScale()`과 `reversed()`가 연결됨: `reverse()`하면 timeScale이 음수가 됨", en: "`timeScale()` and `reversed()` are linked: `reverse()` makes timeScale negative", url: "https://gsap.com/resources/3-migration/#timescale-and-reversed" },
    { from: "3.8", ko: "ScrollTrigger `snap`이 가장 가까운 곳 대신 마지막으로 스크롤한 방향으로 붙음", en: "ScrollTrigger `snap` follows the last scroll direction instead of going to the closest value", url: "https://gsap.com/blog/3-8/#directional-snapping" },
    { from: "3.13", ko: "SplitText `wordsClass: \"word++\"` 번호가 요소마다 1부터 다시 시작: 그 클래스를 쓰는 CSS · 선택자", en: "SplitText numbering such as `wordsClass: \"word++\"` restarts for each element: check CSS and selectors that use those classes", url: "https://gsap.com/blog/3-13/#a-few-very-uncommon-breaking-changes-in-splittext-v313" },
  ],
  next: [
    { from: "15.0", ko: "`fetch`와 Route Handler의 `GET`이 기본으로 캐시되지 않음: 캐시에 의존하던 페이지의 속도 · 요청 수", en: "`fetch` and Route Handler `GET` are no longer cached by default: check pages that relied on caching", url: "https://nextjs.org/docs/app/guides/upgrading/version-15#fetch-requests" },
    { from: "16.0", ko: "Turbopack이 기본: `webpack` 설정이 있으면 `next build`가 실패", en: "Turbopack is the default: `next build` fails if you have a custom `webpack` config", url: "https://nextjs.org/docs/app/guides/upgrading/version-16#turbopack-by-default" },
    { from: "16.0", ko: "이미지 캐시 시간(`minimumCacheTTL`) 기본값이 60초에서 4시간으로 늘어남", en: "The default image cache time (`minimumCacheTTL`) went from 60 seconds to 4 hours", url: "https://nextjs.org/docs/app/guides/upgrading/version-16#minimumcachettl-default-breaking-change" },
    { from: "16.0", ko: "페이지를 이동할 때 `scroll-behavior: smooth`를 자동으로 끄지 않음", en: "Next.js no longer overrides `scroll-behavior: smooth` during navigation", url: "https://nextjs.org/docs/app/guides/upgrading/version-16#scroll-behavior-override" },
  ],
  tailwind: [
    { from: "4.0", ko: "Safari 16.4 · Chrome 111 · Firefox 128 이상만 지원: 더 옛 브라우저를 지원해야 하면 3.4에 머무르기", en: "Requires Safari 16.4, Chrome 111 or Firefox 128. Stay on 3.4 if you support older browsers", url: "https://tailwindcss.com/docs/upgrade-guide#browser-requirements" },
    { from: "4.0", ko: "버튼 커서가 손 모양에서 기본 화살표로 바뀜", en: "Buttons use the default cursor instead of a pointer", url: "https://tailwindcss.com/docs/upgrade-guide#buttons-use-the-default-cursor" },
    { from: "4.0", ko: "`hover:`가 마우스를 쓸 수 있는 기기에서만 적용됨: 터치 화면에서 탭으로 열리던 것", en: "`hover:` only applies on devices that can hover: check anything that relied on tap on touch screens", url: "https://tailwindcss.com/docs/upgrade-guide#hover-styles-on-mobile" },
    { from: "4.0", ko: "`space-y-*` · `divide-*` 여백과 선이 다음 요소의 위가 아니라 앞 요소의 아래에 붙음: 자식에 여백을 따로 준 곳", en: "`space-y-*` and `divide-*` now style the bottom of each item instead of the top of the next: check children with their own margins", url: "https://tailwindcss.com/docs/upgrade-guide#space-between-selector" },
  ],
  sass: [
    { from: "1.92.0", ko: "중첩 규칙 뒤에 쓴 속성이 앞으로 당겨지지 않고 쓴 순서대로 나옴: 덮어쓰는 순서가 달라질 수 있음", en: "Declarations after nested rules stay in the order you wrote them, so what overrides what can change", url: "https://sass-lang.com/documentation/breaking-changes/mixed-decls/" },
    { from: "2.0.0", ko: "`15px -$size`처럼 앞만 띄운 - · +는 컴파일 오류: 양쪽을 띄우거나 괄호로", en: "`15px -$size`, with a space only before the operator, no longer compiles: add spaces on both sides or use parentheses", url: "https://sass-lang.com/documentation/breaking-changes/strict-unary/" },
    { from: "2.0.0", ko: "옛 JavaScript API(`sass.render()`)와 `import sass from \"sass\"`가 삭제됨: 빌드 도구와 플러그인도 새 버전으로", en: "The legacy JavaScript API (`sass.render()`) and `import sass from \"sass\"` were removed: update build tools and plugins too", url: "https://sass-lang.com/documentation/breaking-changes/legacy-js-api/" },
  ],
};
const GUIDE: Partial<Record<Library, string>> = {
  jquery: "https://jquery.com/upgrade-guide/",
  react: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide",
  gsap: "https://gsap.com/resources/3-migration/",
  swiper: "https://swiperjs.com/changelog",
  sass: "https://sass-lang.com/documentation/breaking-changes/",
  tailwind: "https://tailwindcss.com/docs/upgrade-guide",
  next: "https://nextjs.org/docs/app/guides/upgrading/version-16",
};

const MAX_PLACES = 5;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export type FormatOptions = {
  all?: boolean;
  linkOf?: (file: string, line: number) => string;
};

function section(items: UpgradeItem[], { all, linkOf }: FormatOptions): string[] {
  const groups = new Map<string, UpgradeItem[]>();
  for (const i of items) groups.set(i.message, [...(groups.get(i.message) ?? []), i]);
  return [...groups.values()]
    .sort((a, b) => b.length - a.length)
    .flatMap((g) => {
      const files = new Set(g.map((i) => i.file)).size;
      const auto = g.filter((i) => i.auto).length;
      const how = auto && g[0].phase === "together" ? tr("버전을 올린 뒤 자동으로 고칠 수 있음", "auto-fix after the upgrade") : auto === g.length ? tr("자동 수정", "auto-fix") : auto ? tr(`자동 수정 ${auto}곳`, `${auto} auto-fix`) : tr("직접 수정", "by hand");
      const link = g[0].docsUrl ? ` ([${tr("공식 문서", "docs")}](${g[0].docsUrl}))` : "";
      const places = all ? g : g.slice(0, MAX_PLACES);
      const where = (i: UpgradeItem) => (linkOf ? `[${i.file}:${i.line}](${linkOf(i.file, i.line)})` : `${i.file}:${i.line}`);
      return [
        `- **${tr(`${g.length}곳 · 파일 ${files}개`, `${plural(g.length, "place")} in ${plural(files, "file")}`)}** · ${how} · ${g[0].message}${link}`,
        ...places.map((i) => `  - ${where(i)}${i.version ? tr(` (지금 v${i.version})`, ` (now v${i.version})`) : ""}${i.shared ? tr(" (안 올리는 페이지도 같이 씀)", " (also used by pages you are not upgrading)") : ""}`),
        ...(places.length < g.length ? [`  - ${tr(`외 ${g.length - places.length}곳`, `and ${g.length - places.length} more`)}`] : []),
      ];
    });
}

export function formatPlan(plan: UpgradePlan, options: FormatOptions = {}): string {
  const { lib, to, items } = plan;
  const name = LIB_LABEL[lib];
  const from = plan.from.map(([v, n]) => `${shownVersion(v)} (${tr(`파일 ${n}개`, plural(n, "file"))})`).join(", ");
  const own = items.filter((i) => !i.external);
  const external = items.filter((i) => i.external && i.phase !== "later");
  const by = (phase: Phase) => own.filter((i) => i.phase === phase);
  const [before, together, later] = [by("before"), by("together"), by("later")];
  const split = together.filter((i) => i.shared);
  const lines = [`# ${tr(`${name} ${shownVersion(to)}로 올리기 계획`, `Upgrade plan: ${name} ${shownVersion(to)}`)}`, ""];
  if (notReleased(lib, to))
    return [
      ...lines,
      tr("GSAP 4는 아직 베타라서 계획을 만들지 않았습니다.", "GSAP 4 is still in beta, so keydocs does not plan this upgrade yet"),
      "",
      `- ${tr("베타에서는 `TweenMax` · `TimelineMax` · `Power2.easeOut` · `gsap.to(el, 1, { … })`처럼 옛 문법이 기본으로 동작하지 않습니다.", "In the beta, old syntax such as `TweenMax`, `TimelineMax`, `Power2.easeOut` and `gsap.to(el, 1, { … })` does not work by default")} ([${tr("4.0.0-beta.6 안내", "4.0.0-beta.6 notes")}](https://unpkg.com/gsap@4.0.0-beta.6/AGENTS.md))`,
      `- ${tr("미리 정리하려면 `keydocs check --deprecated`로 옛 문법을 찾아보세요.", "To prepare, find old syntax with `keydocs check --deprecated`")}`,
      "",
    ].join("\n");
  if (!plan.files) return [...lines, tr(`${name} ${shownVersion(to)}보다 낮은 버전을 쓰는 파일이 없습니다.`, `No files use ${name} below ${shownVersion(to)}`), ""].join("\n");

  const lowest = plan.from[0][0];
  lines.push(
    `- ${tr("지금 버전", "Current versions")}: ${from}`,
    `- ${tr(`새로 깨지는 곳 ${before.length + together.length + external.length}`, `New breakages: ${before.length + together.length + external.length}`)} (${tr(`미리 고칠 수 있음 ${before.length} · 같이 바꿔야 함 ${together.length} · 외부 코드 ${external.length}`, `${before.length} can be fixed first, ${together.length} must change together, ${external.length} in third-party code`)})`,
    ...(plan.brokenNow ? [`- ${tr(`버전과 상관없이 지금도 깨지는 곳이 ${plan.brokenNow}곳 있습니다. \`keydocs check\`로 확인하세요.`, `Already broken today: ${plan.brokenNow}. See \`keydocs check\``)}`] : []),
    ...plan.brokenPlugins
      .slice(0, options.all ? undefined : MAX_PLACES)
      .map((p) => `- ${tr("지금도 깨질 수 있는 플러그인", "Plugin that may be broken today")}: ${p.file}${p.version ? ` v${p.version}` : ""} (${p.message})`),
    ""
  );
  if (lib === "tailwind" && compareVersions(lowest, "4.0") < 0 && compareVersions(to, "4.0") >= 0)
    lines.push(
      `> ${tr("클래스 이름과 설정은 공식 도구로 바꾸세요. 새 브랜치에서 `npx @tailwindcss/upgrade`를 실행하면 됩니다. 아래는 그 도구가 고치지 않는 부분입니다.", "Convert class names and config with the official tool: run `npx @tailwindcss/upgrade` on a new branch. The list below is what the tool leaves behind")} ([${tr("공식 문서", "docs")}](https://tailwindcss.com/docs/upgrade-guide#using-the-upgrade-tool))`,
      ""
    );
  if (lib === "next")
    lines.push(
      `> ${tr("먼저 새 브랜치에서 공식 도구를 실행하세요. `npx @next/codemod@latest upgrade latest` 다음에 `npx @next/codemod@latest next-async-request-api .`입니다. 아래는 빌드와 타입 검사가 알려 주지 않는 부분입니다.", "Run the official tools first on a new branch: `npx @next/codemod@latest upgrade latest`, then `npx @next/codemod@latest next-async-request-api .`. The list below is what the build and type check do not report")} ([${tr("공식 문서", "docs")}](https://nextjs.org/docs/app/guides/upgrading/codemods))`,
      ""
    );
  const add = (title: string, intro: string, list: UpgradeItem[]) => lines.push(`## ${title}`, "", ...(list.length ? [intro, "", ...section(list, options)] : [tr("없음", "Nothing to do")]), "");
  add(
    tr("1. 먼저 고치고 배포", "1. Fix and ship first"),
    tr(`지금 쓰는 ${shownVersion(lowest)}에서도 동작하는 코드로 바꿀 수 있습니다. 버전을 올리기 전에 먼저 배포하고 확인하세요.`, `The new code also works on ${shownVersion(lowest)}, so you can ship and test it before the upgrade`),
    before
  );
  add(
    tr("2. 버전과 같이 바꾸기", "2. Change together with the version"),
    tr("새 버전에서만 동작하거나, 지금 버전에서도 동작하는지 확인하지 못한 코드입니다.", "The new code only works on the new version, or keydocs cannot confirm that it works today"),
    together
  );
  if (split.length)
    lines.push(tr(`> 이 중 ${split.length}곳은 버전을 올리지 않는 페이지도 같이 씁니다. 한 파일로 두 버전을 맞출 수 없으면 파일을 나누세요.`, `> ${plural(split.length, "place")} above ${split.length === 1 ? "is" : "are"} in files that pages you are not upgrading also use. If one file cannot support both versions, give the upgraded pages their own copy`), "");
  if (external.length) add(tr("3. 외부 플러그인 새 버전으로", "3. Update third-party plugins"), tr("직접 고치지 말고 새 버전이 있는지 확인하세요.", "Do not edit these. Look for a newer release"), external);

  const passed = (v: string) => compareVersions(lowest, v) < 0 && compareVersions(to, v) >= 0;
  const hand = (BY_HAND[lib] ?? []).filter((h) => passed(h.from));
  lines.push(`## ${tr("직접 확인할 것", "Check by hand")}`, "", tr("코드만 읽어서는 알 수 없는 변화입니다.", "Changes that cannot be found by reading code"), "");
  for (const h of hand) lines.push(`- ${tr(h.ko, h.en)} ([${h.from}](${h.url}))`);
  lines.push(`- ${tr("압축된 파일(.min.js)에서는 확실한 것만 찾습니다. 새 버전을 지원하는지 각 플러그인 문서에서 확인하세요.", "Minified files (.min.js) are only checked for clear cases. See each plugin's docs for supported versions")}`);
  if (lib === "jquery") lines.push(`- ${tr("함수 인자로 받은 변수처럼 jQuery 객체인지 알 수 없는 `.size()`는 빠졌을 수 있습니다. 한 번 더 검색해 보세요.", "`.size()` on values that keydocs cannot tell are jQuery objects, such as function parameters, may be missing. Search for it once more")}`);
  if (GUIDE[lib]) lines.push(`- ${tr("공식 업그레이드 가이드", "Official upgrade guide")}: ${GUIDE[lib]}`);
  if (lib === "jquery") lines.push(`- ${tr("jQuery Migrate를 같이 불러와 테스트하면, 실행 중에 쓰인 옛 기능을 콘솔에서 볼 수 있습니다.", "Load jQuery Migrate while testing. It logs removed features to the console as they run")}: https://github.com/jquery/jquery-migrate`);
  if (later.length) lines.push("", `## ${tr("나중에", "Later")}`, "", tr(`새 버전에서도 동작하는 옛 문법이 ${later.length}곳 있습니다. 나중에 따로 정리해도 됩니다.`, `${plural(later.length, "place")} with deprecated syntax that still works. Clean up separately`), "", ...section(later, options));
  return lines.join("\n") + "\n";
}
