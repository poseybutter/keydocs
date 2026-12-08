import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { type?: string; def?: string; note?: string; tip?: string; kw?: string[] };
const V3 = "https://gsap.com/docs/v3/";
const TWEEN = `${V3}GSAP/Tween#`;
const CSS = `${V3}GSAP/CorePlugins/CSS#`;
const ST = `${V3}Plugins/ScrollTrigger/`;

/**
 * 공식 문서에서 그 항목 위치로 바로 가는 주소 (gsap.com에서 확인).
 * 트윈 옵션은 Tween 페이지 #앵커, 메서드는 페이지가 따로, ScrollTrigger 옵션은 ScrollTrigger 페이지 #앵커
 */
const DOCS: Record<string, string> = {
  duration: `${TWEEN}duration`,
  delay: `${TWEEN}delay`,
  ease: `${TWEEN}ease`,
  stagger: `${TWEEN}stagger`,
  repeat: `${TWEEN}repeat`,
  yoyo: `${TWEEN}yoyo`,
  overwrite: `${TWEEN}overwrite`,
  paused: `${TWEEN}paused`,
  callback: `${TWEEN}onStart`,
  "repeat-delay": `${TWEEN}repeatDelay`,
  keyframes: `${TWEEN}keyframes`,
  immediate: `${TWEEN}immediateRender`,
  transform: `${CSS}transforms`,
  "auto-alpha": `${CSS}autoalpha`,
  "clear-props": `${CSS}clearprops`,
  "stagger-obj": `${V3}Staggers`,

  to: `${V3}GSAP/gsap.to()`,
  from: `${V3}GSAP/gsap.from()`,
  "from-to": `${V3}GSAP/gsap.fromTo()`,
  set: `${V3}GSAP/gsap.set()`,
  timeline: `${V3}GSAP/gsap.timeline()`,
  "match-media": `${V3}GSAP/gsap.matchMedia()`,
  register: `${V3}GSAP/gsap.registerPlugin()`,
  context: `${V3}GSAP/gsap.context()`,
  "quick-to": `${V3}GSAP/gsap.quickTo()`,
  "to-array": `${V3}GSAP/UtilityMethods/toArray()`,
  utils: `${V3}GSAP/UtilityMethods/`,
  "tl-control": `${V3}GSAP/Timeline`,
  label: `${V3}GSAP/Timeline`,
  "use-gsap": "https://gsap.com/resources/React#usegsap-hook-",
  free: "https://gsap.com/pricing/",
  split: `${V3}Plugins/SplitText/`,
  flip: `${V3}Plugins/Flip/`,
  observer: `${V3}Plugins/Observer/`,
  "scroll-to": `${V3}Plugins/ScrollToPlugin`,
  smoother: `${V3}Plugins/ScrollSmoother/`,

  trigger: `${ST}#trigger`,
  start: `${ST}#start`,
  end: `${ST}#end`,
  scrub: `${ST}#scrub`,
  pin: `${ST}#pin`,
  "pin-spacing": `${ST}#pinSpacing`,
  "toggle-actions": `${ST}#toggleActions`,
  once: `${ST}#once`,
  "toggle-class": `${ST}#toggleClass`,
  markers: `${ST}#markers`,
  invalidate: `${ST}#invalidateOnRefresh`,
  snap: `${ST}#snap`,
  callbacks: `${ST}#onEnter`,
  "container-anim": `${ST}#containerAnimation`,
  anticipate: `${ST}#anticipatePin`,
  "fast-end": `${ST}#fastScrollEnd`,
  create: `${ST}static.create()`,
  normalize: `${ST}static.normalizeScroll()`,
  refresh: `${ST}static.refresh()`,
  batch: `${ST}static.batch()`,
};

/**
 * 처음 들어온 버전 (2026-12-07 확인). GSAP은 CHANGELOG가 없어서
 * 공식 문서의 "added in v3.x" 표기 + gsap.com/blog/3-x 버전별 발표 글에 새 기능으로 적힌 것만.
 * 문서와 발표 글이 다르면 비움 (Flip: 발표 글은 3.6 "Introducing", 문서 머리는 3.9)
 * ScrollTrigger 기본 옵션은 플러그인이 3.3.0에 나왔다는 것만 확인돼서 비움. useGSAP()은 @gsap/react 별도 패키지라 없음
 */
