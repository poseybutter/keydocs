import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { type?: string; def?: string; note?: string; kw?: string[] };
const V3 = "https://gsap.com/docs/v3/";
const TWEEN = `${V3}GSAP/Tween#`;
const CSS = `${V3}GSAP/CorePlugins/CSS#`;
const ST = `${V3}Plugins/ScrollTrigger/`;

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

export const SINCE: Record<string, string> = {
  ...Object.fromEntries(
    ["trigger", "start", "end", "scrub", "pin", "pin-spacing", "toggle-actions", "once", "toggle-class", "markers", "invalidate", "snap", "callbacks", "anticipate", "create", "refresh"].map((id) => [id, "3.3.0"])
  ),
  batch: "3.3.1",
  flip: "3.9.0",
  "use-gsap": "3.12.5",
  split: "3.13.0",
  "container-anim": "3.8.0",
  "fast-end": "3.8.0",
  "quick-to": "3.10.0",
  normalize: "3.10.0",
  observer: "3.10.0",
  smoother: "3.10.0",
  "match-media": "3.11.0",
  context: "3.11.0",
  free: "3.13.0",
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
  tw("delay", "delay", "시작 전 대기 시간(초)", { type: "number", def: "0", kw: ["지연", "대기"] }),
  tw("ease", "ease", "속도 곡선", { type: "string", def: '"power1.out"', note: '"none"은 일정한 속도', kw: ["이징", "easing", "곡선"] }),
  tw("stagger", "stagger", "여러 요소의 시작 간격(초)", { type: "number | object", kw: ["순차", "차례", "하나씩"] }),
  tw("repeat", "repeat", "반복 횟수", { type: "number", def: "0", note: "-1은 무한 반복", kw: ["반복", "무한"] }),
  tw("yoyo", "yoyo", "왕복 재생", { type: "boolean", def: "false", kw: ["왕복", "되돌아오기"] }),
  tw("overwrite", "overwrite", "같은 대상의 애니메이션이 겹칠 때 처리 방법", { type: 'boolean | "auto"', def: "false", kw: ["겹침", "충돌"] }),
  tw("paused", "paused", "멈춘 상태로 만들기", { type: "boolean", def: "false", kw: ["정지", "나중에 재생"] }),
  tw("transform", "x · y · xPercent · yPercent", "이동 (transform)", { type: "number", kw: ["이동", "translate", "위치"] }),
  tw("auto-alpha", "autoAlpha", "opacity와 visibility를 함께 변경", { type: "number", kw: ["투명도", "opacity", "숨기기", "페이드"] }),
  tw("callback", "onStart · onUpdate · onComplete", "시작, 진행, 완료 콜백", { type: "function", kw: ["콜백", "이벤트", "끝나면"] }),
  tw("repeat-delay", "repeatDelay · repeatRefresh", "반복 간격, 반복마다 값 다시 계산", { type: "number · boolean", kw: ["반복", "쉬는 시간", "랜덤"] }),
  tw("keyframes", "keyframes", "여러 단계 애니메이션", { type: "array | object", kw: ["키프레임", "단계", "keyframe"] }),
  tw("stagger-obj", "stagger: { each, from, grid }", "순차 재생 세부 설정", { type: "object", kw: ["순차", "가운데부터", "랜덤", "그리드"] }),
  tw("clear-props", "clearProps", "완료 후 인라인 스타일 제거", { type: "string", kw: ["인라인 스타일", "초기화", "정리"] }),
  tw("immediate", "immediateRender", "시작값을 바로 적용", { type: "boolean", kw: ["깜빡임", "시작값", "from"] }),

  fn("to", "gsap.to()", "현재 상태에서 지정한 값으로", { type: "method", kw: ["애니메이션"] }),
  fn("from", "gsap.from()", "지정한 값에서 현재 상태로", { type: "method", kw: ["등장", "fade up"] }),
  fn("from-to", "gsap.fromTo()", "시작값과 끝값 지정", { type: "method", kw: ["시작 끝"] }),
  fn("set", "gsap.set()", "애니메이션 없이 값 설정", { type: "method", kw: ["초기값", "즉시"] }),
  fn("timeline", "gsap.timeline()", "여러 애니메이션을 순서대로 재생", { type: "method", kw: ["타임라인", "순서", "인트로", "메인 비주얼"] }),
  fn("match-media", "gsap.matchMedia()", "화면 크기별 애니메이션", { type: "method", kw: ["반응형", "reduced motion", "접근성", "모바일"] }),
  fn("to-array", "gsap.utils.toArray()", "선택자를 배열로 변환", { type: "method", kw: ["배열", "panel", "forEach"] }),
  fn("register", "gsap.registerPlugin()", "플러그인 등록", { type: "method", kw: ["플러그인", "등록"] }),
  fn("context", "gsap.context() · ctx.revert()", "애니메이션을 묶어서 정리", { type: "method", note: "컴포넌트가 사라질 때 revert() 호출", kw: ["정리", "cleanup", "spa", "revert"] }),
  fn("use-gsap", "useGSAP()", "React용 훅 (@gsap/react)", { type: "hook", kw: ["react", "훅", "hook", "useEffect"] }),
  fn("quick-to", "gsap.quickTo()", "마우스 따라가기처럼 자주 바뀌는 값에 사용", { type: "method", kw: ["마우스", "커서", "따라가기", "성능", "quickSetter"] }),
  fn("utils", "gsap.utils.clamp() · mapRange() · random() · wrap()", "계산 함수", { type: "method", kw: ["유틸", "범위", "랜덤", "매핑"] }),
  fn("tl-control", "tl.play() · pause() · reverse() · progress() · timeScale()", "타임라인 재생 제어", { type: "method", kw: ["재생", "정지", "되감기", "속도", "hover"] }),
  fn("label", "tl.addLabel() · 위치 값", "타임라인 위치 지정", { type: "method", note: '"<"는 이전과 동시에, ">"는 이전이 끝난 뒤', kw: ["위치", "position", "라벨", "동시에"] }),
  fn("free", "모든 플러그인 무료", "GSAP 3.13부터 모든 플러그인 무료", { type: "info", kw: ["무료", "플러그인", "club", "라이선스"] }),
  fn("split", "SplitText.create()", "글자, 단어, 줄 단위로 나누기", { type: "plugin", kw: ["텍스트", "글자", "split", "타이포", "한 글자씩"] }),
  fn("flip", "Flip.getState() · Flip.from()", "레이아웃 변경을 부드럽게 연결", { type: "plugin", kw: ["flip", "레이아웃 전환", "필터", "정렬"] }),
  fn("observer", "Observer.create()", "휠, 터치, 포인터 방향 감지", { type: "plugin", kw: ["휠", "스와이프", "풀페이지", "방향"] }),
  fn("scroll-to", "scrollTo (ScrollToPlugin)", "원하는 위치로 스크롤", { type: "plugin", kw: ["앵커", "스크롤 이동", "헤더 높이"] }),
  fn("smoother", "ScrollSmoother", "GSAP 부드러운 스크롤 플러그인", { type: "plugin", note: "#smooth-wrapper, #smooth-content 구조 필요", kw: ["smooth scroll", "부드러운 스크롤", "lenis", "패럴랙스"] }),

  st("trigger", "trigger", "기준이 되는 요소", { type: "string | Element", kw: ["기준", "대상"] }),
  st("start", "start", "시작 위치", { type: "string | number | function", def: '"top bottom"', note: '"top 80%"는 요소 위쪽이 화면 80% 지점에 닿을 때', kw: ["시작", "위치"] }),
  st("end", "end", "끝 위치", { type: "string | number | function", def: '"bottom top"', note: '"+=1000"은 시작부터 1000px', kw: ["끝", "위치", "길이"] }),
  st("scrub", "scrub", "스크롤에 맞춰 재생", { type: "boolean | number", def: "false", kw: ["스크롤 연동", "진행"] }),
  st("pin", "pin", "스크롤하는 동안 요소 고정", { type: "boolean | string | Element", def: "false", kw: ["고정", "sticky", "가로 스크롤"] }),
  st("pin-spacing", "pinSpacing", "고정한 만큼 아래 여백 추가", { type: 'boolean | "margin"', def: "true", kw: ["여백", "겹침"] }),
  st("toggle-actions", "toggleActions", "구간을 지날 때의 동작", { type: "string", def: '"play none none none"', note: "onEnter, onLeave, onEnterBack, onLeaveBack 순서", kw: ["reverse", "되감기", "반복"] }),
  st("once", "once", "한 번만 실행", { type: "boolean", def: "false", kw: ["한 번만", "카운트업"] }),
  st("toggle-class", "toggleClass", "구간 안에 있을 때 클래스 추가", { type: "string | object", kw: ["클래스", "active"] }),
  st("markers", "markers", "시작, 끝 위치 표시", { type: "boolean | object", def: "false", note: "배포 전에 제거", kw: ["디버그", "위치 확인"] }),
  st("invalidate", "invalidateOnRefresh", "창 크기가 바뀌면 시작값 다시 계산", { type: "boolean", def: "false", kw: ["리사이즈", "반응형"] }),
  st("snap", "snap", "스크롤이 멈추면 가까운 지점으로 이동", { type: "number | array | object", kw: ["스냅", "맞추기", "섹션 단위"] }),
  st("callbacks", "onEnter · onLeave · onToggle · onUpdate", "구간 콜백", { type: "function", kw: ["콜백", "진행률", "방향", "progress"] }),
  st("container-anim", "containerAnimation", "가로 스크롤 안의 요소에 트리거 적용", { type: "Tween", kw: ["가로 스크롤", "horizontal", "안쪽 요소"] }),
  st("anticipate", "anticipatePin", "고정될 때 튀는 현상 줄이기", { type: "number", kw: ["pin", "튐", "덜컹"] }),
  st("fast-end", "fastScrollEnd · preventOverlaps", "빠르게 스크롤할 때 겹침 방지", { type: "boolean | number · boolean | string", kw: ["빠른 스크롤", "겹침", "끊김"] }),
  st("create", "ScrollTrigger.create()", "애니메이션 없이 트리거만 생성", { type: "method", kw: ["트리거만", "콜백", "헤더"] }),
  st("normalize", "ScrollTrigger.normalizeScroll()", "모바일 주소창 때문에 화면이 흔들리는 현상 방지", { type: "method", kw: ["모바일", "주소창", "ios", "덜컹"] }),
  st("refresh", "ScrollTrigger.refresh()", "위치 다시 계산", { type: "method", note: "이미지가 늦게 로드된 뒤 호출", kw: ["위치 틀어짐", "이미지", "로드"] }),
  st("batch", "ScrollTrigger.batch()", "화면에 들어온 요소를 묶어서 처리", { type: "method", kw: ["카드", "리스트", "등장", "무한스크롤"] }),

];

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
  since: id === "st" ? "3.3.0" : undefined,
  group: "기본 코드",
  prefix: `gs-${id}`,
  library: { name: "gsap", versionRange: ">=3 <4" },
  docsUrl: o.docsUrl ?? DOCS[id === "fromto" ? "from-to" : id === "tl" ? "timeline" : id],
});

