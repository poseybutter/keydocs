import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { type?: string; def?: string; note?: string; kw?: string[] };
const DOCS = "https://swiperjs.com/swiper-api";

/** 이름 규칙으로 만들 수 없는 앵커 */
const ANCHOR: Record<string, string> = {
  enabled: "param-enabled",
  observer: "param-observer",
  "play-stop": "method-swiper-autoplay-start",
  navigation: "param-navigation-nextEl",
  scrollbar: "param-scrollbar-el",
  "real-index": "prop-swiper-realIndex",
  grid: "param-grid-rows",
  hash: "param-hashNavigation",
  "init-false": "param-init",
  "slide-to": "method-swiper-slideTo",
  update: "method-swiper-update",
  destroy: "method-swiper-destroy",
  "time-left": "event-autoplayTimeLeft",
  "transition-end": "event-slideChangeTransitionEnd",
  creative: "creative-effect",
  cards: "cards-effect",
  lazy: "lazy-loading",
};
const PAGE: Record<string, string> = { element: "https://swiperjs.com/element" };

function docsUrl(id: string, name: string): string {
  if (PAGE[id]) return PAGE[id];
  const anchor = ANCHOR[id] ?? (/^[A-Za-z0-9.]+$/.test(name) ? `param-${name.replace(/\./g, "-")}` : undefined);
  return anchor ? `${DOCS}#${anchor}` : DOCS;
}

export const SINCE: Record<string, string> = {
  "container-class": "7.0.0",
  "auto-height": "3.2.5",
  parallax: "3.0.3",
  a11y: "3.0.5",
  destroy: "3.0.6",
  "real-index": "3.4.0",
  zoom: "3.4.0",
  virtual: "4.0.0",
  "watch-overflow": "4.1.0",
  "autoplay-reverse": "4.1.0",
  "slide-to": "4.1.5",
  "center-insufficient": "4.4.0",
  thumbs: "4.4.0",
  "css-mode": "5.0.0",
  "autoplay-hover": "6.6.0",
  enabled: "6.6.0",
  modules: "7.0.0",
  grid: "7.0.0",
  creative: "7.0.0",
  cards: "7.0.0",
  "per-group-auto": "7.0.0",
  rewind: "7.4.0",
  "bp-base": "6.5.0",
  nested: "6.3.3",
  "time-left": "9.0.0",
  element: "9.0.0",
  lazy: "9.0.0",
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "swiper",
  id: `swiper-${id}`,
  name,
  title,
  type: o.type,
  default: o.def,
  since: SINCE[id],
  note: o.note,
  keywords: o.kw ?? [],
  group,
  library: { name: "swiper", versionRange: ">=14 <15" },
  docsUrl: docsUrl(id, name),
});

const layout = make("레이아웃");
const move = make("동작");
const auto = make("자동재생");
const page = make("페이지네이션, 화살표");
const fx = make("효과");
const api = make("메서드, 이벤트");
const setup = make("설치");

