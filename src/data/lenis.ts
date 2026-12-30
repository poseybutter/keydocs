import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { type?: string; def?: string; note?: string; kw?: string[] };
export const SINCE: Record<string, string> = {
  infinite: "0.2.12",
  prevent: "0.2.15",
  "stopped-class": "0.2.25",
  lerp: "1.0.0",
  wheel: "1.0.0",
  multiplier: "1.0.0",
  "sync-touch": "1.0.9",
  "prevent-wheel-touch": "1.0.16",
  package: "1.0.44",
  react: "1.0.44",
  "prevent-fn": "1.1.0",
  css: "1.1.9",
  "auto-raf": "1.1.15",
  anchors: "1.1.19",
};

const GH = "https://github.com/darkroomengineering/lenis";
const ANCHOR: Record<string, string> = {
  setup: "gsap-scrolltrigger",
  anchor: "methods",
  stop: "methods",
  prevent: "using-html-attributes",
  "prevent-wheel-touch": "using-html-attributes",
  "stopped-class": "recommended-css",
  package: "installation",
  css: "recommended-css",
  react: "packages",
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "lenis",
  id: `lenis-${id}`,
  name,
  title,
  type: o.type,
  default: o.def,
  since: SINCE[id],
  note: o.note,
  keywords: ["smooth scroll", "부드러운 스크롤", ...(o.kw ?? [])],
  group,
  library: { name: "lenis", versionRange: ">=1 <2" },
  docsUrl: `${GH}#${ANCHOR[id] ?? "settings"}`,
});

const op = make("옵션");
const fn = make("메서드, 연동");
const pv = make("스크롤 제외");
const st = make("설치, 설정");

const options: OptionItem[] = [
  op("lerp", "lerp", "부드러운 정도 (0~1, 작을수록 부드러움)", { type: "number", def: "0.1", kw: ["smooth"] }),
  op("duration", "duration", "스크롤 시간(초)", { type: "number", note: "lerp를 지정하면 무시됨", kw: ["시간", "속도"] }),
  op("wheel", "smoothWheel", "휠 스크롤을 부드럽게", { type: "boolean", def: "true", kw: ["휠", "wheel"] }),
  op("multiplier", "wheelMultiplier", "휠 스크롤 속도", { type: "number", def: "1", kw: ["속도", "휠"] }),

  fn("setup", 'lenis.on("scroll", ScrollTrigger.update)', "ScrollTrigger와 연결", { type: "method", kw: ["연동", "scrolltrigger", "gsap"] }),
  fn("anchor", "lenis.scrollTo()", "원하는 위치로 이동", { type: "method", note: "고정 헤더가 있으면 offset: -80처럼 높이 지정", kw: ["앵커", "anchor", "이동", "헤더"] }),
  fn("stop", "lenis.stop() · start()", "스크롤 정지, 다시 시작", { type: "method", kw: ["modal", "모달", "스크롤 막기", "body scroll"] }),

  pv("prevent", "data-lenis-prevent", "이 요소에서는 기본 스크롤 사용", { type: "HTML 속성", note: "모달처럼 안에 스크롤이 있는 요소에 사용", kw: ["prevent", "모달 스크롤", "안쪽 스크롤", "중첩 스크롤", "nested scroll", "스크롤 안 됨"] }),
  pv("prevent-wheel-touch", "data-lenis-prevent-wheel · data-lenis-prevent-touch", "휠 또는 터치만 제외", { type: "HTML 속성", kw: ["휠", "터치", "prevent"] }),
  pv("prevent-fn", "prevent: (node) => boolean", "제외할 요소를 함수로 지정", { type: "function", kw: ["prevent", "예외", "옵션"] }),
  pv("stopped-class", ".lenis-stopped", "lenis.stop() 상태일 때 html에 붙는 클래스", { type: "CSS 클래스", kw: ["stop", "클래스", "스크롤 잠금"] }),

  st("package", 'npm i lenis', "설치", { type: "info", note: "이전 이름은 @studio-freight/lenis", kw: ["설치", "npm", "studio-freight", "패키지"] }),
  st("css", 'import "lenis/dist/lenis.css"', "기본 CSS", { type: "CSS", kw: ["css", "스타일", "설치"] }),
  st("auto-raf", "autoRaf", "requestAnimationFrame 자동 실행", { type: "boolean", def: "false", note: "gsap.ticker로 실행할 때는 끄기", kw: ["raf", "requestAnimationFrame", "자동"] }),
  st("anchors", "anchors", "앵커 링크를 부드럽게 이동", { type: "boolean | object", def: "false", kw: ["앵커", "anchor", "헤더 높이"] }),
  st("sync-touch", "syncTouch", "터치 스크롤도 부드럽게", { type: "boolean", def: "false", kw: ["모바일", "터치", "ios"] }),
  st("infinite", "infinite", "무한 스크롤", { type: "boolean", def: "false", kw: ["무한 스크롤", "반복", "루프"] }),
  st("react", "<ReactLenis root>", "React에서 사용", { type: "component", kw: ["react", "컴포넌트", "훅"] }),
];

const sk = (id: string, title: string, code: string, keywords: string[], o: { lang?: "js" | "html"; note?: string; docsUrl?: string } = {}): SnippetItem => ({
  kind: "snippet",
  verified: true,
  category: "lenis",
  id: `lenis-sk-${id}`,
  title,
  lang: o.lang ?? "js",
  code,
  keywords,
  note: o.note,
  group: "기본 코드",
  prefix: `ln-${id}`,
  library: { name: "lenis", versionRange: ">=1 <2" },
  docsUrl: o.docsUrl ?? "https://github.com/darkroomengineering/lenis#setup",
});

const skeletons: SnippetItem[] = [
  sk("init", "Lenis 기본 코드", `const lenis = new Lenis({
  autoRaf: true,
  $0
});`, ["시작", "초기화", "init", "기본", "뼈대", "부드러운 스크롤"]),
  sk("gsap", "Lenis와 ScrollTrigger", `const lenis = new Lenis();

lenis.on("scroll", ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});

gsap.ticker.lagSmoothing(0);`, ["gsap", "scrolltrigger", "연동", "ticker", "뼈대"], { docsUrl: "https://github.com/darkroomengineering/lenis#gsap-scrolltrigger" }),
  sk("import", "Lenis npm import", `import Lenis from "lenis";
import "lenis/dist/lenis.css";`, ["import", "설치", "npm", "css"], { docsUrl: "https://github.com/darkroomengineering/lenis#installation" }),
];

export const lenis: Array<OptionItem | SnippetItem> = [...skeletons, ...options];