const skeletons: SnippetItem[] = [
  sk("to", "gsap.to() 기본 코드", `gsap.to("\${1:.box}", {
  $0
});`, ["to", "애니메이션", "트윈", "뼈대"]),
  sk("from", "gsap.from() 기본 코드", `gsap.from("\${1:.box}", {
  $0
});`, ["from", "등장", "트윈", "뼈대"]),
  sk("fromto", "gsap.fromTo() 기본 코드", `gsap.fromTo("\${1:.box}", { $2 }, {
  $0
});`, ["fromTo", "시작 끝", "트윈", "뼈대"]),
  sk("tl", "타임라인 기본 코드", `const tl = gsap.timeline();

tl.to("\${1:.box}", {
  $0
});`, ["timeline", "타임라인", "순서", "연속", "뼈대"]),
  sk("st", "ScrollTrigger 기본 코드", `gsap.to("\${1:.box}", {
  scrollTrigger: {
    trigger: "\${2:.box}",
    $0
  },
});`, ["scrolltrigger", "스크롤", "스크롤 애니메이션", "뼈대"], { note: "gsap.registerPlugin(ScrollTrigger) 필요", docsUrl: `${ST}#simple-example` }),
  sk("import", "GSAP import와 플러그인 등록", `import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);`, ["import", "설치", "npm", "registerPlugin", "플러그인 등록"], { docsUrl: "https://github.com/greensock/GSAP#npm" }),
];

export const gsap: Array<OptionItem | SnippetItem> = [...skeletons, ...options];