const options: OptionItem[] = [
  layout("per-view", "slidesPerView", "한 화면에 보이는 슬라이드 수", { type: 'number | "auto"', def: "1", note: '"auto"는 CSS로 슬라이드 너비 지정', kw: ["개수", "몇 개", "너비", "가변"] }),
  layout("space", "spaceBetween", "슬라이드 사이 간격(px)", { type: "number", def: "0", kw: ["간격", "gap", "여백", "마진"] }),
  layout("per-group", "slidesPerGroup", "한 번에 넘어가는 슬라이드 수", { type: "number", def: "1", kw: ["그룹", "여러 개씩"] }),
  layout("per-group-auto", "slidesPerGroupAuto", 'slidesPerView: "auto"일 때 보이는 만큼씩 넘기기', { type: "boolean", def: "false", kw: ["auto", "그룹", "보이는 만큼"] }),
  layout("direction", "direction", "넘기는 방향", { type: '"horizontal" | "vertical"', def: '"horizontal"', kw: ["세로", "가로", "vertical", "방향"] }),
  layout("centered", "centeredSlides", "현재 슬라이드를 가운데에 표시", { type: "boolean", def: "false", kw: ["가운데", "센터", "peek"] }),
  layout("center-insufficient", "centerInsufficientSlides", "슬라이드가 slidesPerView보다 적으면 가운데 정렬", { type: "boolean", def: "false", note: "loop, grid.rows와 함께 사용 불가", kw: ["가운데", "센터", "개수 적을 때", "쏠림", "정렬", "팝업존", "배너", "등록 개수", "cms"] }),
  layout("auto-height", "autoHeight", "현재 슬라이드에 높이 맞추기", { type: "boolean", def: "false", kw: ["높이", "height"] }),
  layout("grid", "grid.rows · grid.fill", "여러 줄로 배치", { type: 'number · "row" | "column"', note: "loop와 함께 사용 불가", kw: ["여러 줄", "2줄", "그리드", "grid"] }),
  layout("breakpoints", "breakpoints", "화면 너비별로 옵션 바꾸기", { type: "object", note: "min-width 기준", kw: ["반응형", "responsive", "모바일"] }),
  layout("bp-base", "breakpointsBase", "breakpoints 기준 (창 또는 컨테이너 너비)", { type: '"window" | "container"', def: '"window"', kw: ["breakpoints", "컨테이너", "기준"] }),

  move("initial", "initialSlide", "처음 보여줄 슬라이드 (0부터)", { type: "number", def: "0", kw: ["시작", "첫 슬라이드"] }),
  move("speed", "speed", "넘어가는 속도(ms)", { type: "number", def: "300", kw: ["속도", "전환 시간", "duration"] }),
  move("loop", "loop", "무한 반복", { type: "boolean", def: "false", note: "슬라이드가 slidesPerView + slidesPerGroup개 이상 필요", kw: ["무한", "반복", "순환"] }),
  move("rewind", "rewind", "마지막에서 처음으로 돌아가기", { type: "boolean", def: "false", kw: ["되감기", "처음으로"] }),
  move("grab", "grabCursor", "마우스를 올리면 손 모양 커서", { type: "boolean", def: "false", kw: ["커서", "cursor", "손"] }),
  move("touch", "allowTouchMove", "드래그, 스와이프로 넘기기 허용", { type: "boolean", def: "true", kw: ["터치", "드래그", "스와이프", "막기"] }),
  move("free", "freeMode", "칸에 맞추지 않고 자유롭게 스크롤", { type: "boolean | object", def: "false", kw: ["자유", "프리", "관성"] }),
  move("css-mode", "cssMode", "CSS scroll-snap으로 넘기기", { type: "boolean", def: "false", note: "loop 사용 불가", kw: ["scroll snap", "가볍게", "성능", "네이티브"] }),
  move("watch-overflow", "watchOverflow", "슬라이드가 부족하면 화살표와 페이지네이션 숨기기", { type: "boolean", def: "true", kw: ["1개", "부족", "화살표 숨김", "팝업존"] }),
  move("click-slide", "slideToClickedSlide", "누른 슬라이드로 이동", { type: "boolean", def: "false", kw: ["클릭", "이동", "썸네일"] }),
  move("nested", "nested", "Swiper 안에 Swiper를 넣을 때 (같은 방향)", { type: "boolean", def: "false", kw: ["중첩", "안쪽 swiper", "nested"] }),
  move("resistance", "resistanceRatio", "끝에서 더 당길 때의 저항", { type: "number", def: "0.85", kw: ["바운스", "끝", "당기기"] }),
  move("keyboard", "keyboard", "방향키로 넘기기", { type: "boolean | object", def: "false", kw: ["키보드", "방향키"] }),
  move("mousewheel", "mousewheel", "마우스 휠로 넘기기", { type: "boolean | object", def: "false", kw: ["휠", "wheel", "스크롤"] }),
  move("thumbs", "thumbs.swiper", "썸네일 Swiper 연결", { type: "Swiper", note: "썸네일 Swiper에 watchSlidesProgress: true 필요", kw: ["썸네일", "갤러리", "상품 상세"] }),
  move("virtual", "virtual", "보이는 슬라이드만 렌더링", { type: "boolean | object", def: "false", kw: ["성능", "가상", "많을 때"] }),
  move("hash", "hashNavigation · history", "슬라이드마다 주소 변경", { type: "boolean | object", def: "false", kw: ["url", "해시", "공유", "주소"] }),
  move("observer", "observer · observeParents", "DOM이 바뀌면 다시 계산", { type: "boolean", def: "false", note: "숨겨진 탭이나 모달 안에서 사용", kw: ["탭", "display none", "깨짐", "모달", "update"] }),
  move("a11y", "a11y", "스크린리더 안내 문구", { type: "object", kw: ["접근성", "웹접근성", "aria", "스크린리더", "한글화", "kwcag"] }),

  auto("autoplay", "autoplay", "자동재생 켜기", { type: "boolean | object", def: "false", kw: ["자동 슬라이드", "롤링"] }),
  auto("autoplay-delay", "autoplay.delay", "자동재생 간격(ms)", { type: "number", def: "3000", kw: ["간격", "시간"] }),
  auto("autoplay-interaction", "autoplay.disableOnInteraction", "사용자가 조작하면 자동재생 중지", { type: "boolean", def: "false", note: "v11 전에는 기본값 true", kw: ["터치", "계속"] }),
  auto("autoplay-hover", "autoplay.pauseOnMouseEnter", "마우스를 올리면 일시 정지", { type: "boolean", def: "false", kw: ["hover", "호버", "멈춤"] }),
  auto("autoplay-reverse", "autoplay.reverseDirection", "반대 방향으로 자동재생", { type: "boolean", def: "false", kw: ["반대", "역방향"] }),
  auto("autoplay-last", "autoplay.stopOnLastSlide", "마지막 슬라이드에서 자동재생 멈추기", { type: "boolean", def: "false", note: "loop에서는 효과 없음", kw: ["마지막", "멈춤"] }),
  auto("play-stop", "swiper.autoplay.start() · stop()", "자동재생 시작, 정지", { type: "method", note: "자동재생에는 정지 버튼 필요 (WCAG 2.2.2)", kw: ["정지", "일시정지", "pause", "play", "버튼", "웹접근성", "kwcag"] }),

  page("pagination-el", "pagination.el", "페이지네이션 요소 선택자", { type: "string", kw: ["점", "불릿", "dots"] }),
  page("pagination-click", "pagination.clickable", "불릿을 눌러 이동", { type: "boolean", def: "false", kw: ["클릭", "불릿"] }),
  page("pagination-type", "pagination.type", "페이지네이션 종류", { type: '"bullets" | "fraction" | "progressbar" | "custom"', def: '"bullets"', kw: ["페이지 번호", "숫자", "진행 바", "fraction", "progressbar"] }),
  page("pagination-dynamic", "pagination.dynamicBullets", "불릿이 많으면 일부만 표시", { type: "boolean", def: "false", kw: ["불릿 많을 때"] }),
  page("navigation", "navigation.nextEl · prevEl", "다음, 이전 버튼 선택자", { type: "string | HTMLElement", kw: ["화살표", "버튼", "arrow", "다음", "이전"] }),
  page("scrollbar", "scrollbar.el · scrollbar.draggable", "스크롤바 표시, 드래그", { type: "string | boolean", kw: ["스크롤바", "드래그", "진행 바"] }),

  fx("effect", "effect", "전환 효과", { type: '"slide" | "fade" | "cube" | "coverflow" | "flip" | "creative" | "cards"', def: '"slide"', note: "fade는 fadeEffect: { crossFade: true } 필요", kw: ["페이드", "fade", "효과", "메인 비주얼"] }),
  fx("creative", 'effect: "creative" · creativeEffect', "직접 만드는 전환 효과", { type: "object", kw: ["효과", "creative", "커스텀 효과"] }),
  fx("cards", 'effect: "cards"', "카드가 겹치는 효과", { type: "string", kw: ["카드", "cards", "효과"] }),
  fx("parallax", "parallax", "슬라이드 안 요소를 다른 속도로 이동", { type: "boolean", def: "false", note: "요소에 data-swiper-parallax 속성 필요", kw: ["패럴랙스", "메인 비주얼"] }),
  fx("zoom", "zoom", "더블탭, 핀치로 확대", { type: "boolean | object", def: "false", note: "이미지를 .swiper-zoom-container로 감싸기", kw: ["확대", "핀치", "상품 이미지"] }),
  fx("lazy", 'loading="lazy"', "이미지 지연 로딩", { type: "HTML 속성", note: "v9 전에는 Lazy 모듈", kw: ["lazy", "지연 로딩", "이미지", "성능"] }),

  api("enabled", "enabled · swiper.enable() · disable()", "Swiper 켜고 끄기", { type: "boolean", def: "true", kw: ["끄기", "비활성", "pc에서만", "모바일에서만"] }),
  api("slide-to", "swiper.slideTo() · slideToLoop()", "원하는 슬라이드로 이동", { type: "method", note: "loop에서는 slideToLoop()", kw: ["이동", "몇 번째", "메서드"] }),
  api("update", "swiper.update()", "크기와 슬라이드 수 다시 계산", { type: "method", note: "슬라이드를 추가하거나 지운 뒤 호출", kw: ["다시 계산", "깨짐", "ajax 후"] }),
  api("destroy", "swiper.destroy(true, true)", "Swiper 제거", { type: "method", kw: ["삭제", "제거", "destroy"] }),
  api("real-index", "swiper.realIndex", "loop에서의 실제 슬라이드 순서", { type: "number", kw: ["순서", "인덱스", "index", "activeIndex"] }),
  api("init-false", "init: false · swiper.init()", "나중에 초기화", { type: "boolean", def: "true", kw: ["초기화", "나중에", "init"] }),
  api("event", "on", "이벤트 (slideChange, init 등)", { type: "object", kw: ["이벤트", "콜백", "slideChange"] }),
  api("time-left", "autoplayTimeLeft", "자동재생 남은 시간 이벤트", { type: "event", kw: ["진행 바", "남은 시간", "원형", "progress"] }),
  api("transition-end", "slideChangeTransitionEnd · reachEnd", "전환 완료, 마지막 도달 이벤트", { type: "event", kw: ["이벤트", "끝", "마지막"] }),

  {
    ...setup("container-class", ".swiper", "바깥 컨테이너 클래스", {
      type: "CSS 클래스",
      note: "v7 전에는 .swiper-container",
      kw: ["swiper-container", "컨테이너", "클래스", "마크업", "구조", "wrapper", "v7", "업그레이드"],
    }),
    docsUrl: "https://swiperjs.com/get-started#add-swiper-html-layout",
  },
  setup("modules", "modules", "npm에서 사용할 모듈 등록", { type: "array", kw: ["npm", "import", "모듈", "번들러"] }),
  setup("element", "<swiper-container>", "Swiper 웹 컴포넌트", { type: "HTML", note: "먼저 register() 호출", kw: ["web component", "웹 컴포넌트", "element", "swiper element"] }),
];

