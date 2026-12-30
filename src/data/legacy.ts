import type { Library } from "../types/item";
import { compareVersions } from "../lib/version";

export type LegacyStatus = "removed" | "deprecated" | "legacy";

export type LegacyFind =
  | { scope: string; key: string }
  | {
      code: RegExp;
      strings?: boolean;
      /** script 밖 마크업도 검사 */
      markup?: boolean;
    }
  | { custom: true };

export type LegacyRule = {
  id: string;
  library: Library;
  status: LegacyStatus;
  since: string;
  /** deprecated 이후 실제로 삭제된 버전 */
  removedIn?: string;
  find: LegacyFind;
  old?: string;
  message: string;
  fix?: string | ((m: RegExpMatchArray, text: string) => string | undefined);
  /** 새 버전에서도 정상인 코드라 올리기 계획에서만 표시 */
  upgradeOnly?: boolean;
  /** TypeScript가 이미 잡는 규칙 */
  caughtByTypes?: boolean;
  jsxOnly?: boolean;
  test?: (m: RegExpMatchArray, text: string) => boolean;
  /** 삭제된 버전부터는 다른 뜻의 정상 코드 */
  validAfterRemoval?: (m: RegExpMatchArray, text: string) => boolean;
  docsUrl: string;
};

const HANDLER = String.raw`(?=function\b|async\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>|[A-Za-z_$][\w$.]*\s*\))`;

const TRAVERSE = /\.(?:find|children|filter|parent|parents|siblings|closest|eq|not|next|prev|first|last|end)\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/;

/** Map, d3에도 같은 이름의 메서드가 있음 */
function likelyJquery(text: string, dot: number): boolean {
  if (onJquery(text, dot)) return true;
  const before = text.slice(Math.max(0, dot - 300), dot);
  if (TRAVERSE.test(before)) return true;
  const name = /(?:^|[^\w$.])([A-Za-z_][\w$]*)\s*$/.exec(before)?.[1];
  return !!name && new RegExp(String.raw`(?:^|[^\w$.])${name}\s*=\s*(?:\$|jQuery)\s*\(`).test(text);
}

function openingOf(text: string, close: number): number {
  let depth = 0;
  for (let i = close; i >= 0; i--) {
    if (text[i] === ")") depth++;
    else if (text[i] === "(" && --depth === 0) return i;
  }
  return -1;
}

function onAjax(text: string, dot: number): boolean {
  let i = dot;
  for (;;) {
    const before = text.slice(0, i).trimEnd();
    if (!before.endsWith(")")) return false;
    const open = openingOf(before, before.length - 1);
    if (open < 0) return false;
    const call = /(?:(\$|\bjQuery)\s*\.\s*(?:ajax|get|post|getJSON|getScript)|\.\s*(?:success|error|complete|done|fail|always))\s*$/.exec(before.slice(0, open));
    if (!call) return false;
    if (call[1]) return true;
    i = call.index;
  }
}

function dividesInSass(m: RegExpMatchArray, text: string): boolean {
  const at = m.index! + m[0].lastIndexOf("/");
  const start = Math.max(text.lastIndexOf(";", at), text.lastIndexOf("{", at), text.lastIndexOf("}", at)) + 1;
  const before = text.slice(start, at);
  if (m.groups!.left === ")" && !/\$[\w-]+[^()]*\)\s*$/.test(before)) return false;
  let depth = 0;
  for (let i = before.length - 1; i >= 0; i--) {
    if (before[i] === ")") depth++;
    else if (before[i] === "(" && depth-- === 0) {
      if (/(?:calc|min|max|clamp|round|abs|sign|mod|rem|hypot|pow|sqrt|exp|log|sin|cos|tan|url|var|rgba?|hsla?|color|oklch|lab|lch)$/i.test(before.slice(0, i))) return false;
      depth = 0;
    }
  }
  return true;
}

const SLASH_PROPS = /(?:^|[\s;{])(?:aspect-ratio|grid(?:-area|-row|-column)?|font|border-radius)\s*:[^:;{}]*$/;
const RADIUS_DIVIDED = /border-radius\s*:[^;{}]*$/;

/** aspect-ratio: $w / $h, border-radius: $a / $b */
function separatesInSass(m: RegExpMatchArray, text: string): boolean {
  const at = m.index! + m[0].lastIndexOf("/");
  const before = text.slice(Math.max(0, at - 300), at);
  const value = SLASH_PROPS.exec(before)?.[0];
  if (!value || value.split("(").length > value.split(")").length) return false;
  return !(RADIUS_DIVIDED.test(before) && /^\/\s*[\d.]+\s*(?:[;})\s]|$)/.test(text.slice(at)));
}

const definedInSass = (name: string, text: string) => new RegExp(String.raw`@(?:function|mixin)\s+${name}\b`).test(text);

function twoFunctions(text: string, open: number): boolean {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if ("([{".includes(text[i])) depth++;
    else if (")]}".includes(text[i]) && --depth === 0) return false;
    else if (text[i] === "," && depth === 1) return /^\s*(?:function\b|\([^()]*\)\s*=>|\w+\s*=>)/.test(text.slice(i + 1, i + 200));
  }
  return false;
}

const NOT_CHAINED = new Set(["get", "data", "toArray"]);

export function onJquery(text: string, dot: number): boolean {
  let i = dot - 1;
  const skipSpace = () => {
    while (/\s/.test(text[i] ?? "")) i--;
  };
  for (;;) {
    skipSpace();
    let called = false;
    let indexed = false;
    while (text[i] === ")" || text[i] === "]") {
      if (text[i] === ")") called = true;
      else indexed = true;
      let depth = 0;
      do {
        if (text[i] === ")" || text[i] === "]") depth++;
        else if (text[i] === "(" || text[i] === "[") depth--;
        i--;
      } while (depth > 0 && i >= 0);
      skipSpace();
    }
    const end = i + 1;
    while (/[\w$]/.test(text[i] ?? "")) i--;
    const name = text.slice(i + 1, end);
    if (indexed) return false;
    if (name === "$" || name === "jQuery") return called;
    if (name.startsWith("$") && !called) return true;
    skipSpace();
    if (!name || text[i] !== "." || (called && NOT_CHAINED.has(name))) return false;
    i--;
  }
}

/** .load(url)은 Ajax */
function isHandlerCall(m: RegExpMatchArray, text: string): boolean {
  const arg = text.slice(m.index! + m[0].length);
  if (/^(?:function\b|async\b|\([^()]*\)\s*=>|[\w$]+\s*=>)/.test(arg)) return true;
  if (m.groups?.ev === "load" && /^[\w$.]*(?:url|path|href|src|page)\b/i.test(arg)) return false;
  return onJquery(text, m.index!);
}

