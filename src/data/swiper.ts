import type { OptionItem, SnippetItem } from "../types/item";

type Opt = { type?: string; def?: string; note?: string; tip?: string; kw?: string[] };
const DOCS = "https://swiperjs.com/swiper-api";

/**
 * 공식 문서에서 그 옵션 위치로 바로 가는 #앵커. 옵션은 규칙대로 만들어요:
 *   slidesPerView → #param-slidesPerView, autoplay.delay → #param-autoplay-delay
 * 메서드·속성·이벤트, 이름을 여러 개 묶은 건 규칙이 달라서 여기 따로 적어요 (swiperjs.com/swiper-api에서 확인)
 */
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
  // 효과 · 지연 로딩은 옵션 하나보다 섹션 전체를 보는 게 나아서 섹션 앵커로
  creative: "creative-effect",
  cards: "cards-effect",
  lazy: "lazy-loading",
};
// Swiper Element(웹 컴포넌트)는 문서 페이지가 따로 있어요
const PAGE: Record<string, string> = { element: "https://swiperjs.com/element" };

function docsUrl(id: string, name: string): string {
  if (PAGE[id]) return PAGE[id];
  const anchor = ANCHOR[id] ?? (/^[A-Za-z0-9.]+$/.test(name) ? `param-${name.replace(/\./g, "-")}` : undefined);
  return anchor ? `${DOCS}#${anchor}` : DOCS;
}

/**
 * 처음 들어온 버전. Swiper CHANGELOG.md(v3.0.0부터 있음)에서 "New ~" · "add ~"로 적힌 것만 (2026-12-07 확인).
 * v3 이전부터 있던 기본 옵션(slidesPerView, loop …)과 추가 시점이 안 적힌 것(breakpointsBase, autoplayTimeLeft, hashNavigation …)은 비움.
 * 여러 개 묶은 건 전부 쓸 수 있는 버전
 */
export const SINCE: Record<string, string> = {
  "container-class": "7.0.0", // CHANGELOG 7.0.0 "swiper-container class to swiper"
  "auto-height": "3.2.5",
  parallax: "3.0.3",
  a11y: "3.0.5",
  destroy: "3.0.6", // 두 번째 인자 cleanStyles
  "real-index": "3.4.0",
  zoom: "3.4.0",
  virtual: "4.0.0",
  "watch-overflow": "4.1.0", // 7.0.0부터 기본값 true
  "autoplay-reverse": "4.1.0",
  "slide-to": "4.1.5", // slideToLoop()
  "center-insufficient": "4.4.0",
  thumbs: "4.4.0",
  "css-mode": "5.0.0",
  "autoplay-hover": "6.6.0",
  enabled: "6.6.0", // enabled · enable() · disable()
  modules: "7.0.0",
  grid: "7.0.0", // slidesPerColumn → Grid 모듈
  creative: "7.0.0",
  cards: "7.0.0",
  "per-group-auto": "7.0.0",
  rewind: "7.4.0",
  element: "9.0.0",
  lazy: "9.0.0", // Lazy 모듈 대신 네이티브 loading="lazy"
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
  tip: o.tip,
  keywords: o.kw ?? [],
  group,
  library: { name: "swiper", versionRange: ">=14 <15" },
  docsUrl: docsUrl(id, name),
});

const base = make("기본");
const auto = make("자동재생 · autoplay");
const page = make("페이지네이션 · 내비게이션");
const etc = make("기능 · 이벤트");

