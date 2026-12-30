import type { OptionItem } from "../types/item";

type Opt = { note?: string; kw?: string[] };
const API = "https://developer.mozilla.org/en-US/docs/Web/API/";
const JS = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/";
const REF = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/";

const DOCS: Record<string, string> = {
  "const-let": `${REF}Statements/const`,
  "method-short": `${REF}Functions/Method_definitions`,
  template: `${REF}Template_literals`,
  destructuring: `${REF}Operators/Destructuring_assignment`,
  "spread-config": `${REF}Operators/Spread_syntax`,
  "default-param": `${REF}Functions/Default_parameters`,
  optional: `${REF}Operators/Optional_chaining`,
  qs: `${API}Document/querySelector`,
  closest: `${API}Element/closest`,
  matches: `${API}Element/matches`,
  parent: `${API}Node/parentElement`,
  sibling: `${API}Element/nextElementSibling`,

  "class-add": `${API}Element/classList`,
  "class-toggle": `${API}DOMTokenList/toggle`,
  "class-contains": `${API}DOMTokenList/contains`,
  attr: `${API}Element/setAttribute`,
  dataset: `${API}HTMLElement/dataset`,
  text: `${API}Node/textContent`,
  "insert-html": `${API}Element/insertAdjacentHTML`,
  append: `${API}Element/append`,
  remove: `${API}Element/remove`,
  hidden: `${API}HTMLElement/hidden`,

  listen: `${API}EventTarget/addEventListener`,
  once: `${API}EventTarget/addEventListener#once`,
  passive: `${API}EventTarget/addEventListener#passive`,
  signal: `${API}EventTarget/addEventListener#signal`,
  unlisten: `${API}EventTarget/removeEventListener`,
  delegate: `${API}Element/closest`,
  prevent: `${API}Event/preventDefault`,
  ready: `${API}Document/DOMContentLoaded_event`,
  custom: `${API}CustomEvent/CustomEvent`,

  rect: `${API}Element/getBoundingClientRect`,
  "into-view": `${API}Element/scrollIntoView`,
  "scroll-to": `${API}Window/scrollTo`,
  "scroll-y": `${API}Window/scrollY`,
  io: `${API}IntersectionObserver`,
  ro: `${API}ResizeObserver`,
  mq: `${API}Window/matchMedia`,
  raf: `${API}Window/requestAnimationFrame`,

  map: `${JS}Array/map`,
  find: `${JS}Array/find`,
  some: `${JS}Array/some`,
  includes: `${JS}Array/includes`,
  reduce: `${JS}Array/reduce`,
  from: `${JS}Array/from`,
  at: `${JS}Array/at`,
  entries: `${JS}Object/entries`,
  clone: `${API}Window/structuredClone`,

  fetch: `${API}Window/fetch`,
  async: `${REF}Statements/async_function`,
  all: `${JS}Promise/all`,
  timeout: `${API}Window/setTimeout`,
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "javascript",
  id: `js-${id}`,
  name,
  title,
  type: "method",
  note: o.note,
  keywords: o.kw ?? [],
  group,
  docsUrl: DOCS[id],
});

const dom = make("찾기, 순회");
const edit = make("클래스, 속성, 내용");
const ev = make("이벤트");
const view = make("크기, 스크롤, 관찰");
const arr = make("배열, 객체");
const io = make("비동기, 타이머");
const syn = make("문법");

