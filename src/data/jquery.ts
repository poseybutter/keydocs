import type { OptionItem } from "../types/item";

type Opt = { note?: string; tip?: string; kw?: string[] };
const API = "https://api.jquery.com/";
const MDN = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/";

/**
 * jQuery는 메서드마다 문서 페이지가 따로 있어요: .closest() → api.jquery.com/closest/
 * 여러 개를 묶은 건 첫 번째 메서드 페이지로. "모던 JS랑 같이 쓰기"는 MDN 문법 페이지로
 */
const DOCS: Record<string, string> = {
  ready: `${API}ready/`,
  delegate: `${API}on/`,
  "each-arrow": `${API}each/`,
  "await-ajax": `${API}jQuery.ajax/`,
  "const-let": `${MDN}Statements/const`,
  "arrow-this": `${MDN}Functions/Arrow_functions`,
  "method-short": `${MDN}Functions/Method_definitions`,
  template: `${MDN}Template_literals`,
  destructuring: `${MDN}Operators/Destructuring_assignment`,
  "spread-config": `${MDN}Operators/Spread_syntax`,
  "default-param": `${MDN}Functions/Default_parameters`,
  optional: `${MDN}Operators/Optional_chaining`,
  iterate: `${MDN}Statements/for...of`,
  passive: "https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#passive",
  import: `${MDN}Statements/import`,
};

/** ".parent() · .parents()" → "parent", ".length" → "length" */
function apiPage(name: string): string | undefined {
  const m = /^\.([A-Za-z]+)/.exec(name);
  return m ? `${API}${m[1]}/` : undefined;
}

/**
 * 처음 들어온 버전. api.jquery.com 각 페이지의 "version added" 중 가장 낮은 것 (2026-12-07 확인).
 * 여러 개를 묶은 건 전부 쓸 수 있는 버전(가장 높은 것). "모던 JS랑 같이 쓰기"는 jQuery 기능이 아니라서 없음
 */
export const SINCE: Record<string, string> = {
  ready: "1.0", on: "1.7", delegate: "1.7", off: "1.7", one: "1.1", trigger: "1.0",
  find: "1.0", closest: "1.3", parent: "1.0", siblings: "1.0", eq: "1.1.2", index: "1.0", filter: "1.0", each: "1.0", is: "1.0", length: "1.0",
  class: "1.0", "toggle-class": "1.0", "has-class": "1.2", attr: "1.0", prop: "1.6", data: "1.2.3", val: "1.0",
  slide: "1.0", fade: "1.0", stop: "1.2", animate: "1.0",
  "scroll-top": "1.2.6", offset: "1.2", position: "1.2", outer: "1.2.6", size: "1.0",
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "jquery",
  id: `jquery-${id}`,
  name,
  title,
  type: "method",
  since: SINCE[id],
  note: o.note,
  tip: o.tip,
  keywords: o.kw ?? [],
  group,
  library: { name: "jquery", versionRange: ">=3.7 <4" },
  docsUrl: DOCS[id] ?? apiPage(name) ?? API,
});

const ev = make("이벤트");
const tr = make("찾기 · 순회");
const at = make("클래스 · 속성");
const fx = make("효과");
const sz = make("크기 · 위치");
const es = make("모던 JS랑 같이 쓰기");