const sk = (id: string, title: string, code: string, keywords: string[], o: { lang?: "js" | "html"; note?: string; anchor?: string } = {}): SnippetItem => ({
  kind: "snippet",
  verified: true,
  category: "swiper",
  id: `swiper-sk-${id}`,
  title,
  lang: o.lang ?? "js",
  code,
  keywords,
  note: o.note,
  group: "기본 코드",
  prefix: `sw-${id}`,
  library: { name: "swiper", versionRange: ">=14 <15" },
  docsUrl: `https://swiperjs.com/get-started#${o.anchor ?? "initialize-swiper"}`,
});

const skeletons: SnippetItem[] = [
  sk("init", "Swiper 기본 코드", `const swiper = new Swiper(".swiper", {
  $0
});`, ["시작", "초기화", "init", "기본", "뼈대"]),
  sk("nav", "Swiper 페이지네이션, 화살표", `const swiper = new Swiper(".swiper", {
  modules: [Navigation, Pagination],
  pagination: {
    el: ".swiper-pagination",
  },
  navigation: {
    nextEl: ".swiper-button-next",
    prevEl: ".swiper-button-prev",
  },
  $0
});`, ["페이지네이션", "화살표", "내비게이션", "점", "뼈대"], { note: "npm에서는 Navigation, Pagination 모듈 필요" }),
  sk("import", "Swiper npm import", `import Swiper from "swiper";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";`, ["import", "설치", "npm", "모듈", "css"], { note: "CDN의 swiper-bundle을 쓰면 필요 없음", anchor: "install-from-npm" }),
  sk("html", "Swiper HTML 구조", `<div class="swiper">
  <div class="swiper-wrapper">
    <div class="swiper-slide">Slide 1</div>
    <div class="swiper-slide">Slide 2</div>
    <div class="swiper-slide">Slide 3</div>
  </div>
  <div class="swiper-pagination"></div>
  <div class="swiper-button-prev"></div>
  <div class="swiper-button-next"></div>
</div>`, ["html", "마크업", "구조", "wrapper", "slide"], { lang: "html", anchor: "add-swiper-html-layout" }),
];

export const swiper: Array<OptionItem | SnippetItem> = [...skeletons, ...options];