const jqStatic = (name: string, kind: "call" | "property" = "call") =>
  new RegExp(String.raw`(?<hit>(?:\$|\bjQuery)\.` + name.replace(/\./g, "\\.") + ")" + (kind === "call" ? String.raw`\s*\(` : String.raw`\b`));

const GSAP3 = "https://gsap.com/resources/3-migration/";
const GSAP_SPLIT = "https://gsap.com/blog/3-13/#a-few-very-uncommon-breaking-changes-in-splittext-v313";
const GSAP2_GLOBAL = "pauseAll|resumeAll|killAll|globalTimeScale";
const GSAP2_DEFAULTS = "defaultEase|defaultOverwrite";
const splitTextOption = (option: string) => new RegExp(String.raw`\bSplitText(?:\s*\.\s*create)?\s*\([^{};]*\{[^{}]*?\b` + option);
const TAILWIND4 = "https://tailwindcss.com/docs/upgrade-guide";
const SWIPER_CHANGELOG = "https://github.com/nolimits4web/swiper/blob/master/CHANGELOG.md";
const R19 = "https://react.dev/blog/2024/04/25/react-19-upgrade-guide";
const jq = (name: string) => `https://api.jquery.com/${name}/`;
const JQ4_REMOVED = "https://jquery.com/upgrade-guide/4.0/#breaking-change-deprecated-apis-removed";

export function effectiveRule(rule: LegacyRule, version?: string): { status: LegacyStatus; since: string } {
  if (rule.removedIn && version && compareVersions(version, rule.removedIn) >= 0) return { status: "removed", since: rule.removedIn };
  return { status: rule.status, since: rule.since };
}