export const javascript: OptionItem[] = [
  dom("qs", ".querySelector() · .querySelectorAll()", "선택자로 찾기 (첫 번째, 전부)", { kw: ["선택자", "찾기", "$", "getElementById", "nodelist"] }),
  dom("closest", ".closest()", "가장 가까운 조상 찾기 (자신 포함)", { kw: ["부모", "조상", "상위"] }),
  dom("matches", ".matches()", "선택자에 맞는지 확인", { kw: ["is", "확인", "체크", "선택자"] }),
  dom("parent", ".parentElement · .children", "부모 요소, 자식 요소", { kw: ["부모", "자식", "parent", "children"] }),
  dom("sibling", ".nextElementSibling · .previousElementSibling", "다음, 이전 형제 요소", { kw: ["형제", "다음", "이전", "next", "prev"] }),

  edit("class-add", ".classList.add() · .remove()", "클래스 추가, 제거", { kw: ["클래스", "class", "addClass", "removeClass"] }),
  edit("class-toggle", ".classList.toggle()", "클래스 추가 또는 제거", { kw: ["토글", "active", "toggleClass"] }),
  edit("class-contains", ".classList.contains()", "클래스가 있는지 확인", { kw: ["hasClass", "확인", "클래스"] }),
  edit("attr", ".getAttribute() · .setAttribute()", "속성 읽기, 쓰기", { kw: ["속성", "attr", "aria", "웹접근성"] }),
  edit("dataset", ".dataset", "data-* 값 읽기, 쓰기", { note: "값은 항상 문자열", kw: ["data 속성", "data", "데이터"] }),
  edit("text", ".textContent", "텍스트 읽기, 쓰기", { kw: ["텍스트", "text", "innerText", "내용"] }),
  edit("insert-html", ".insertAdjacentHTML()", "원하는 위치에 HTML 넣기", { note: "사용자 입력에는 사용 금지 (XSS)", kw: ["html 넣기", "append", "innerHTML", "템플릿"] }),
  edit("append", ".append() · .prepend()", "끝 또는 앞에 추가", { kw: ["추가", "appendChild", "넣기"] }),
  edit("remove", ".remove()", "요소 제거", { kw: ["삭제", "제거", "removeChild"] }),
  edit("hidden", ".hidden", "숨기기, 보이기", { kw: ["숨기기", "보이기", "show", "hide", "display"] }),

  ev("listen", ".addEventListener()", "이벤트 연결", { kw: ["이벤트", "click", "on", "바인딩"] }),
  ev("once", "{ once: true }", "한 번만 실행", { kw: ["한 번만", "one", "once"] }),
  ev("passive", "{ passive: true }", "스크롤, 터치 성능 개선", { note: "preventDefault() 사용 불가", kw: ["passive", "스크롤 성능", "touchmove", "wheel"] }),
  ev("signal", "{ signal } · AbortController", "여러 이벤트를 한 번에 해제", { kw: ["해제", "off", "abort", "destroy", "정리"] }),
  ev("unlisten", ".removeEventListener()", "이벤트 해제", { note: "연결할 때와 같은 함수 필요", kw: ["해제", "off", "remove"] }),
  ev("delegate", "e.target.closest(selector)", "이벤트 위임", { kw: ["위임", "동적", "delegate", "부모에 연결"] }),
  ev("prevent", ".preventDefault()", "기본 동작 막기", { kw: ["기본 동작", "막기", "submit", "링크", "return false"] }),
  ev("ready", "\"DOMContentLoaded\"", "HTML을 모두 읽은 뒤 실행", { kw: ["ready", "로드", "시작", "init", "load"] }),
  ev("custom", "new CustomEvent()", "직접 만든 이벤트", { kw: ["trigger", "dispatchEvent", "커스텀 이벤트", "detail"] }),

  view("rect", ".getBoundingClientRect()", "화면 기준 위치와 크기", { kw: ["위치", "좌표", "offset", "크기"] }),
  view("into-view", ".scrollIntoView()", "요소가 보이도록 스크롤", { kw: ["스크롤 이동", "앵커", "보이게"] }),
  view("scroll-to", "window.scrollTo({ top, behavior })", "원하는 위치로 스크롤", { kw: ["스크롤 이동", "맨 위로", "top 버튼", "animate"] }),
  view("scroll-y", "window.scrollY", "세로 스크롤 위치", { kw: ["스크롤", "scrollTop", "pageYOffset", "헤더"] }),
  view("io", "new IntersectionObserver()", "요소가 화면에 보이는지 감지", { kw: ["화면에 보이면", "등장", "lazy", "스크롤 애니메이션", "observer"] }),
  view("ro", "new ResizeObserver()", "요소 크기 변경 감지", { kw: ["크기 변경", "resize", "observer"] }),
  view("mq", "window.matchMedia()", "미디어 쿼리 확인", { kw: ["반응형", "미디어 쿼리", "모바일", "breakpoint", "reduced motion"] }),
  view("raf", "requestAnimationFrame()", "다음 화면을 그리기 전에 실행", { kw: ["애니메이션", "프레임", "raf", "성능"] }),

  arr("map", ".map() · .filter()", "배열 변환, 필터", { kw: ["배열", "변환", "거르기", "반복"] }),
  arr("find", ".find() · .findIndex()", "조건에 맞는 첫 번째 값, 위치", { kw: ["찾기", "검색", "index"] }),
  arr("some", ".some() · .every()", "하나라도 맞는지, 모두 맞는지", { kw: ["확인", "조건", "검사"] }),
  arr("includes", ".includes()", "값이 있는지 확인", { kw: ["포함", "있는지", "indexOf"] }),
  arr("reduce", ".reduce()", "배열을 하나의 값으로 합치기", { note: "초기값이 없으면 빈 배열에서 오류", kw: ["합계", "누적", "sum"] }),
  arr("from", "Array.from()", "배열로 변환", { kw: ["nodelist", "변환", "toArray", "spread"] }),
  arr("at", ".at()", "n번째 값 (음수는 뒤에서부터)", { kw: ["마지막", "last", "인덱스"] }),
  arr("entries", "Object.entries() · Object.keys()", "객체를 배열로 변환", { kw: ["객체 반복", "키", "values", "for in"] }),
  arr("clone", "structuredClone()", "객체 깊은 복사", { note: "함수, DOM 요소는 복사 불가", kw: ["복사", "deep copy", "깊은 복사", "extend"] }),

  io("fetch", "fetch()", "서버 요청", { note: "404, 500은 오류가 아니므로 response.ok 확인", kw: ["ajax", "요청", "api", "http", "json"] }),
  io("async", "async · await", "비동기 작업 기다리기", { kw: ["비동기", "promise", "then", "await"] }),
  io("all", "Promise.all()", "여러 요청을 동시에 실행", { note: "하나라도 실패하면 전체 실패", kw: ["동시에", "병렬", "여러 요청", "allSettled"] }),
  io("timeout", "setTimeout() · clearTimeout()", "일정 시간 뒤 실행, 취소", { kw: ["타이머", "지연", "debounce", "디바운스", "delay"] }),

  syn("const-let", "const · let", "변수 선언", { kw: ["var", "변수", "블록 스코프", "es6"] }),
  syn("method-short", "{ init() {} }", "메서드 축약 문법", { kw: ["메서드", "축약", "객체 리터럴", "모듈"] }),
  syn("template", "`${변수}`", "템플릿 문자열", { kw: ["템플릿 리터럴", "백틱", "문자열", "html 조립"] }),
  syn("destructuring", "const { a, b } = obj", "구조 분해 할당", { kw: ["구조 분해", "destructuring", "offset"] }),
  syn("spread-config", "{ ...a, ...b }", "객체 합치기", { kw: ["spread", "전개", "extend", "옵션 합치기", "CONFIG"] }),
  syn("default-param", "fn(a = 1)", "매개변수 기본값", { kw: ["기본값", "매개변수", "default"] }),
  syn("optional", "?. · ??", "값이 없을 때 처리", { kw: ["옵셔널 체이닝", "optional chaining", "nullish", "기본값"] }),
];