export const jquery: OptionItem[] = [
  ev("ready", "$(function () {})", "DOM 준비되면 실행", { kw: ["ready", "로드", "시작", "init"] }),
  ev("on", ".on()", "이벤트 연결", { note: '"click.tab"처럼 네임스페이스를 붙이면 그것만 따로 해제 가능', kw: ["이벤트", "click", "바인딩"] }),
  ev("delegate", ".on(event, selector, fn)", "이벤트 위임", { note: "나중에 ajax로 붙은 요소도 잡힘", kw: ["위임", "동적", "ajax 후", "delegate"] }),
  ev("off", ".off()", "이벤트 해제", { note: '.off(".gnb")처럼 네임스페이스 단위로 한 번에 해제. 중복 바인딩 막을 때도 사용', kw: ["해제", "네임스페이스", "namespace", "중복"] }),
  ev("one", ".one()", "한 번만 실행되는 이벤트", { kw: ["한 번만", "once"] }),
  ev("trigger", ".trigger()", "이벤트 직접 실행", { note: '.trigger("focus")로 포커스 이동에도 사용. 4에서는 포커스 이벤트 순서가 blur → focusout → focus → focusin으로 바뀜', kw: ["실행", "강제", "focus"] }),

  tr("find", ".find()", "자손 중에서 찾기", { kw: ["찾기", "자식", "하위"] }),
  tr("closest", ".closest()", "가장 가까운 조상 찾기 (자기 포함)", { kw: ["부모", "조상", "상위"] }),
  tr("parent", ".parent() · .parents()", "바로 위 부모 · 모든 조상", { kw: ["부모", "상위"] }),
  tr("siblings", ".siblings()", "형제 요소들", { kw: ["형제", "나머지", "다른 탭"] }),
  tr("eq", ".eq()", "n번째 요소 (0부터)", { kw: ["번째", "순서", "index"] }),
  tr("index", ".index()", "형제 중 몇 번째인지", { kw: ["순서", "인덱스", "몇 번째"] }),
  tr("filter", ".filter() · .not()", "조건에 맞는 것만 · 맞는 것 빼고", { kw: ["거르기", "제외"] }),
  tr("each", ".each()", "하나씩 돌면서 실행", { kw: ["반복", "forEach", "루프"] }),
  tr("is", ".is()", "조건에 맞는지 확인", { note: '.is(":visible"), .is(".is-active")처럼 사용', kw: ["확인", "체크", "visible"] }),
  tr("length", ".length", "찾은 요소 개수 (속성)", { note: "요소가 없으면 init에서 바로 빠져나갈 때 사용", kw: ["개수", "있는지", "존재"] }),

  at("class", ".addClass() · .removeClass()", "클래스 추가 · 제거", { kw: ["클래스", "class"] }),
  at("toggle-class", ".toggleClass()", "클래스 넣었다 뺐다", { note: "두 번째 인자로 true/false를 주면 강제로 넣거나 뺌. 4에서는 클래스 이름 없이 true/false만 넘기는 방식 삭제", kw: ["토글", "active"] }),
  at("has-class", ".hasClass()", "클래스 있는지 확인", { kw: ["확인", "클래스"] }),
  at("attr", ".attr()", "HTML 속성 읽기·쓰기", { note: "aria-expanded, aria-selected 같은 aria-* 속성은 attr로 바꾸기. 4에서는 aria-* 말고 다른 속성에 false를 주면 속성이 지워짐", kw: ["속성", "aria", "웹접근성"] }),
  at("prop", ".prop()", "상태 속성 읽기·쓰기", { note: "checked, disabled, hidden처럼 켜고 끄는 값은 attr 말고 prop", kw: ["checked", "disabled", "hidden", "체크박스"] }),
  at("data", ".data()", "data-* 값 읽기", { note: "숫자·true/false·JSON은 알아서 변환됨. 한 번 읽으면 캐시돼서 나중에 HTML 속성을 바꿔도 반영 안 됨", kw: ["data 속성", "데이터"] }),
  at("val", ".val() · .text() · .html()", "입력값 · 글자 · HTML 읽기·쓰기", { kw: ["값", "input", "텍스트", "내용"] }),

  fx("slide", ".slideToggle() · .slideUp() · .slideDown()", "높이로 접고 펼치기", { note: "아코디언이면 aria-expanded도 같이 바꾸기", kw: ["아코디언", "accordion", "faq", "접기", "펼치기"] }),
  fx("fade", ".fadeIn() · .fadeOut()", "투명도로 보이고 숨기기", { kw: ["페이드", "fade", "숨기기"] }),
  fx("stop", ".stop()", "진행 중인 애니메이션 멈추기", { note: "연타해서 애니메이션이 쌓일 때 .stop().slideToggle()처럼 앞에 붙이기", kw: ["연타", "쌓임", "멈춤"] }),
  fx("animate", ".animate()", "CSS 값 애니메이션", { kw: ["애니메이션", "스크롤 이동"] }),

  sz("scroll-top", ".scrollTop()", "스크롤 위치 읽기·쓰기", { kw: ["스크롤", "scroll", "헤더", "top"] }),
  sz("offset", ".offset()", "문서 기준 위치 {top, left}", { kw: ["위치", "좌표"] }),
  sz("position", ".position()", "기준 부모(offsetParent) 기준 위치", { kw: ["위치", "상대 위치"] }),
  sz("outer", ".outerHeight() · .outerWidth()", "패딩·보더 포함 크기", { note: "인자로 true를 주면 마진까지 포함. 4에서는 음수 마진도 계산에 포함", kw: ["높이", "너비", "크기", "margin"] }),
  sz("size", ".width() · .height()", "내용 영역 크기", { kw: ["너비", "높이", "크기"] }),

  es("const-let", "const · let", "var 대신 쓰는 변수 선언", { note: "다시 안 바꾸면 const, 바꿀 거면 let. var는 블록 밖으로 새서 반복문 클릭 핸들러에서 마지막 값만 남는 버그 발생", tip: "jQuery 객체는 const $btn = $(SEL.btn)처럼 $를 앞에 붙이면 DOM 요소랑 헷갈리지 않음", kw: ["var", "변수", "블록 스코프", "es6"] }),
  es("arrow-this", "(e) => {} 핸들러", "화살표 함수 이벤트 핸들러", { note: "화살표 함수 안의 this는 클릭한 요소가 아님. $(e.currentTarget)으로 받기", tip: "객체 리터럴 모듈에서 this(Module)를 그대로 쓰고 싶을 때 오히려 편함. .bind(this) 필요 없음", kw: ["화살표 함수", "arrow function", "this", "currentTarget", "bind"] }),
  es("each-arrow", ".each((i, el) => {})", "화살표 함수로 .each 돌기", { note: "this 대신 두 번째 인자 el 사용. $(el)로 감싸면 jQuery 메서드 사용 가능", kw: ["each", "화살표 함수", "this", "반복"] }),
  es("method-short", "init() {} · bind() {}", "객체 메서드 축약 문법", { note: "init: function () {} 대신 사용. 팀 모듈 패턴(객체 리터럴 .init())에 그대로 맞음", kw: ["메서드", "축약", "객체 리터럴", "모듈"] }),
  es("template", "`${변수}`", "템플릿 리터럴로 HTML 조립", { note: "줄바꿈도 그대로 써져서 + 로 이어 붙일 필요 없음", tip: "사용자 입력이 들어가면 .html() 대신 .text()로 넣어야 XSS 방지", kw: ["템플릿 리터럴", "백틱", "문자열", "html 조립"] }),
  es("destructuring", "const { top } = $el.offset()", "구조 분해 할당", { note: "const [first] = $items.toArray()처럼 배열도 가능", kw: ["구조 분해", "destructuring", "offset"] }),
  es("spread-config", "{ ...CONFIG, ...options }", "옵션 합치기 (전개 문법)", { note: "$.extend({}, CONFIG, options) 대신 사용. 깊은 합치기가 필요하면 그때만 $.extend(true, ...)", kw: ["spread", "전개", "extend", "옵션 합치기", "CONFIG"] }),
  es("default-param", "init(options = {})", "기본 매개변수", { kw: ["기본값", "매개변수", "default"] }),
  es("optional", "?. · ??", "옵셔널 체이닝 · 널 병합", { note: '$el[0]?.focus(), $el.data("delay") ?? 300처럼 사용. ||와 달리 0이나 ""는 그대로 둠', kw: ["옵셔널 체이닝", "optional chaining", "nullish", "기본값"] }),
  es("iterate", "for (const el of $items) · [...$items]", "jQuery 객체를 배열처럼 돌기", { note: "jQuery 3부터 for...of로 돌 수 있음. map·filter 같은 배열 메서드가 필요하면 [...$items] 또는 .toArray()", kw: ["for of", "배열", "toArray", "spread"] }),
  es("await-ajax", "await $.ajax()", "async/await로 ajax 받기", { note: "$.ajax()가 돌려주는 값은 then을 지원해서 await로 기다릴 수 있음. 에러는 try/catch로 잡기", kw: ["async", "await", "promise", "ajax", "비동기"] }),
  es("passive", 'addEventListener("scroll", fn, { passive: true })', "스크롤·터치 성능 옵션", { note: ".on()으로는 passive 옵션을 줄 수 없음. 스크롤·touchmove처럼 자주 불리는 이벤트만 바닐라로 붙이기", kw: ["passive", "스크롤 성능", "touchmove", "바닐라"] }),
  es("import", 'import $ from "jquery"', "npm·번들러에서 jQuery 불러오기", { note: "전역 $가 없는 환경(Vite 등)에서 사용. 플러그인이 전역 jQuery를 찾으면 window.$ = window.jQuery = $로 한 번 열어 주기. 4에서는 import { $ } from \"jquery\" 권장 (기존 방식도 동작)", kw: ["import", "npm", "vite", "모듈", "esm"] }),
];
