import type { OptionItem } from "../types/item";

type Opt = { note?: string; kw?: string[] };
const API = "https://api.jquery.com/";
const MDN = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/";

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

function apiPage(name: string): string | undefined {
  const m = /^\.([A-Za-z]+)/.exec(name);
  return m ? `${API}${m[1]}/` : undefined;
}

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
  keywords: o.kw ?? [],
  group,
  library: { name: "jquery", versionRange: ">=3.7 <4" },
  docsUrl: DOCS[id] ?? apiPage(name) ?? API,
});

const ev = make("이벤트");
const tr = make("찾기, 순회");
const at = make("클래스, 속성");
const fx = make("효과");
const sz = make("크기, 위치");
const es = make("최신 JavaScript 문법");

export const jquery: OptionItem[] = [
  ev("ready", "$(function () {})", "DOM이 준비되면 실행", { kw: ["ready", "로드", "시작", "init"] }),
  ev("on", ".on()", "이벤트 연결", { kw: ["이벤트", "click", "바인딩"] }),
  ev("delegate", ".on(event, selector, fn)", "이벤트 위임", { kw: ["위임", "동적", "ajax 후", "delegate"] }),
  ev("off", ".off()", "이벤트 해제", { kw: ["해제", "네임스페이스", "namespace", "중복"] }),
  ev("one", ".one()", "한 번만 실행되는 이벤트", { kw: ["한 번만", "once"] }),
  ev("trigger", ".trigger()", "이벤트 실행", { kw: ["실행", "강제", "focus"] }),

  tr("find", ".find()", "자손 찾기", { kw: ["찾기", "자식", "하위"] }),
  tr("closest", ".closest()", "가장 가까운 조상 찾기 (자신 포함)", { kw: ["부모", "조상", "상위"] }),
  tr("parent", ".parent() · .parents()", "부모, 모든 조상", { kw: ["부모", "상위"] }),
  tr("siblings", ".siblings()", "형제 요소", { kw: ["형제", "나머지", "다른 탭"] }),
  tr("eq", ".eq()", "n번째 요소 (0부터)", { kw: ["번째", "순서", "index"] }),
  tr("index", ".index()", "형제 중 몇 번째인지", { kw: ["순서", "인덱스", "몇 번째"] }),
  tr("filter", ".filter() · .not()", "조건에 맞는 요소, 제외한 요소", { kw: ["거르기", "제외"] }),
  tr("each", ".each()", "하나씩 반복", { kw: ["반복", "forEach", "루프"] }),
  tr("is", ".is()", "조건에 맞는지 확인", { kw: ["확인", "체크", "visible"] }),
  tr("length", ".length", "요소 개수", { kw: ["개수", "있는지", "존재"] }),

  at("class", ".addClass() · .removeClass()", "클래스 추가, 제거", { kw: ["클래스", "class"] }),
  at("toggle-class", ".toggleClass()", "클래스 추가 또는 제거", { note: "4에서는 클래스 이름 필수", kw: ["토글", "active"] }),
  at("has-class", ".hasClass()", "클래스가 있는지 확인", { kw: ["확인", "클래스"] }),
  at("attr", ".attr()", "속성 읽기, 쓰기", { note: "checked, disabled는 .prop() 사용", kw: ["속성", "aria", "웹접근성"] }),
  at("prop", ".prop()", "checked, disabled 같은 상태 값", { kw: ["checked", "disabled", "hidden", "체크박스"] }),
  at("data", ".data()", "data-* 값 읽기", { note: "처음 읽은 값이 저장되어 속성을 바꿔도 반영 안 됨", kw: ["data 속성", "데이터"] }),
  at("val", ".val() · .text() · .html()", "입력값, 텍스트, HTML", { kw: ["값", "input", "텍스트", "내용"] }),

  fx("slide", ".slideToggle() · .slideUp() · .slideDown()", "높이로 펼치기, 접기", { kw: ["아코디언", "accordion", "faq", "접기", "펼치기"] }),
  fx("fade", ".fadeIn() · .fadeOut()", "서서히 나타내기, 숨기기", { kw: ["페이드", "fade", "숨기기"] }),
  fx("stop", ".stop()", "애니메이션 멈추기", { kw: ["연타", "쌓임", "멈춤"] }),
  fx("animate", ".animate()", "CSS 애니메이션", { kw: ["애니메이션", "스크롤 이동"] }),

  sz("scroll-top", ".scrollTop()", "스크롤 위치", { kw: ["스크롤", "scroll", "헤더", "top"] }),
  sz("offset", ".offset()", "문서 기준 위치", { kw: ["위치", "좌표"] }),
  sz("position", ".position()", "부모 기준 위치", { kw: ["위치", "상대 위치"] }),
  sz("outer", ".outerHeight() · .outerWidth()", "padding, border를 포함한 크기", { note: "true를 넘기면 margin 포함", kw: ["높이", "너비", "크기", "margin"] }),
  sz("size", ".width() · .height()", "내용 크기", { kw: ["너비", "높이", "크기"] }),

  es("const-let", "const · let", "변수 선언", { kw: ["var", "변수", "블록 스코프", "es6"] }),
  es("arrow-this", "(e) => {} 핸들러", "화살표 함수 핸들러", { note: "this 대신 e.currentTarget 사용", kw: ["화살표 함수", "arrow function", "this", "currentTarget", "bind"] }),
  es("each-arrow", ".each((i, el) => {})", "화살표 함수로 반복", { note: "this 대신 두 번째 인자 사용", kw: ["each", "화살표 함수", "this", "반복"] }),
  es("method-short", "init() {} · bind() {}", "메서드 축약 문법", { kw: ["메서드", "축약", "객체 리터럴", "모듈"] }),
  es("template", "`${변수}`", "템플릿 문자열", { kw: ["템플릿 리터럴", "백틱", "문자열", "html 조립"] }),
  es("destructuring", "const { top } = $el.offset()", "구조 분해 할당", { kw: ["구조 분해", "destructuring", "offset"] }),
  es("spread-config", "{ ...CONFIG, ...options }", "옵션 합치기", { kw: ["spread", "전개", "extend", "옵션 합치기", "CONFIG"] }),
  es("default-param", "init(options = {})", "매개변수 기본값", { kw: ["기본값", "매개변수", "default"] }),
  es("optional", "?. · ??", "값이 없을 때 처리", { kw: ["옵셔널 체이닝", "optional chaining", "nullish", "기본값"] }),
  es("iterate", "for (const el of $items) · [...$items]", "배열처럼 반복", { kw: ["for of", "배열", "toArray", "spread"] }),
  es("await-ajax", "await $.ajax()", "await로 응답 받기", { kw: ["async", "await", "promise", "ajax", "비동기"] }),
  es("passive", 'addEventListener("scroll", fn, { passive: true })', "스크롤, 터치 성능 개선", { note: ".on()은 passive 미지원", kw: ["passive", "스크롤 성능", "touchmove", "바닐라"] }),
  es("import", 'import $ from "jquery"', "npm에서 불러오기", { kw: ["import", "npm", "vite", "모듈", "esm"] }),
];