export const SINCE: Record<string, string> = {
  "container-anim": "3.8.0",
  "fast-end": "3.8.0", // fastScrollEnd · preventOverlaps
  "quick-to": "3.10.0", // 문서 "requires GSAP 3.10.0 or later"
  normalize: "3.10.0",
  observer: "3.10.0",
  smoother: "3.10.0",
  "match-media": "3.11.0",
  context: "3.11.0",
  free: "3.13.0", // "GSAP is now 100% FREE" (3.13 발표 글)
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "gsap",
  id: `gsap-${id}`,
  name,
  title,
  type: o.type,
  default: o.def,
  since: SINCE[id],
  note: o.note,
  tip: o.tip,
  keywords: o.kw ?? [],
  group,
  library: { name: "gsap", versionRange: ">=3 <4" },
  docsUrl: DOCS[id] ?? (group === "ScrollTrigger" ? ST : V3),
});

const tw = make("트윈 옵션");
const fn = make("메서드");
const st = make("ScrollTrigger");

const options: OptionItem[] = [
  tw("duration", "duration", "재생 시간(초)", { type: "number", def: "0.5", kw: ["시간", "속도"] }),
  tw("delay", "delay", "시작 전 기다리는 시간(초)", { type: "number", def: "0", kw: ["지연", "대기"] }),
  tw("ease", "ease", "속도 곡선", { type: "string", def: '"power1.out"', note: '"none"이면 일정한 속도라 scrub이랑 잘 맞음', kw: ["이징", "easing", "곡선"] }),
  tw("stagger", "stagger", "여러 요소를 차례로 시작하는 간격(초)", { type: "number | object", kw: ["순차", "차례", "하나씩"] }),
  tw("repeat", "repeat", "반복 횟수", { type: "number", def: "0", note: "-1이면 무한 반복", kw: ["반복", "무한"] }),
  tw("yoyo", "yoyo", "반복할 때 왔다 갔다", { type: "boolean", def: "false", kw: ["왕복", "되돌아오기"] }),
  tw("overwrite", "overwrite", "같은 대상의 기존 트윈과 겹칠 때 처리", { type: 'boolean | "auto"', def: "false", note: '"auto"면 겹치는 속성만 끊어 줌', kw: ["겹침", "충돌"] }),
  tw("paused", "paused", "멈춘 상태로 만들어 두기", { type: "boolean", def: "false", kw: ["정지", "나중에 재생"] }),
  tw("transform", "x · y · xPercent · yPercent", "이동 (transform)", { type: "number", note: "transform이라 레이아웃을 다시 계산하지 않아서 가벼움", kw: ["이동", "translate", "위치"] }),
  tw("auto-alpha", "autoAlpha", "opacity + visibility 같이", { type: "number", note: "0이 되면 visibility: hidden까지 줘서 클릭·포커스 안 됨", kw: ["투명도", "opacity", "숨기기", "페이드"] }),
  tw("callback", "onStart · onUpdate · onComplete", "시작·진행·끝날 때 콜백", { type: "function", kw: ["콜백", "이벤트", "끝나면"] }),
  tw("repeat-delay", "repeatDelay · repeatRefresh", "반복 사이 쉬는 시간 · 반복마다 값 다시 계산", { type: "number · boolean", kw: ["반복", "쉬는 시간", "랜덤"] }),
  tw("keyframes", "keyframes", "한 트윈 안에서 여러 단계 애니메이션", { type: "array | object", note: 'keyframes: { "0%": {...}, "50%": {...}, "100%": {...} }처럼 CSS 키프레임처럼도 사용 가능', kw: ["키프레임", "단계", "keyframe"] }),
  tw("stagger-obj", "stagger: { each, from, grid }", "순차 등장 세부 설정", { type: "object", note: 'from: "center" · "end" · "random"으로 시작 위치 지정', kw: ["순차", "가운데부터", "랜덤", "그리드"] }),
  tw("clear-props", "clearProps", "끝나면 인라인 스타일 지우기", { type: "string", note: 'clearProps: "all" 또는 "transform"처럼 사용', kw: ["인라인 스타일", "초기화", "정리"] }),
  tw("immediate", "immediateRender", "만들자마자 시작값 적용", { type: "boolean", note: "from()·fromTo()는 기본으로 켜져 있어서, 같은 요소에 from을 여러 번 쓰면 깜빡일 수 있음", kw: ["깜빡임", "시작값", "from"] }),

  fn("to", "gsap.to()", "지금 상태 → 지정한 값으로", { type: "method", kw: ["애니메이션"] }),
  fn("from", "gsap.from()", "지정한 값 → 지금 상태로", { type: "method", note: "등장 애니메이션에 많이 씀", kw: ["등장", "fade up"] }),
  fn("from-to", "gsap.fromTo()", "시작값과 끝값 둘 다 지정", { type: "method", kw: ["시작 끝"] }),
  fn("set", "gsap.set()", "애니메이션 없이 바로 값 넣기", { type: "method", kw: ["초기값", "즉시"] }),
  fn("timeline", "gsap.timeline()", "여러 트윈을 순서대로 묶기", { type: "method", note: 'defaults로 공통 옵션을 주고, 위치 값 "<"(동시) "-=0.3"(겹치게)으로 타이밍 조절', kw: ["타임라인", "순서", "인트로", "메인 비주얼"] }),
  fn("match-media", "gsap.matchMedia()", "미디어쿼리별로 애니메이션 나누기", { type: "method", note: "조건이 바뀌면 안의 애니메이션을 알아서 되돌림. prefers-reduced-motion 대응에도 씀", kw: ["반응형", "reduced motion", "접근성", "모바일"] }),
  fn("to-array", "gsap.utils.toArray()", "선택자를 배열로", { type: "method", kw: ["배열", "panel", "forEach"] }),
  fn("register", "gsap.registerPlugin()", "플러그인 등록 (ScrollTrigger 등)", { type: "method", note: "플러그인 쓰기 전에 한 번 호출", kw: ["플러그인", "등록"] }),
  fn("context", "gsap.context() · ctx.revert()", "애니메이션 묶어서 한 번에 정리", { type: "method", note: "컴포넌트가 사라질 때 ctx.revert()로 트윈·ScrollTrigger를 전부 되돌림. SPA에서 필수", kw: ["정리", "cleanup", "spa", "revert"] }),
  fn("use-gsap", "useGSAP()", "React용 훅 (@gsap/react)", { type: "hook", note: "useEffect 대신 사용. 언마운트 때 알아서 정리해 줌", kw: ["react", "훅", "hook", "useEffect"] }),
  fn("quick-to", "gsap.quickTo()", "자주 바뀌는 값을 빠르게 따라가기", { type: "method", tip: "마우스 따라다니는 커서처럼 mousemove마다 gsap.to를 만들면 느림. quickTo 함수를 한 번 만들어 두고 값만 넘기기", kw: ["마우스", "커서", "따라가기", "성능", "quickSetter"] }),
  fn("utils", "gsap.utils.clamp() · mapRange() · random() · wrap()", "자주 쓰는 계산 함수 모음", { type: "method", kw: ["유틸", "범위", "랜덤", "매핑"] }),
  fn("tl-control", "tl.play() · pause() · reverse() · progress() · timeScale()", "타임라인 재생 제어", { type: "method", tip: "호버 애니메이션은 타임라인을 paused: true로 만들어 두고 mouseenter에 play, mouseleave에 reverse를 걸면 깔끔함", kw: ["재생", "정지", "되감기", "속도", "hover"] }),
  fn("label", "tl.addLabel() · 위치 값", '타임라인 위치 지정 ("<", ">", "-=0.3", 라벨)', { type: "method", note: '"<"는 바로 앞과 동시에, ">"는 앞이 끝난 뒤, "+=0.5"는 0.5초 뒤', kw: ["위치", "position", "라벨", "동시에"] }),
  fn("free", "모든 플러그인 무료", "GSAP 3.13부터 SplitText·MorphSVG·ScrollSmoother 등 전부 무료", { type: "info", note: "npm i gsap 하나로 gsap/SplitText처럼 바로 불러옴", kw: ["무료", "플러그인", "club", "라이선스"] }),
  fn("split", "SplitText.create()", "글자·단어·줄 단위로 쪼개서 애니메이션", { type: "plugin", note: 'type: "words,chars", mask: "lines"(줄마다 가림막)처럼 사용. autoSplit: true면 폰트 로드·리사이즈 때 다시 쪼갬', tip: "쪼갠 텍스트도 스크린리더가 한 문장으로 읽게 aria 처리를 해 줌 (aria 옵션)", kw: ["텍스트", "글자", "split", "타이포", "한 글자씩"] }),
  fn("flip", "Flip.getState() · Flip.from()", "레이아웃이 바뀔 때 부드럽게 이어주기", { type: "plugin", note: "바꾸기 전 상태를 저장하고, DOM·클래스를 바꾼 뒤 from으로 애니메이션. 필터·정렬·그리드 전환에 유용", kw: ["flip", "레이아웃 전환", "필터", "정렬"] }),
  fn("observer", "Observer.create()", "휠·터치·포인터 방향 감지", { type: "plugin", note: "스크롤 없이 한 번에 한 섹션씩 넘기는 풀페이지에 사용", kw: ["휠", "스와이프", "풀페이지", "방향"] }),
  fn("scroll-to", "scrollTo (ScrollToPlugin)", "원하는 위치로 부드럽게 스크롤", { type: "plugin", note: 'gsap.to(window, { scrollTo: { y: "#section", offsetY: 80 } })', kw: ["앵커", "스크롤 이동", "헤더 높이"] }),
  fn("smoother", "ScrollSmoother", "GSAP 자체 스무스 스크롤 (Lenis 대안)", { type: "plugin", note: "#smooth-wrapper > #smooth-content 구조 필요. data-speed로 패럴랙스도 가능", kw: ["smooth scroll", "부드러운 스크롤", "lenis", "패럴랙스"] }),

  st("trigger", "trigger", "기준이 되는 요소", { type: "string | Element", kw: ["기준", "대상"] }),
  st("start", "start", "시작 지점 (요소 기준 + 화면 기준)", { type: "string | number | function", def: '"top bottom"', note: '"top 80%"는 요소 위쪽이 화면 80% 지점에 닿을 때', kw: ["시작", "위치"] }),
  st("end", "end", "끝 지점", { type: "string | number | function", def: '"bottom top"', note: '"+=1000"이면 시작부터 1000px. 함수로 두면 리사이즈 때 다시 계산됨', kw: ["끝", "위치", "길이"] }),
  st("scrub", "scrub", "스크롤에 맞춰 진행", { type: "boolean | number", def: "false", note: "숫자면 그 시간(초)만큼 늦게 따라와서 부드러움", kw: ["스크롤 연동", "진행"] }),
  st("pin", "pin", "진행하는 동안 요소 고정", { type: "boolean | string | Element", def: "false", kw: ["고정", "sticky", "가로 스크롤"] }),
  st("pin-spacing", "pinSpacing", "고정하는 동안 아래에 여백 넣기", { type: 'boolean | "margin"', def: "true", kw: ["여백", "겹침"] }),
  st("toggle-actions", "toggleActions", "지점을 지날 때 동작", { type: "string", def: '"play none none none"', note: '순서는 onEnter onLeave onEnterBack onLeaveBack. 위로 가면 되감으려면 "play none none reverse"', kw: ["reverse", "되감기", "반복"] }),
  st("once", "once", "한 번 실행하고 끝", { type: "boolean", def: "false", kw: ["한 번만", "카운트업"] }),
  st("toggle-class", "toggleClass", "구간 안에 있을 때 클래스 붙이기", { type: "string | object", kw: ["클래스", "active"] }),
  st("markers", "markers", "시작·끝 위치 표시 (디버그)", { type: "boolean | object", def: "false", note: "배포 전에 꼭 지우기", kw: ["디버그", "위치 확인"] }),
  st("invalidate", "invalidateOnRefresh", "리사이즈 때 시작값 다시 계산", { type: "boolean", def: "false", kw: ["리사이즈", "반응형"] }),
  st("snap", "snap", "스크롤 멈추면 가까운 지점으로 맞추기", { type: "number | array | object", note: "snap: 1 / (섹션 수 - 1)이면 섹션 단위로 딱딱 맞음", kw: ["스냅", "맞추기", "섹션 단위"] }),
  st("callbacks", "onEnter · onLeave · onToggle · onUpdate", "구간 콜백", { type: "function", note: "onUpdate(self)의 self.progress(0~1), self.direction(1 · -1)을 자주 씀", kw: ["콜백", "진행률", "방향", "progress"] }),
  st("container-anim", "containerAnimation", "가로 스크롤 안에서 개별 요소 트리거", { type: "Tween", note: "가로로 움직이는 트윈을 넘기면, 그 안의 요소가 화면에 들어올 때 따로 애니메이션됨", kw: ["가로 스크롤", "horizontal", "안쪽 요소"] }),
  st("anticipate", "anticipatePin", "고정될 때 살짝 튀는 것 줄이기", { type: "number", note: "보통 1 정도", kw: ["pin", "튐", "덜컹"] }),
  st("fast-end", "fastScrollEnd · preventOverlaps", "빠르게 스크롤할 때 애니메이션 겹침 막기", { type: "boolean | number · boolean | string", kw: ["빠른 스크롤", "겹침", "끊김"] }),
  st("create", "ScrollTrigger.create()", "애니메이션 없이 트리거만 만들기", { type: "method", note: "클래스 토글·헤더 상태 바꾸기처럼 콜백만 필요할 때 사용", kw: ["트리거만", "콜백", "헤더"] }),
  st("normalize", "ScrollTrigger.normalizeScroll()", "모바일 주소창 때문에 덜컹이는 것 막기", { type: "method", note: "ScrollTrigger.config({ ignoreMobileResize: true })도 같이 많이 씀", kw: ["모바일", "주소창", "ios", "덜컹"] }),
  st("refresh", "ScrollTrigger.refresh()", "위치 다시 계산", { type: "method", note: "이미지가 늦게 로드돼서 위치가 틀어질 때 load 이벤트에서 호출", kw: ["위치 틀어짐", "이미지", "로드"] }),
  st("batch", "ScrollTrigger.batch()", "여러 요소를 들어오는 대로 묶어서 처리", { type: "method", note: "같이 들어온 것끼리 묶어서 순차 재생할 때 유용", kw: ["카드", "리스트", "등장", "무한스크롤"] }),

];