const options: OptionItem[] = [
  {
    ...base("container-class", ".swiper", "바깥 컨테이너 클래스 (v7 전에는 .swiper-container)", {
      type: "CSS 클래스",
      note: "v7.0.0부터 swiper-container → swiper. swiper-wrapper · swiper-slide는 그대로. 옛 클래스만 쓰면 swiper.css가 안 먹어서 레이아웃이 깨짐. <swiper-container> 태그(Swiper Element)는 이름만 같은 다른 것",
      kw: ["swiper-container", "컨테이너", "클래스", "마크업", "구조", "wrapper", "v7", "업그레이드"],
    }),
    docsUrl: "https://swiperjs.com/get-started#add-swiper-html-layout",
  },
  base("per-view", "slidesPerView", "한 화면에 보이는 슬라이드 수", { type: 'number | "auto"', def: "1", note: '"auto"면 .swiper-slide 너비를 CSS로 지정', kw: ["개수", "몇 개", "너비", "가변"] }),
  base("space", "spaceBetween", "슬라이드 사이 간격(px)", { type: "number", def: "0", kw: ["간격", "gap", "여백", "마진"] }),
  base("per-group", "slidesPerGroup", "한 번에 넘어가는 슬라이드 수", { type: "number", def: "1", kw: ["그룹", "여러 개씩"] }),
  base("initial", "initialSlide", "처음 보여줄 슬라이드 (0부터)", { type: "number", def: "0", kw: ["시작", "첫 슬라이드"] }),
  base("speed", "speed", "넘어가는 속도(ms)", { type: "number", def: "300", kw: ["속도", "전환 시간", "duration"] }),
  base("direction", "direction", "넘기는 방향", { type: '"horizontal" | "vertical"', def: '"horizontal"', kw: ["세로", "가로", "vertical", "방향"] }),
  base("loop", "loop", "무한 루프", { type: "boolean", def: "false", note: "슬라이드 수가 slidesPerView보다 넉넉해야 자연스러움. v9부터 루프 방식이 바뀜", kw: ["무한", "반복", "순환"] }),
  base("rewind", "rewind", "끝에서 다음 누르면 처음으로 되감기", { type: "boolean", def: "false", note: "loop처럼 슬라이드를 복제하지 않아서 가벼움", kw: ["되감기", "처음으로"] }),
  base("centered", "centeredSlides", "활성 슬라이드를 가운데에 두기", { type: "boolean", def: "false", note: 'slidesPerView: "auto"랑 같이 쓰면 양옆이 살짝 보임', kw: ["가운데", "센터", "peek"] }),
  base("center-insufficient", "centerInsufficientSlides", "슬라이드가 slidesPerView보다 적으면 가운데 정렬", { type: "boolean", def: "false", note: "loop, grid.rows랑은 같이 쓰지 않음", tip: "팝업존처럼 운영자가 1개·2개·3개로 등록 개수를 바꾸는 영역에 유용. slidesPerView보다 적게 등록돼도 왼쪽으로 쏠리지 않고 가운데에 모임", kw: ["가운데", "센터", "개수 적을 때", "쏠림", "정렬", "팝업존", "배너", "등록 개수", "cms"] }),
  base("auto-height", "autoHeight", "슬라이드마다 높이 맞추기", { type: "boolean", def: "false", kw: ["높이", "height"] }),
  base("grab", "grabCursor", "마우스 올리면 잡는 손 커서", { type: "boolean", def: "false", kw: ["커서", "cursor", "손"] }),
  base("touch", "allowTouchMove", "드래그·스와이프로 넘기기 허용", { type: "boolean", def: "true", kw: ["터치", "드래그", "스와이프", "막기"] }),
  base("effect", "effect", "전환 효과", { type: '"slide" | "fade" | "cube" | "coverflow" | "flip" | "creative" | "cards"', def: '"slide"', note: "fade는 fadeEffect: { crossFade: true }를 같이 줘야 겹쳐 보이지 않음", kw: ["페이드", "fade", "효과", "메인 비주얼"] }),
  base("breakpoints", "breakpoints", "화면 너비별로 옵션 바꾸기", { type: "object", note: "min-width 기준(모바일 퍼스트). 데스크톱 퍼스트 SCSS랑 방향이 반대!", kw: ["반응형", "responsive", "모바일"] }),
  base("free", "freeMode", "칸에 맞추지 않고 자유롭게 스크롤", { type: "boolean | object", def: "false", kw: ["자유", "프리", "관성"] }),
  base("css-mode", "cssMode", "CSS scroll-snap으로 넘기기 (가벼운 모드)", { type: "boolean", def: "false", note: "브라우저 기본 스크롤을 써서 모바일에서 부드러움. 대신 loop, 일부 effect는 사용 불가", kw: ["scroll snap", "가볍게", "성능", "네이티브"] }),
  base("per-group-auto", "slidesPerGroupAuto", 'slidesPerView: "auto"일 때 보이는 만큼씩 넘기기', { type: "boolean", def: "false", kw: ["auto", "그룹", "보이는 만큼"] }),
  base("watch-overflow", "watchOverflow", "슬라이드가 부족하면 Swiper 끄기 (화살표·페이지네이션 숨김)", { type: "boolean", def: "true", tip: "팝업존 배너가 1개만 등록됐을 때 화살표가 저절로 사라짐. centerInsufficientSlides랑 같이 쓰면 좋음", kw: ["1개", "부족", "화살표 숨김", "팝업존"] }),
  base("bp-base", "breakpointsBase", "breakpoints 기준을 창 너비 · Swiper 너비 중에서 고르기", { type: '"window" | "container"', def: '"window"', note: '"container"면 사이드바 안처럼 좁은 영역에서도 자기 너비 기준으로 바뀜', kw: ["breakpoints", "컨테이너", "기준"] }),
  base("click-slide", "slideToClickedSlide", "누른 슬라이드로 이동", { type: "boolean", def: "false", kw: ["클릭", "이동", "썸네일"] }),
  base("nested", "nested", "Swiper 안에 Swiper를 넣을 때 (같은 방향)", { type: "boolean", def: "false", kw: ["중첩", "안쪽 swiper", "nested"] }),
  base("resistance", "resistanceRatio", "끝에서 더 당길 때 버티는 정도", { type: "number", def: "0.85", note: "0이면 끝에서 안 끌려감", kw: ["바운스", "끝", "당기기"] }),
  base("enabled", "enabled · swiper.enable() · disable()", "Swiper 켜고 끄기", { type: "boolean", def: "true", tip: "breakpoints 안에 enabled: false를 넣으면 PC에서만 슬라이드를 끌 수 있음", kw: ["끄기", "비활성", "pc에서만", "모바일에서만"] }),
  base("observer", "observer · observeParents", "DOM이 바뀌면 알아서 다시 계산", { type: "boolean", def: "false", note: "탭·모달처럼 숨긴 상태로 초기화해서 깨질 때 사용. 아니면 보여준 뒤 swiper.update()", kw: ["탭", "display none", "깨짐", "모달", "update"] }),

  auto("autoplay", "autoplay", "자동재생 켜기", { type: "boolean | object", def: "false", kw: ["자동 슬라이드", "롤링"] }),
  auto("autoplay-delay", "autoplay.delay", "자동재생 간격(ms)", { type: "number", def: "3000", kw: ["간격", "시간"] }),
  auto("autoplay-interaction", "autoplay.disableOnInteraction", "사용자가 만지면 자동재생 끄기", { type: "boolean", def: "true", note: "false로 두면 터치해도 계속 돌아감", kw: ["터치", "계속"] }),
  auto("autoplay-hover", "autoplay.pauseOnMouseEnter", "마우스 올리면 잠깐 멈춤", { type: "boolean", def: "false", kw: ["hover", "호버", "멈춤"] }),
  auto("autoplay-reverse", "autoplay.reverseDirection", "반대 방향으로 자동재생", { type: "boolean", def: "false", kw: ["반대", "역방향"] }),
  auto("autoplay-last", "autoplay.stopOnLastSlide", "마지막 슬라이드에서 자동재생 멈추기", { type: "boolean", def: "false", note: "loop일 때는 효과 없음", kw: ["마지막", "멈춤"] }),
  auto("play-stop", "swiper.autoplay.start() · stop()", "자동재생 시작·정지 (메서드)", { type: "method", note: "자동으로 움직이는 콘텐츠는 멈출 수 있어야 함 (KWCAG 2.2). 재생/정지 버튼에 연결", kw: ["정지", "일시정지", "pause", "play", "버튼", "웹접근성", "kwcag"] }),

  page("pagination-el", "pagination.el", "페이지네이션 요소 선택자", { type: "string", kw: ["점", "불릿", "dots"] }),
  page("pagination-click", "pagination.clickable", "불릿 눌러서 이동", { type: "boolean", def: "false", kw: ["클릭", "불릿"] }),
  page("pagination-type", "pagination.type", "페이지네이션 모양", { type: '"bullets" | "fraction" | "progressbar" | "custom"', def: '"bullets"', note: 'fraction은 "1 / 5" 같은 숫자, progressbar는 진행 바', kw: ["페이지 번호", "숫자", "진행 바", "fraction", "progressbar"] }),
  page("pagination-dynamic", "pagination.dynamicBullets", "불릿이 많을 때 주변 몇 개만 보이기", { type: "boolean", def: "false", kw: ["불릿 많을 때"] }),
  page("navigation", "navigation.nextEl · prevEl", "다음·이전 버튼 선택자", { type: "string | HTMLElement", note: "div 대신 button으로 두면 키보드 접근이 쉬움", kw: ["화살표", "버튼", "arrow", "다음", "이전"] }),
  page("scrollbar", "scrollbar.el · scrollbar.draggable", "스크롤바 표시 · 드래그로 이동", { type: "string | boolean", kw: ["스크롤바", "드래그", "진행 바"] }),

  etc("a11y", "a11y", "스크린리더 안내 문구", { type: "object", note: "prevSlideMessage, nextSlideMessage, paginationBulletMessage 등을 한글로 바꾸기", kw: ["접근성", "웹접근성", "aria", "스크린리더", "한글화", "kwcag"] }),
  etc("keyboard", "keyboard", "방향키로 넘기기", { type: "boolean | object", def: "false", kw: ["키보드", "방향키"] }),
  etc("mousewheel", "mousewheel", "마우스 휠로 넘기기", { type: "boolean | object", def: "false", kw: ["휠", "wheel", "스크롤"] }),
  etc("thumbs", "thumbs.swiper", "썸네일 Swiper 연결", { type: "Swiper", note: "썸네일 Swiper를 먼저 만들고 watchSlidesProgress: true 지정", kw: ["썸네일", "갤러리", "상품 상세"] }),
  etc("modules", "modules", "npm으로 쓸 때 쓰는 모듈 등록", { type: "array", note: "Navigation, Pagination, Autoplay 등은 swiper/modules에서 가져와 등록해야 동작. CDN 번들은 필요 없음", kw: ["npm", "import", "모듈", "번들러"] }),
  etc("event", "on", "이벤트 콜백 (slideChange, init …)", { type: "object", kw: ["이벤트", "콜백", "slideChange"] }),
  etc("real-index", "swiper.realIndex", "loop여도 실제 슬라이드 순서 (속성)", { type: "number", note: "activeIndex는 loop에서 복제 슬라이드까지 셈", kw: ["순서", "인덱스", "index", "activeIndex"] }),
  etc("grid", "grid.rows · grid.fill", "여러 줄 그리드 슬라이드 (Grid 모듈)", { type: 'number · "row" | "column"', note: "loop랑 같이 사용 불가. centerInsufficientSlides도 grid.rows에선 안 됨", kw: ["여러 줄", "2줄", "그리드", "grid"] }),
  etc("creative", 'effect: "creative" · creativeEffect', "직접 정하는 전환 효과 (이전·다음 슬라이드 위치)", { type: "object", note: "creativeEffect: { prev: { translate: [...] }, next: { ... } }처럼 prev·next 상태 지정", kw: ["효과", "creative", "커스텀 효과"] }),
  etc("cards", 'effect: "cards"', "카드 겹쳐 넘기는 효과", { type: "string", kw: ["카드", "cards", "효과"] }),
  etc("virtual", "virtual", "슬라이드가 수백 개일 때 보이는 것만 그리기", { type: "boolean | object", def: "false", kw: ["성능", "가상", "많을 때"] }),
  etc("zoom", "zoom", "더블탭·핀치로 이미지 확대", { type: "boolean | object", def: "false", note: '이미지를 <div class="swiper-zoom-container">로 감싸야 함', kw: ["확대", "핀치", "상품 이미지"] }),
  etc("lazy", 'loading="lazy"', "이미지 지연 로딩 (v9부터 Lazy 모듈 대신)", { type: "HTML 속성", note: 'img에 loading="lazy"를 주고, 로딩 표시는 <div class="swiper-lazy-preloader">', kw: ["lazy", "지연 로딩", "이미지", "성능"] }),
  etc("hash", "hashNavigation · history", "슬라이드마다 주소(#, URL) 바꾸기", { type: "boolean | object", def: "false", kw: ["url", "해시", "공유", "주소"] }),
  etc("parallax", "parallax", "슬라이드 안 요소를 다른 속도로 움직이기", { type: "boolean", def: "false", note: 'data-swiper-parallax="-300" 속성을 준 요소가 움직임', kw: ["패럴랙스", "메인 비주얼"] }),
  etc("element", "<swiper-container>", "Swiper Element (웹 컴포넌트)", { type: "HTML", note: 'register()를 한 번 부르고 옵션은 slides-per-view="3"처럼 속성으로 지정. 스타일은 Shadow DOM이라 injectStyles나 ::part()로 바꾸기. v6 이하의 .swiper-container 클래스와는 이름만 같은 다른 것', kw: ["web component", "웹 컴포넌트", "element", "swiper element"] }),
  etc("init-false", "init: false · swiper.init()", "만들어 두고 나중에 시작", { type: "boolean", def: "true", note: "이벤트를 먼저 다 붙이고 시작하고 싶을 때 사용", kw: ["초기화", "나중에", "init"] }),
  etc("slide-to", "swiper.slideTo() · slideToLoop()", "원하는 슬라이드로 이동 (메서드)", { type: "method", note: "loop일 때는 slideToLoop(실제 순서) 사용", kw: ["이동", "몇 번째", "메서드"] }),
  etc("update", "swiper.update()", "크기·슬라이드 수 다시 계산 (메서드)", { type: "method", note: "슬라이드를 동적으로 넣고 뺀 뒤, 숨겨 뒀다 보여준 뒤 호출", kw: ["다시 계산", "깨짐", "ajax 후"] }),
  etc("destroy", "swiper.destroy(true, true)", "Swiper 없애기 (메서드)", { type: "method", note: "인자는 (인스턴스 정리, 인라인 스타일 정리). 반응형으로 켰다 껐다 할 때 사용", kw: ["삭제", "제거", "destroy"] }),
  etc("time-left", "autoplayTimeLeft", "자동재생 남은 시간 이벤트", { type: "event", note: "on: { autoplayTimeLeft(s, time, progress) {} }로 원형 진행 바 그리기", kw: ["진행 바", "남은 시간", "원형", "progress"] }),
  etc("transition-end", "slideChangeTransitionEnd · reachEnd", "넘김이 끝났을 때 · 마지막에 닿았을 때 이벤트", { type: "event", kw: ["이벤트", "끝", "마지막"] }),
];