function easeFix(m: RegExpMatchArray, text: string): string {
  const { name, type } = m.groups!;
  const ease = `${name.toLowerCase()}.${type === "InOut" ? "inOut" : type.toLowerCase()}`;
  return /["'`]/.test(text[m.index! - 1] ?? "") ? ease : `"${ease}"`;
}

const SWIPER_MODULES =
  "Navigation|Pagination|Scrollbar|Autoplay|A11y|Grid|FreeMode|Thumbs|Mousewheel|Keyboard|Parallax|Zoom|Controller|History|HashNavigation|Virtual|Manipulation|EffectFade|EffectCube|EffectFlip|EffectCoverflow|EffectCards|EffectCreative";

export const legacyRules: LegacyRule[] = [
  {
    id: "gsap-tweenmax-call",
    library: "gsap",
    status: "legacy",
    since: "3.0",
    find: { code: /\b(?<hit>TweenMax|TweenLite)(?=\s*\.\s*(?:to|from|fromTo|set)\s*\()/ },
    message: "TweenMax, TweenLite 대신 gsap",
    fix: "gsap",
    docsUrl: `${GSAP3}#new-tweentimeline-syntax-optional`,
  },
  {
    id: "gsap-timeline-new",
    library: "gsap",
    status: "legacy",
    since: "3.0",
    find: { code: /\bnew\s+(?:TimelineMax|TimelineLite)\s*\(/ },
    message: "new TimelineMax() 대신 gsap.timeline()",
    fix: "gsap.timeline(",
    docsUrl: `${GSAP3}#new-tweentimeline-syntax-optional`,
  },
  {
    id: "gsap-old-class",
    library: "gsap",
    status: "legacy",
    since: "3.0",
    find: { code: /(?<!new\s+)\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b(?!\s*\.\s*(?:(?:to|from|fromTo|set|pauseAll|resumeAll|killAll|globalTimeScale)\s*\(|(?:defaultEase|defaultOverwrite|autoSleep|selector|ticker)\b))/ },
    message: "TweenMax, TimelineMax 같은 옛 클래스 대신 gsap, gsap.timeline()",
    docsUrl: `${GSAP3}#new-tweentimeline-syntax-optional`,
  },
  {
    id: "gsap-ease",
    library: "gsap",
    status: "legacy",
    since: "3.0",
    find: { code: /\b(?<hit>(?<name>Power[0-4]|Back|Bounce|Circ|Elastic|Expo|Sine)\.ease(?<type>InOut|In|Out))\b(?!\s*\.\s*config)/, strings: true },
    message: 'Power3.easeInOut 대신 "power3.inOut" 문자열',
    fix: easeFix,
    docsUrl: `${GSAP3}#easing-optional`,
  },
  {
    id: "gsap-ease-linear",
    library: "gsap",
    status: "legacy",
    since: "3.0",
    find: { code: /\b(?<hit>Linear\.easeNone)\b/, strings: true },
    message: 'Linear.easeNone 대신 "none"',
    fix: (m, text) => (/["'`]/.test(text[m.index! - 1] ?? "") ? "none" : '"none"'),
    docsUrl: `${GSAP3}#easing-optional`,
  },
  {
    id: "gsap-stagger-methods",
    old: "staggerTo() · staggerFrom() · staggerFromTo()",
    library: "gsap",
    status: "legacy",
    since: "3.0",
    find: { code: /\.(?<hit>stagger(?:To|From|FromTo))\s*\(/ },
    message: "옛 stagger 메서드 대신 트윈의 stagger 속성. 옛 메서드는 배열이 아니라 타임라인을 돌려줌",
    docsUrl: `${GSAP3}#staggers-optional`,
  },
  {
    id: "gsap-cycle",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { scope: "gsap", key: "cycle" },
    message: "cycle 대신 gsap.utils.wrap()",
    docsUrl: `${GSAP3}#cycle`,
  },
  {
    id: "gsap-classname",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { scope: "gsap", key: "className" },
    message: "className 트윈 삭제. 속성을 직접 애니메이션하거나 onComplete에서 classList.add()",
    docsUrl: `${GSAP3}#classname-tweens-removed`,
  },
  ...["onStartScope", "onUpdateScope", "onCompleteScope", "onReverseCompleteScope"].map(
    (key): LegacyRule => ({
      id: `gsap-${key}`,
      library: "gsap",
      status: "removed",
      since: "3.0",
      find: { scope: "gsap", key },
      message: `${key} 삭제. callbackScope 또는 함수에 .bind()`,
      docsUrl: `${GSAP3}#callback-scope`,
    })
  ),
  {
    id: "gsap-throwprops",
    caughtByTypes: true,
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\bThrowPropsPlugin\b/ },
    message: "ThrowPropsPlugin → InertiaPlugin (이름 변경)",
    fix: "InertiaPlugin",
    docsUrl: `${GSAP3}#throwpropsplugin-renamed-inertiaplugin`,
  },
  {
    id: "gsap-bezier-plugin",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\bBezierPlugin\b/ },
    message: "BezierPlugin 대신 MotionPathPlugin",
    docsUrl: `${GSAP3}#motionpathplugin-replaces-bezierplugin`,
  },
  {
    id: "gsap-bezier-key",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { scope: "gsap", key: "bezier" },
    message: "bezier 대신 motionPath (MotionPathPlugin)",
    docsUrl: `${GSAP3}#motionpathplugin-replaces-bezierplugin`,
  },
  {
    id: "gsap-add-callback",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\.(?<hit>addCallback)\s*\(/ },
    message: "timeline.addCallback() 대신 .call() (인자 순서 다름)",
    docsUrl: `${GSAP3}#removed-methodsproperties`,
  },
  {
    id: "gsap-gstransform",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\.(?<hit>_gsTransform)\b/ },
    message: "_gsTransform 대신 gsap.getProperty()",
    docsUrl: `${GSAP3}#getting-an-objects-properties`,
  },
  {
    id: "gsap-ticker-events",
    old: "TweenMax.ticker.addEventListener()",
    library: "gsap",
    status: "removed",
    since: "3.0",
    // ticker라는 이름의 DOM 요소 제외
    find: { code: /\b(?<hit>(?:TweenMax|TweenLite|gsap)\s*\.\s*ticker\s*\.\s*(?:addEventListener|removeEventListener|useRAF))\s*\(/ },
    message: "ticker.addEventListener() 대신 gsap.ticker.add(함수), 뺄 때는 remove(함수). useRAF()는 대체 없이 삭제",
    docsUrl: `${GSAP3}#ticker`,
  },
  {
    id: "gsap-global-controls",
    old: "TweenMax.pauseAll() · resumeAll() · killAll() · globalTimeScale()",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: new RegExp(String.raw`\b(?<hit>(?:TweenMax|TimelineMax|TweenLite|TimelineLite|gsap)\s*\.\s*(?<name>${GSAP2_GLOBAL}))\s*\(`) },
    message: "pauseAll(), killAll() 같은 전체 제어 대신 gsap.globalTimeline의 pause(), resume(), clear(), timeScale()",
    // 인자가 있으면 동작이 다름
    fix: (m, text) => {
      const name = m.groups!.name;
      const empty = /^\s*\)/.test(text.slice(m.index! + m[0].length));
      if (name === "globalTimeScale") return "gsap.globalTimeline.timeScale";
      return empty && name !== "killAll" ? `gsap.globalTimeline.${name.replace("All", "")}` : undefined;
    },
    docsUrl: `${GSAP3}#removed-methodsproperties`,
  },
  {
    id: "gsap-static-defaults",
    old: "TweenLite.defaultEase · TweenLite.defaultOverwrite · CSSPlugin.defaultTransformPerspective",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: new RegExp(String.raw`\b(?<hit>(?:(?:TweenMax|TweenLite)\s*\.\s*(?:${GSAP2_DEFAULTS})|CSSPlugin\s*\.\s*(?:defaultTransformPerspective|defaultSmoothOrigin)))\b`) },
    message: "defaultEase, defaultOverwrite 같은 옛 기본값은 오류 없이 무시됨. gsap.defaults({ … }) 사용",
    docsUrl: `${GSAP3}#defaults`,
  },
  {
    id: "gsap-static-config",
    old: "TweenLite.autoSleep · CSSPlugin.defaultForce3D · CSSPlugin.suffixMap",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\b(?<hit>(?:TweenMax|TweenLite)\s*\.\s*autoSleep|CSSPlugin\s*\.\s*(?:defaultForce3D|suffixMap))\b/ },
    message: "autoSleep, defaultForce3D, suffixMap 대신 gsap.config({ autoSleep, force3D, units })",
    docsUrl: `${GSAP3}#defaults`,
  },
  {
    id: "gsap-selector",
    old: "TweenLite.selector",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\b(?<hit>(?:TweenMax|TweenLite)\s*\.\s*selector)\b/ },
    message: "TweenLite.selector 대신 document.querySelectorAll()",
    docsUrl: `${GSAP3}#removed-methodsproperties`,
  },
  {
    id: "gsap-color-props",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { scope: "gsap", key: "colorProps" },
    message: "colorProps 삭제. 색 속성을 트윈에 바로 적기",
    docsUrl: `${GSAP3}#colorpropsplugin-unnecessary`,
  },
  {
    id: "gsap-skew-type",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { scope: "gsap", key: "skewType" },
    message: "skewType 삭제. 필요하면 공식 compensatedSkew 도우미 함수",
    docsUrl: `${GSAP3}#skewtype-eliminated`,
  },
  {
    id: "gsap-on-overwrite",
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { scope: "gsap", key: "onOverwrite" },
    message: "onOverwrite 대신 onInterrupt (kill()로 멈출 때도 실행됨)",
    docsUrl: `${GSAP3}#overwriting`,
  },
  {
    id: "gsap-overwrite-mode",
    caughtByTypes: true,
    old: 'overwrite: "concurrent" · "preexisting" · "allOnStart"',
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\boverwrite\s*:\s*["'](?<hit>concurrent|preexisting|allOnStart)["']/, strings: true },
    message: 'overwrite는 "auto", true, false만 가능',
    docsUrl: `${GSAP3}#overwriting`,
  },
  {
    id: "gsap-self-param",
    old: 'onCompleteParams: ["{self}"]',
    library: "gsap",
    status: "removed",
    since: "3.0",
    find: { code: /\bon(?:Start|Update|Complete|Repeat|ReverseComplete)Params\s*:\s*\[[^\]]*?["'](?<hit>\{self\})["']/, strings: true },
    message: '"{self}" 삭제. 콜백 안의 this가 트윈 (화살표 함수는 제외)',
    docsUrl: `${GSAP3}#callback-scope`,
  },
  {
    id: "gsap-splittext-line-threshold",
    library: "gsap",
    status: "removed",
    since: "3.13",
    find: { code: splitTextOption(String.raw`(?<hit>lineThreshold)\s*:`) },
    message: "SplitText lineThreshold 삭제. 줄 구분이 새 방식이라 필요 없음",
    docsUrl: GSAP_SPLIT,
  },
  {
    id: "gsap-splittext-position",
    old: 'SplitText position: "absolute"',
    library: "gsap",
    status: "removed",
    since: "3.13",
    find: { code: splitTextOption(String.raw`(?<hit>position)\s*:\s*["']absolute["']`), strings: true },
    message: 'SplitText position: "absolute" 삭제. top, left 대신 x, y로 움직이기',
    docsUrl: GSAP_SPLIT,
  },
  {
    id: "gsap-splittext-special-chars",
    old: "SplitText specialChars: 함수",
    library: "gsap",
    status: "removed",
    since: "3.13",
    find: { code: splitTextOption(String.raw`(?<hit>specialChars)\s*:\s*(?:function\b|\([^()]*\)\s*=>|[\w$]+\s*=>)`) },
    message: "SplitText specialChars에 함수 사용 불가. 글자 배열은 가능",
    docsUrl: GSAP_SPLIT,
  },
  {
    id: "gsap-yoyo-ease",
    library: "gsap",
    status: "deprecated",
    since: "3.15",
    find: { scope: "gsap", key: "yoyoEase" },
    message: "yoyoEase 대신 easeReverse",
    docsUrl: "https://gsap.com/blog/3-15/#what-about-yoyoease",
  },

  {
    id: "swiper-watch-visibility",
    library: "swiper",
    status: "removed",
    since: "7.0",
    find: { scope: "swiper", key: "watchSlidesVisibility" },
    message: "watchSlidesProgress로 통합",
    fix: "watchSlidesProgress",
    docsUrl: SWIPER_CHANGELOG,
  },
  {
    id: "swiper-slides-per-column",
    library: "swiper",
    status: "removed",
    since: "7.0",
    find: { scope: "swiper", key: "slidesPerColumn" },
    message: "grid: { rows } 사용 (Grid 모듈)",
    docsUrl: SWIPER_CHANGELOG,
  },
  {
    id: "swiper-lazy",
    caughtByTypes: true,
    library: "swiper",
    status: "removed",
    since: "9.0",
    find: { scope: "swiper", key: "lazy" },
    message: "Lazy 모듈 대신 이미지에 loading=\"lazy\" 사용",
    docsUrl: "https://swiperjs.com/migration-guide-v9",
  },
  {
    id: "swiper-modules-import",
    caughtByTypes: true,
    old: "import { Navigation } from \"swiper\"",
    library: "swiper",
    status: "removed",
    since: "10.0",
    find: {
      code: new RegExp(String.raw`\bimport\s*(?<def>[\w$]+\s*,\s*)?\{(?<names>[^}]*\b(?:${SWIPER_MODULES})\b[^}]*)\}\s*from\s*(?<hit>["']swiper["'])`),
      strings: true,
    },
    message: '모듈은 "swiper/modules"에서 불러오기',
    fix: (m) => {
      const { def, names, hit } = m.groups!;
      if (def || /\bSwiper\b/.test(names)) return undefined;
      return `${hit[0]}swiper/modules${hit[0]}`;
    },
    docsUrl: "https://swiperjs.com/migration-guide-v10",
  },
  {
    id: "swiper-looped-slides",
    library: "swiper",
    status: "removed",
    since: "11.0",
    find: { scope: "swiper", key: "loopedSlides" },
    message: "loopedSlides 삭제. 루프 동작에 문제가 있으면 loopAdditionalSlides 사용",
    docsUrl: "https://swiperjs.com/migration-guide-v11",
  },
  {
    // swiper-container 태그는 별개 기능
    id: "swiper-container-class",
    old: 'class="swiper-container"',
    library: "swiper",
    status: "removed",
    since: "7.0",
    find: { code: /\bclass(?:Name)?\s*=\s*\{?\s*["'`](?<cls>[^"'`]*)["'`]/, strings: true, markup: true },
    test: (m) => /(?:^|\s)swiper-container(?:\s|$)/.test(m.groups!.cls) && !/(?:^|\s)swiper(?:\s|$)/.test(m.groups!.cls),
    fix: (m) => m[0].replace(/(["'`\s])swiper-container(?=[\s"'`])/, "$1swiper"),
    message: "바깥 클래스는 swiper-container 대신 swiper 사용",
    docsUrl: `${SWIPER_CHANGELOG}#700-2021-08-25`,
  },
  {
    id: "swiper-framework-import",
    old: "swiper/angular · swiper/svelte · swiper/solid",
    library: "swiper",
    status: "removed",
    since: "9.0",
    find: { code: /["'](?<hit>swiper\/(?:angular|svelte|solid))["']/, strings: true },
    message: "Angular, Svelte, Solid 컴포넌트 삭제. Swiper Element(swiper/element) 사용",
    docsUrl: "https://swiperjs.com/migration-guide-v9",
  },
  {
    id: "swiper-scss-import",
    old: "swiper/scss",
    library: "swiper",
    status: "removed",
    since: "12.0",
    find: { code: /["'](?<hit>swiper\/scss)(?:\/[\w-]+)?["']/, strings: true },
    message: "SCSS 스타일 대신 swiper/css 사용",
    fix: "swiper/css",
    docsUrl: SWIPER_CHANGELOG,
  },

  {
    id: "lenis-package",
    old: "@studio-freight/lenis",
    library: "lenis",
    status: "deprecated",
    since: "1.0.44",
    find: { code: /["'](?<hit>@studio-freight\/lenis)["']/, strings: true },
    message: '패키지 이름을 "lenis"로 변경',
    fix: "lenis",
    docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.0.44",
  },
  {
    id: "lenis-react-package",
    old: "@studio-freight/react-lenis",
    library: "lenis",
    status: "deprecated",
    since: "1.0.44",
    find: { code: /["'](?<hit>@studio-freight\/react-lenis)["']/, strings: true },
    message: '패키지 이름을 "lenis/react"로 변경',
    fix: "lenis/react",
    docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.0.44",
  },
  {
    id: "lenis-wheel-events-target",
    library: "lenis",
    status: "deprecated",
    since: "1.0.26",
    find: { scope: "lenis", key: "wheelEventsTarget" },
    message: "wheelEventsTarget 대신 eventsTarget",
    fix: "eventsTarget",
    docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.0.26",
  },
  {
    id: "lenis-naive-dimensions",
    library: "lenis",
    status: "deprecated",
    since: "1.3.17",
    find: { scope: "lenis", key: "__experimental__naiveDimensions" },
    message: "naiveDimensions로 이름 변경",
    fix: "naiveDimensions",
    docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.3.17",
  },

  {
    id: "jquery-bind",
    library: "jquery",
    status: "deprecated",
    since: "3.0",
    // 함수의 .bind(this) 제외
    find: { code: /\.(?<hit>bind)\(\s*(?=["'`])/ },
    test: (m, text) => !/^["'`][A-Z]/.test(text.slice(m.index! + m[0].length)) || onJquery(text, m.index!),
    message: ".bind() 대신 .on()",
    fix: "on",
    docsUrl: jq("bind"),
  },
  {
    id: "jquery-unbind",
    library: "jquery",
    status: "deprecated",
    since: "3.0",
    find: { code: /\.(?<hit>unbind)\s*\(/ },
    test: (m, text) => /^\s*["'`]/.test(text.slice(m.index! + m[0].length)) || onJquery(text, m.index!),
    message: ".unbind() 대신 .off()",
    fix: "off",
    docsUrl: jq("unbind"),
  },
  {
    id: "jquery-delegate",
    library: "jquery",
    status: "deprecated",
    since: "3.0",
    find: { code: /\.(?<hit>delegate)\s*\(/ },
    message: ".delegate() 대신 .on() (인자 순서 다름: 이벤트, 선택자, 핸들러)",
    docsUrl: jq("delegate"),
  },
  {
    id: "jquery-undelegate",
    library: "jquery",
    status: "deprecated",
    since: "3.0",
    find: { code: /\.(?<hit>undelegate)\s*\(/ },
    message: ".undelegate() 대신 .off()",
    docsUrl: jq("undelegate"),
  },
  {
    id: "jquery-live",
    caughtByTypes: true,
    library: "jquery",
    status: "removed",
    since: "1.9",
    find: { code: /\.(?<hit>live|die)\s*\(/ },
    message: ".live(), .die() 대신 .on(), .off()",
    docsUrl: jq("live"),
  },
  {
    id: "jquery-and-self",
    caughtByTypes: true,
    library: "jquery",
    status: "removed",
    since: "3.0",
    find: { code: /\.(?<hit>andSelf)\s*\(/ },
    message: ".andSelf() 대신 .addBack()",
    fix: "addBack",
    docsUrl: jq("andSelf"),
  },
  {
    id: "jquery-size",
    caughtByTypes: true,
    library: "jquery",
    status: "removed",
    since: "3.0",
    find: { code: /\.(?<hit>size\(\s*\))/ },
    test: (m, text) => likelyJquery(text, m.index!),
    message: ".size() 대신 .length",
    fix: "length",
    docsUrl: jq("size"),
  },
  {
    id: "jquery-load-shorthand",
    old: ".load(핸들러) · .unload() · .error()",
    library: "jquery",
    status: "removed",
    since: "3.0",
    find: { code: new RegExp(String.raw`\.(?<hit>(?<ev>load|unload|error)\(\s*)${HANDLER}`) },
    // toast.error 등 제외
    test: (m, text) => (m.groups!.ev === "error" ? onJquery(text, m.index!) : isHandlerCall(m, text)),
    message: '이벤트 단축 메서드 대신 .on("load", 핸들러) 사용',
    fix: (m) => `on("${m.groups!.ev}", `,
    docsUrl: jq("load-shorthand"),
  },
  {
    id: "jquery-ajax-success",
    old: "$.ajax().success() · .error() · .complete()",
    library: "jquery",
    status: "removed",
    since: "3.0",
    find: { code: /\.\s*(?<hit>success|error|complete)\s*\(/ },
    test: (m, text) => onAjax(text, m.index!),
    message: "$.ajax() 뒤의 .success(), .error(), .complete() 대신 .done(), .fail(), .always() (옵션 객체의 success는 그대로)",
    fix: (m) => ({ success: "done", error: "fail", complete: "always" })[m.groups!.hit],
    docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-special-case-deferred-methods-removed-from-jquery-ajax",
  },
  {
    id: "jquery-remove-attr-checked",
    old: '.removeAttr("checked")',
    library: "jquery",
    status: "removed",
    since: "3.0",
    // disabled, readonly는 속성만 지워도 동작
    find: { code: /\.(?<hit>removeAttr\(\s*["'](?<name>checked|selected)["']\s*\))/, strings: true },
    message: '체크, 선택이 안 풀림 (오류 없이 무시). .prop("checked", false) 사용',
    fix: (m) => `prop("${m.groups!.name}", false)`,
    docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-removeattr-no-longer-sets-properties-to-false",
  },
  {
    id: "jquery-ready-event",
    old: '$(document).on("ready", 핸들러)',
    library: "jquery",
    status: "removed",
    since: "3.0",
    find: { code: /\(\s*document\s*\)\s*\.\s*(?<hit>(?:on|bind)\(\s*["']ready["'])/, strings: true },
    message: '"ready" 이벤트 삭제 (오류 없이 실행 안 됨). $(핸들러) 사용',
    docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-on-quot-ready-quot-fn-removed",
  },
  {
    id: "jquery-hash-selector",
    old: '$("#")',
    library: "jquery",
    status: "removed",
    since: "3.0",
    find: { code: /(?:\$|\bjQuery|\.find)\(\s*(?<hit>["']#["'])\s*\)/, strings: true },
    message: '$("#")는 문법 오류로 스크립트가 멈춤. 빈 결과가 필요하면 $()',
    docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-jquery-quot-quot-and-find-quot-quot-are-invalid-syntax",
  },
  {
    id: "jquery-browser",
    caughtByTypes: true,
    old: "$.browser",
    library: "jquery",
    status: "removed",
    since: "1.9",
    find: { code: /(?:\$|\bjQuery)\s*\.\s*(?<hit>browser)\b/ },
    test: (_, text) => !/(?:\$|\bjQuery)\s*\.\s*browser\s*=[^=]/.test(text),
    message: "$.browser 대신 기능이 있는지 직접 확인 (예: \"IntersectionObserver\" in window)",
    docsUrl: "https://jquery.com/upgrade-guide/1.9/#jquery-browser-removed",
  },
  {
    id: "jquery-toggle-functions",
    old: ".toggle(함수, 함수)",
    library: "jquery",
    status: "removed",
    since: "1.9",
    find: { code: /\.(?<hit>toggle)\(\s*(?:function\b|\([^()]*\)\s*=>)/ },
    test: (m, text) => twoFunctions(text, text.indexOf("(", m.index!)),
    message: "누를 때마다 번갈아 실행하는 .toggle(함수, 함수) 대신 .on(\"click\")에서 상태로 나누기",
    docsUrl: "https://jquery.com/upgrade-guide/1.9/#toggle-function-function-removed",
  },
  {
    id: "jquery-hover-event",
    old: '.on("hover", 핸들러)',
    library: "jquery",
    status: "removed",
    since: "1.9",
    find: { code: /\.(?:on|off|bind|unbind|live|delegate)\(\s*(?:["'][^"'\n]*["']\s*,\s*)?(?<hit>["']hover["'])/, strings: true },
    message: '"hover" 이벤트 이름 대신 "mouseenter mouseleave"',
    fix: () => '"mouseenter mouseleave"',
    docsUrl: "https://jquery.com/upgrade-guide/1.9/#quot-hover-quot-pseudo-event",
  },
  {
    id: "jquery-event-shorthand",
    library: "jquery",
    status: "deprecated",
    since: "3.3",
    find: {
      code: new RegExp(
        String.raw`\.(?!(?:focus|scroll)\(\s*[A-Za-z_$][\w$.]*\s*\))(?<hit>(?<ev>click|dblclick|contextmenu|blur|focus|focusin|focusout|change|select|submit|keydown|keypress|keyup|mousedown|mouseup|mouseenter|mouseleave|mousemove|mouseout|mouseover|resize|scroll)\(\s*)${HANDLER}`
      ),
    },
    test: isHandlerCall,
    message: '.click(핸들러) 같은 단축 메서드 대신 .on("click", 핸들러)',
    fix: (m) => `on("${m.groups!.ev}", `,
    docsUrl: jq("click-shorthand"),
  },
  {
    id: "jquery-hover",
    library: "jquery",
    status: "deprecated",
    since: "3.3",
    find: { code: /\.(?<hit>hover)\s*\(/ },
    message: '.hover() 대신 .on("mouseenter", …).on("mouseleave", …)',
    docsUrl: jq("hover"),
  },
  {
    id: "jquery-is-array",
    old: "$.isArray()",
    library: "jquery",
    status: "deprecated",
    since: "3.2",
    removedIn: "4.0",
    find: { code: jqStatic("isArray") },
    message: "Array.isArray() 사용",
    fix: "Array.isArray",
    docsUrl: jq("jQuery.isArray"),
  },
  {
    id: "jquery-parse-json",
    old: "$.parseJSON()",
    library: "jquery",
    status: "deprecated",
    since: "3.0",
    removedIn: "4.0",
    find: { code: jqStatic("parseJSON") },
    message: "JSON.parse() 사용",
    fix: "JSON.parse",
    docsUrl: jq("jQuery.parseJSON"),
  },
  {
    id: "jquery-now",
    old: "$.now()",
    library: "jquery",
    status: "deprecated",
    since: "3.3",
    removedIn: "4.0",
    find: { code: jqStatic("now") },
    message: "Date.now() 사용",
    fix: "Date.now",
    docsUrl: jq("jQuery.now"),
  },
  {
    id: "jquery-trim",
    old: "$.trim()",
    library: "jquery",
    status: "deprecated",
    since: "3.5",
    removedIn: "4.0",
    find: { code: jqStatic("trim") },
    message: "문자열.trim() 사용",
    docsUrl: jq("jQuery.trim"),
  },
  {
    id: "jquery-is-function",
    old: "$.isFunction()",
    library: "jquery",
    status: "deprecated",
    since: "3.3",
    removedIn: "4.0",
    find: { code: jqStatic("isFunction") },
    message: 'typeof x === "function" 사용',
    docsUrl: jq("jQuery.isFunction"),
  },
  {
    id: "jquery-proxy",
    old: "$.proxy()",
    library: "jquery",
    status: "deprecated",
    since: "3.3",
    find: { code: jqStatic("proxy") },
    message: "함수.bind() 사용",
    docsUrl: jq("jQuery.proxy"),
  },
  {
    id: "jquery-unique",
    old: "$.unique()",
    library: "jquery",
    status: "deprecated",
    since: "3.0",
    removedIn: "4.0",
    find: { code: /(?:\$|\bjQuery)\.(?<hit>unique)\s*\(/ },
    message: "jQuery.uniqueSort() 사용",
    fix: "uniqueSort",
    docsUrl: jq("jQuery.unique"),
  },
  {
    id: "jquery-is-numeric",
    old: "$.isNumeric()",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("isNumeric") },
    message: "Number.isFinite() 또는 직접 구현",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-is-window",
    old: "$.isWindow()",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("isWindow") },
    message: "obj != null && obj === obj.window",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-type",
    old: "$.type()",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("type") },
    message: "원시 값은 typeof, 배열은 Array.isArray(), 객체는 instanceof",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-node-name",
    old: "$.nodeName()",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("nodeName") },
    message: "element.nodeName.toLowerCase() 사용",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-camel-case",
    old: "$.camelCase()",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("camelCase") },
    message: "대체 없음 (문서에 없던 내부용)",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-css-props",
    old: "$.cssProps",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("cssProps", "property") },
    message: "대체 없음 (지원 브라우저에서 접두사 불필요)",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-fx-interval",
    old: "$.fx.interval",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: jqStatic("fx.interval", "property") },
    message: "대체 없음 (더 이상 필요 없음)",
    docsUrl: JQ4_REMOVED,
  },
  {
    id: "jquery-toggle-class-boolean",
    old: ".toggleClass(true) · .toggleClass()",
    library: "jquery",
    status: "removed",
    since: "4.0",
    find: { code: /\.(?<hit>toggleClass)\s*\(\s*(?:true|false)?\s*\)/ },
    message: "boolean만, 인자 없이 쓰는 형태 삭제. 토글할 클래스 이름을 직접 지정",
    docsUrl: "https://jquery.com/upgrade-guide/4.0/#breaking-change-toggleclass-boolean-undefined-signature-removed",
  },
  {
    id: "jquery-position-selector",
    library: "jquery",
    status: "deprecated",
    since: "3.4",
    // CSS의 :first-child 제외
    find: { code: /["'][^"'\n]*?(?<hit>:(?:eq|gt|lt)\(\s*-?\d+\s*\)|:(?:first|last|even|odd)(?![\w-]))/, strings: true },
    message: ":eq(), :first 같은 jQuery 전용 선택자 대신 .eq(), .first() 메서드",
    docsUrl: jq("eq-selector"),
  },

  {
    id: "react-dom-render",
    caughtByTypes: true,
    old: "ReactDOM.render()",
    library: "react",
    status: "deprecated",
    since: "18.0",
    removedIn: "19.0",
    find: { code: /\bReactDOM\s*\.\s*(?<hit>render)\s*\(/ },
    message: "createRoot(el).render(<App />) 사용 (react-dom/client)",
    docsUrl: `${R19}#removed-reactdom-render`,
  },
  {
    id: "react-dom-render-import",
    caughtByTypes: true,
    library: "react",
    status: "deprecated",
    since: "18.0",
    removedIn: "19.0",
    find: { code: /\bimport\s*\{[^}]*\b(?<hit>render|hydrate)\b[^}]*\}\s*from\s*["']react-dom["']/, strings: true },
    message: "render, hydrate 대신 react-dom/client의 createRoot, hydrateRoot",
    docsUrl: `${R19}#removed-reactdom-render`,
  },
  {
    id: "react-dom-hydrate",
    caughtByTypes: true,
    old: "ReactDOM.hydrate()",
    library: "react",
    status: "deprecated",
    since: "18.0",
    removedIn: "19.0",
    find: { code: /\bReactDOM\s*\.\s*(?<hit>hydrate)\s*\(/ },
    message: "hydrateRoot() 사용 (react-dom/client)",
    docsUrl: `${R19}#removed-reactdom-hydrate`,
  },
  {
    id: "react-unmount",
    caughtByTypes: true,
    old: "unmountComponentAtNode()",
    library: "react",
    status: "deprecated",
    since: "18.0",
    removedIn: "19.0",
    find: { code: /\b(?<hit>unmountComponentAtNode)\s*\(/ },
    message: "root.unmount() 사용",
    docsUrl: `${R19}#removed-unmountcomponentatnode`,
  },
  {
    id: "react-find-dom-node",
    caughtByTypes: true,
    old: "findDOMNode()",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /\b(?<hit>findDOMNode)\s*\(/ },
    message: "DOM ref(useRef) 사용",
    docsUrl: `${R19}#removed-reactdom-finddomnode`,
  },
  {
    id: "react-prop-types",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /\.(?<hit>propTypes)\s*=/ },
    message: "propTypes 검사 삭제 (조용히 무시됨). TypeScript 타입 사용",
    docsUrl: `${R19}#removed-proptypes-and-defaultprops`,
  },
  {
    id: "react-default-props",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /\b(?<name>[A-Z][\w$]*)\.(?<hit>defaultProps)\s*=/ },
    // 클래스 컴포넌트의 defaultProps는 계속 지원
    test: (m, text) => !new RegExp(String.raw`\bclass\s+${m.groups!.name}\b`).test(text),
    message: "함수 컴포넌트 defaultProps 삭제. 매개변수 기본값 사용 ({ size = 16 })",
    docsUrl: `${R19}#removed-proptypes-and-defaultprops`,
  },
  {
    id: "react-legacy-context",
    old: "contextTypes · getChildContext()",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /\b(?<hit>getChildContext|childContextTypes|contextTypes)\b/ },
    message: "옛 Context 삭제. createContext() 사용",
    docsUrl: `${R19}#removed-removing-legacy-context`,
  },
  {
    id: "react-string-ref",
    caughtByTypes: true,
    old: "ref=\"문자열\"",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /\bref\s*=\s*(?<hit>["'][^"'\n]*["'])/, strings: true },
    jsxOnly: true,
    message: "문자열 ref 삭제. useRef(), ref 콜백 사용",
    docsUrl: `${R19}#removed-string-refs`,
  },
  {
    id: "react-create-factory",
    caughtByTypes: true,
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /\b(?<hit>createFactory)\s*\(/ },
    message: "createFactory 삭제. JSX 사용",
    docsUrl: `${R19}#removed-createfactory`,
  },
  {
    id: "react-test-utils",
    old: "react-dom/test-utils",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /["'](?<hit>react-dom\/test-utils)["']/, strings: true },
    message: 'act는 "react"에서 불러오기',
    docsUrl: `${R19}#removed-react-dom-test-utils`,
  },
  {
    id: "react-node-stream",
    old: "renderToNodeStream()",
    library: "react",
    status: "deprecated",
    since: "18.0",
    find: { code: /\b(?<hit>renderToNodeStream)\s*\(/ },
    message: "renderToPipeableStream() 사용 (react-dom/server)",
    docsUrl: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide",
  },
  {
    id: "react-shallow-renderer",
    old: "react-test-renderer/shallow",
    library: "react",
    status: "removed",
    since: "19.0",
    find: { code: /["'](?<hit>react-test-renderer\/shallow)["']/, strings: true },
    message: "react-shallow-renderer 패키지에서 불러오기 (React Testing Library로 옮기는 걸 권장)",
    docsUrl: `${R19}#removed-react-test-renderer-shallow`,
  },
  {
    id: "react-forward-ref",
    library: "react",
    status: "legacy",
    since: "19.0",
    upgradeOnly: true,
    find: { code: /\b(?<hit>forwardRef)\s*[(<]/ },
    message: "19부터 forwardRef 불필요. ref를 prop으로 바로 받기 (나중에 deprecated 예정)",
    docsUrl: "https://react.dev/reference/react/forwardRef",
  },

  {
    id: "sass-import",
    library: "sass",
    status: "deprecated",
    since: "1.80.0",
    // 일반 CSS @import 제외
    find: { code: /(?<hit>@import)\s+(?!url\()["'](?![^"'\n]*\.css["'])(?!https?:)/, strings: true },
    message: "@import 대신 @use, @forward (Dart Sass 3.0에서 삭제 예정)",
    docsUrl: "https://sass-lang.com/documentation/breaking-changes/import/",
  },
  ...(["get", "merge", "has-key", "keys", "values", "remove"] as const).map(
    (fn): LegacyRule => ({
      id: `sass-map-${fn}`,
      library: "sass",
      status: "deprecated",
      since: "1.80.0",
      find: { code: new RegExp(String.raw`(?<![\w.$-])(?<hit>map-${fn})\s*\(`) },
      message: `전역 map-${fn}() 대신 map.${fn}() (@use "sass:map" 필요)`,
      fix: `map.${fn}`,
      docsUrl: "https://sass-lang.com/documentation/breaking-changes/import/",
    })
  ),
  {
    id: "sass-slash-div",
    old: "$a / 2",
    library: "sass",
    status: "deprecated",
    since: "1.33.0",
    removedIn: "2.0.0",
    // 12px/1.5 같은 구분 기호 제외
    find: { code: /(?<left>\$[\w-]+(?:\s*\*\s*[\d.]+[a-z%]*|\s+[+-]\s+[\d.]+[a-z%]*)?|\))\s*(?<hit>\/)\s*(?=\$?[\w.(])/ },
    test: (m, text) => dividesInSass(m, text),
    validAfterRemoval: separatesInSass,
    message: "나누기로 쓴 / 대신 math.div() (@use \"sass:math\" 필요). 2.0부터는 오류 없이 / 글자 그대로 출력",
    docsUrl: "https://sass-lang.com/documentation/breaking-changes/slash-div/",
  },
  {
    id: "sass-if-function",
    old: "if($조건, a, b)",
    library: "sass",
    status: "deprecated",
    since: "1.95.0",
    find: { code: /(?<![\w.$@-])(?<!else\s)(?<hit>if)\((?=[^;{}:]*,[^;{}:]*,)/ },
    message: "Sass if() 함수 대신 CSS if() 문법 if(sass($조건): a; else: b) 또는 @if",
    docsUrl: "https://sass-lang.com/documentation/breaking-changes/if-function/",
  },
  {
    id: "sass-feature-exists",
    old: "feature-exists()",
    library: "sass",
    status: "deprecated",
    since: "1.78.0",
    removedIn: "2.0.0",
    find: { code: /(?<hit>(?:\bmeta\.)?\bfeature-exists)\s*\(/ },
    message: "feature-exists() 삭제. 조건 없이 새 기능 바로 사용",
    docsUrl: "https://sass-lang.com/documentation/breaking-changes/feature-exists/",
  },
  {
    id: "sass-color-functions",
    old: "darken() · lighten() · transparentize()",
    library: "sass",
    status: "deprecated",
    since: "1.79.0",
    removedIn: "2.0.0",
    find: { code: /(?<![\w.$-])(?<hit>darken|lighten|adjust-hue|desaturate|transparentize|fade-out|fade-in|opacify|saturate(?=\s*\([^(){};]*(?:\([^()]*\)[^(){};]*)*,))\s*\(/ },
    message: "color.scale(), color.adjust() 사용 (@use \"sass:color\")",
    docsUrl: "https://sass-lang.com/documentation/breaking-changes/color-functions/#single-channel-adjustment-functions",
  },
  {
    id: "sass-color-channel",
    old: "red() · hue() · lightness()",
    library: "sass",
    status: "deprecated",
    since: "1.79.0",
    removedIn: "2.0.0",
    find: { code: /(?<![\w.$-]|@include\s+|@function\s+|@mixin\s+)(?<hit>red|green|blue|hue|saturation|lightness)\s*\(/ },
    test: (m, text) => !definedInSass(m.groups!.hit, text),
    message: "color.channel($색, \"red\") 사용 (@use \"sass:color\")",
    docsUrl: "https://sass-lang.com/documentation/breaking-changes/color-functions/#old-channel-functions",
  },
  {
    id: "sass-elseif",
    old: "@elseif",
    library: "sass",
    status: "deprecated",
    since: "1.3.2",
    removedIn: "2.0.0",
    find: { code: /(?<hit>@elseif)\b/ },
    message: "@else if로 띄어 쓰기",
    fix: "@else if",
    docsUrl: "https://sass-lang.com/documentation/at-rules/control/if/#else-if",
  },

  {
    id: "tailwind-opacity",
    old: "bg-opacity-50 · text-opacity-50",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: "투명도 클래스 삭제. 색에 붙여 bg-black/50처럼",
    docsUrl: `${TAILWIND4}#removed-deprecated-utilities`,
  },
  {
    id: "tailwind-transition-transform",
    old: "transition-[opacity,transform]",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: "transform만 적으면 scale, rotate, translate가 전환되지 않음. transition-[opacity,scale]처럼 직접 적기",
    docsUrl: `${TAILWIND4}#individual-transform-properties`,
  },
  {
    id: "tailwind-transform-none",
    old: "transform-none",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: "scale, rotate, translate가 초기화되지 않음. scale-none, rotate-none, translate-none 사용",
    docsUrl: `${TAILWIND4}#individual-transform-properties`,
  },
  {
    id: "tailwind-apply-reference",
    old: "@reference 없는 @apply",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: 'CSS 모듈, Vue, Svelte의 <style>에서 @apply를 쓰려면 @reference "메인 CSS 경로" 필요 (없으면 빌드 오류)',
    docsUrl: `${TAILWIND4}#using-apply-with-vue-svelte-or-css-modules`,
  },
  {
    id: "tailwind-sass",
    old: ".scss 안의 @apply · @tailwind",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: "Tailwind 4는 Sass, Less, Stylus와 같이 쓸 수 없음. Tailwind를 쓰는 부분은 .css로",
    docsUrl: `${TAILWIND4}#using-sass-less-and-stylus`,
  },
  {
    id: "tailwind-config-options",
    old: "corePlugins · safelist · separator",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: "설정의 corePlugins, safelist, separator 지원 안 함. safelist는 CSS의 @source inline()으로",
    docsUrl: `${TAILWIND4}#using-a-javascript-config-file`,
  },
  {
    id: "tailwind-resolve-config",
    old: "tailwindcss/resolveConfig",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    find: { custom: true },
    message: "resolveConfig 삭제. CSS 변수 var(--color-blue-500), getComputedStyle() 사용",
    docsUrl: `${TAILWIND4}#theme-values-in-javascript`,
  },
  {
    id: "tailwind-assembled-class",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    upgradeOnly: true,
    find: { custom: true },
    message: "조립한 클래스 이름은 공식 도구가 못 바꿈. shadow, blur, rounded는 크기 이름이 한 칸씩 밀림 (sm → xs, 이름 없음 → sm)",
    docsUrl: `${TAILWIND4}#renamed-utilities`,
  },
  {
    id: "tailwind-hidden-display",
    library: "tailwind",
    status: "removed",
    since: "4.0",
    upgradeOnly: true,
    find: { custom: true },
    message: "hidden 속성이 flex, block 클래스보다 우선. 보여야 하는 요소면 hidden 속성 빼기",
    docsUrl: `${TAILWIND4}#hidden-attribute-takes-priority`,
  },

  {
    id: "next-sync-params",
    old: "params.id · searchParams.q (await 없이)",
    library: "next",
    status: "deprecated",
    since: "15.0",
    removedIn: "16.0",
    find: { custom: true },
    message: "params, searchParams는 Promise. await 없이 읽으면 undefined (클라이언트 컴포넌트는 use() 사용)",
    docsUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16#async-request-apis-breaking-change",
  },
  {
    id: "next-sync-request-api",
    caughtByTypes: true,
    old: "cookies().get() · headers().get() (await 없이)",
    library: "next",
    status: "deprecated",
    since: "15.0",
    removedIn: "16.0",
    find: { custom: true },
    message: "cookies(), headers(), draftMode()는 Promise. await 없이 쓰면 실행 중 오류",
    docsUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16#async-request-apis-breaking-change",
  },
  {
    id: "next-image-quality",
    old: "<Image quality={90}> (images.qualities 설정 없이)",
    library: "next",
    status: "removed",
    since: "16.0",
    find: { custom: true },
    message: "next.config의 images.qualities(기본 [75])에 없는 값은 이미지 요청이 400으로 거절됨",
    docsUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16#qualities-default-breaking-change",
  },
];