/**
 * 뼈대 코드. 에디터에서 접두어(gs-)로 넣으면 $0 자리(옵션 객체 안)에서 옵션 목록이 바로 떠요.
 * 코드는 gsap.com 문서 · GSAP README 예제 그대로 (2026-12-08 확인), 웹 화면 · 복사는 자리 표시자를 뺀 코드(lib/snippet.ts)
 */
const sk = (id: string, title: string, code: string, keywords: string[], o: { lang?: "js" | "html"; note?: string; docsUrl?: string } = {}): SnippetItem => ({
  kind: "snippet",
  verified: true,
  category: "gsap",
  id: `gsap-sk-${id}`,
  title,
  lang: o.lang ?? "js",
  code,
  keywords,
  note: o.note,
  group: "뼈대 코드",
  prefix: `gs-${id}`,
  library: { name: "gsap", versionRange: ">=3 <4" },
  docsUrl: o.docsUrl ?? DOCS[id === "fromto" ? "from-to" : id === "tl" ? "timeline" : id],
});

const skeletons: SnippetItem[] = [
  sk("to", "gsap.to() 뼈대 (지금 상태 → 값)", `gsap.to("\${1:.box}", {
  $0
});`, ["to", "애니메이션", "트윈", "뼈대"]),
  sk("from", "gsap.from() 뼈대 (값 → 지금 상태)", `gsap.from("\${1:.box}", {
  $0
});`, ["from", "등장", "트윈", "뼈대"]),
  sk("fromto", "gsap.fromTo() 뼈대 (시작 값 → 끝 값)", `gsap.fromTo("\${1:.box}", { $2 }, {
  $0
});`, ["fromTo", "시작 끝", "트윈", "뼈대"]),
  sk("tl", "타임라인 뼈대", `const tl = gsap.timeline();

tl.to("\${1:.box}", {
  $0
});`, ["timeline", "타임라인", "순서", "연속", "뼈대"]),
  sk("st", "ScrollTrigger 트윈 뼈대", `gsap.to("\${1:.box}", {
  scrollTrigger: {
    trigger: "\${2:.box}",
    $0
  },
});`, ["scrolltrigger", "스크롤", "스크롤 애니메이션", "뼈대"], { note: "gsap.registerPlugin(ScrollTrigger) 먼저 (gs-import)", docsUrl: `${ST}#simple-example` }),
  sk("import", "GSAP · ScrollTrigger import + 등록", `import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);`, ["import", "설치", "npm", "registerPlugin", "플러그인 등록"], { docsUrl: "https://github.com/greensock/GSAP#readme" }),
];

export const gsap: Array<OptionItem | SnippetItem> = [...skeletons, ...options];