/**
 * 뼈대 코드. 에디터에서 접두어(sw-)로 넣으면 $0 자리(옵션 객체 안)에서 옵션 목록이 바로 떠요.
 * 코드는 swiperjs.com/get-started 예제 그대로 (2026-12-08 확인), 웹 화면 · 복사는 자리 표시자를 뺀 코드(lib/snippet.ts)
 */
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
  group: "뼈대 코드",
  prefix: `sw-${id}`,
  library: { name: "swiper", versionRange: ">=14 <15" },
  docsUrl: `https://swiperjs.com/get-started#${o.anchor ?? "initialize-swiper"}`,
});

const skeletons: SnippetItem[] = [
  sk("init", "Swiper 기본 뼈대", `const swiper = new Swiper(".swiper", {
  $0
});`, ["시작", "초기화", "init", "기본", "뼈대"]),
  sk("nav", "Swiper 페이지네이션 · 화살표 뼈대", `const swiper = new Swiper(".swiper", {
  modules: [Navigation, Pagination],
  pagination: {
    el: ".swiper-pagination",
  },
  navigation: {
    nextEl: ".swiper-button-next",
    prevEl: ".swiper-button-prev",
  },
  $0
});`, ["페이지네이션", "화살표", "내비게이션", "점", "뼈대"], { note: "npm으로 쓸 때 Navigation · Pagination 모듈 import 필요 (sw-import)" }),
  sk("import", "Swiper npm import (모듈 · CSS)", `import Swiper from "swiper";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";`, ["import", "설치", "npm", "모듈", "css"], { note: "CDN swiper-bundle은 모든 모듈 포함이라 modules · import 불필요", anchor: "install-from-npm" }),
  sk("html", "Swiper HTML 구조", `<div class="swiper">
  <div class="swiper-wrapper">
    <div class="swiper-slide">Slide 1</div>
    <div class="swiper-slide">Slide 2</div>
    <div class="swiper-slide">Slide 3</div>
  </div>
  <div class="swiper-pagination"></div>
  <div class="swiper-button-prev"></div>
  <div class="swiper-button-next"></div>
</div>`, ["html", "마크업", "구조", "wrapper", "slide"], { lang: "html", note: "swiper · swiper-wrapper · swiper-slide 클래스는 필수. v7 전에는 바깥 클래스가 swiper-container (wrapper · slide는 그대로)", anchor: "add-swiper-html-layout" }),
];

export const swiper: Array<OptionItem | SnippetItem> = [...skeletons, ...options];
