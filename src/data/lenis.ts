import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { type?: string; def?: string; note?: string; tip?: string; kw?: string[] };
/** 추가 버전 (GitHub 릴리스 노트, 2026-12-07 확인). 근거 없는 항목 제외 */
export const SINCE: Record<string, string> = {
  infinite: "0.2.12",
  prevent: "0.2.15", // data-lenis-prevent
  "stopped-class": "0.2.25",
  "sync-touch": "1.0.9",
  "prevent-wheel-touch": "1.0.16",
  package: "1.0.44", // @studio-freight/lenis → lenis
  react: "1.0.44", // react-lenis → lenis/react
  "prevent-fn": "1.1.0",
  css: "1.1.9",
  "auto-raf": "1.1.15",
  anchors: "1.1.19",
};

const GH = "https://github.com/darkroomengineering/lenis";
/** README 앵커 (2026-12-23 확인). 기본값은 #settings */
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
  tip: o.tip,
  keywords: ["smooth scroll", "부드러운 스크롤", ...(o.kw ?? [])],
  group,
  library: { name: "lenis", versionRange: ">=1 <2" },
  docsUrl: `${GH}#${ANCHOR[id] ?? "settings"}`,
});

const op = make("옵션");
const fn = make("메서드 · 연동");
const pv = make("스크롤 막기 · 예외");
const st = make("설치 · 설정");

const options: OptionItem[] = [
  op("lerp", "lerp", "부드러운 정도 (0~1, 작을수록 부드러움)", { type: "number", def: "0.1", kw: ["smooth"] }),
  op("duration", "duration", "스크롤 시간(초)", { type: "number", note: "`lerp`를 주면 무시됨", kw: ["시간", "속도"] }),
  op("wheel", "smoothWheel", "휠 스크롤 부드럽게", { type: "boolean", def: "true", kw: ["휠", "wheel"] }),
  op("multiplier", "wheelMultiplier", "휠 스크롤 속도 배율", { type: "number", def: "1", kw: ["속도", "휠"] }),

  fn("setup", 'lenis.on("scroll", ScrollTrigger.update)', "GSAP ScrollTrigger랑 연결", { type: "method", note: "gsap.ticker에서 lenis.raf()도 불러야 위치가 안 어긋남", kw: ["연동", "scrolltrigger", "gsap"] }),
  fn("anchor", "lenis.scrollTo()", "특정 위치·요소로 이동", { type: "method", note: "offset: -80처럼 고정 헤더 높이만큼 빼기", kw: ["앵커", "anchor", "이동", "헤더"] }),
  fn("stop", "lenis.stop() · start()", "스크롤 멈추기·다시 켜기", { type: "method", note: "모달 열 때 stop, 닫을 때 start", kw: ["modal", "모달", "스크롤 막기", "body scroll"] }),

  pv("prevent", "data-lenis-prevent", "이 요소 안에서는 Lenis 끄고 기본 스크롤 쓰기", { type: "HTML 속성", note: "모달 본문 · 드롭다운 목록처럼 안쪽에 따로 스크롤이 있는 요소에", tip: "모달 안 스크롤이 안 되거나 뒤 페이지가 같이 움직일 때 이것 하나로 대부분 해결", kw: ["prevent", "모달 스크롤", "안쪽 스크롤", "중첩 스크롤", "nested scroll", "스크롤 안 됨"] }),
  pv("prevent-wheel-touch", "data-lenis-prevent-wheel · data-lenis-prevent-touch", "휠만 · 터치만 골라서 막기", { type: "HTML 속성", kw: ["휠", "터치", "prevent"] }),
  pv("prevent-fn", "prevent: (node) => boolean", "스크롤을 막을 요소를 함수로 고르기 (옵션)", { type: "function", note: 'prevent: (node) => node.classList.contains("modal")처럼 속성 대신 코드로 지정', kw: ["prevent", "예외", "옵션"] }),
  pv("stopped-class", ".lenis-stopped", "lenis.stop() 했을 때 html에 붙는 클래스", { type: "CSS 클래스", note: "lenis.css에 overflow: hidden이 들어 있어서 stop()만 해도 스크롤이 잠김. 추가로 막을 스타일이 있으면 여기에 걸기", kw: ["stop", "클래스", "스크롤 잠금"] }),

  st("package", 'npm i lenis', "패키지 이름이 lenis로 바뀜", { type: "info", note: "예전 이름 @studio-freight/lenis는 더 이상 업데이트 없음", kw: ["설치", "npm", "studio-freight", "패키지"] }),
  st("css", 'import "lenis/dist/lenis.css"', "Lenis 기본 CSS 불러오기", { type: "CSS", note: "html.lenis 관련 기본 스타일(높이, data-lenis-prevent 처리 등)이 들어 있음. 빠지면 스크롤이 이상해질 수 있음", kw: ["css", "스타일", "설치"] }),
  st("auto-raf", "autoRaf", "requestAnimationFrame을 Lenis가 알아서 돌리기", { type: "boolean", def: "false", note: "GSAP ticker로 lenis.raf()를 직접 돌릴 때는 끄기 (두 번 돌아감)", kw: ["raf", "requestAnimationFrame", "자동"] }),
  st("anchors", "anchors", '<a href="#id"> 앵커 클릭을 Lenis로 부드럽게', { type: "boolean | object", def: "false", note: "{ offset: -80 }처럼 객체로 주면 scrollTo 옵션이 그대로 들어감", kw: ["앵커", "anchor", "헤더 높이"] }),
  st("sync-touch", "syncTouch", "모바일 터치 스크롤도 부드럽게", { type: "boolean", def: "false", note: "iOS에서 어색할 수 있어서 기본은 꺼져 있음", kw: ["모바일", "터치", "ios"] }),
  st("infinite", "infinite", "끝없이 반복 스크롤", { type: "boolean", def: "false", kw: ["무한 스크롤", "반복", "루프"] }),
  st("react", "<ReactLenis root>", "React에서 쓰기 (lenis/react)", { type: "component", note: "useLenis() 훅으로 인스턴스 받기", kw: ["react", "컴포넌트", "훅"] }),
];

/** README 예제 (2026-12-08 확인). $0은 옵션 목록이 열리는 자리 */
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
  group: "뼈대 코드",
  prefix: `ln-${id}`,
  library: { name: "lenis", versionRange: ">=1 <2" },
  docsUrl: o.docsUrl ?? "https://github.com/darkroomengineering/lenis#setup",
});

const skeletons: SnippetItem[] = [
  sk("init", "Lenis 기본 뼈대", `const lenis = new Lenis({
  autoRaf: true,
  $0
});`, ["시작", "초기화", "init", "기본", "뼈대", "부드러운 스크롤"]),
  sk("gsap", "Lenis + ScrollTrigger 연동 뼈대", `const lenis = new Lenis();

lenis.on("scroll", ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});

gsap.ticker.lagSmoothing(0);`, ["gsap", "scrolltrigger", "연동", "ticker", "뼈대"], { note: "GSAP ticker가 raf를 돌려서 autoRaf 안 씀. time은 초 단위라 1000 곱하기", docsUrl: "https://github.com/darkroomengineering/lenis#gsap-scrolltrigger" }),
  sk("import", "Lenis npm import (CSS 포함)", `import Lenis from "lenis";
import "lenis/dist/lenis.css";`, ["import", "설치", "npm", "css"], { docsUrl: "https://github.com/darkroomengineering/lenis#installation" }),
];

export const lenis: Array<OptionItem | SnippetItem> = [...skeletons, ...options];
