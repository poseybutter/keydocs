import type { OptionItem } from "../types/item";

type Opt = { note?: string; tip?: string; kw?: string[] };
const API = "https://developer.mozilla.org/en-US/docs/Web/API/";
const JS = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/";
const REF = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/";

/**
 * 순수 JavaScript (브라우저 내장 API · 언어 기본 객체). 라이브러리가 아니라서 library · since 없음.
 * 문서는 MDN 항목 페이지 (여러 개를 묶은 건 첫 번째). jQuery 파일의 "모던 JS랑 같이 쓰기"(const · 화살표 함수 등)는 거기 그대로
 */
const DOCS: Record<string, string> = {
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
  tip: o.tip,
  keywords: o.kw ?? [],
  group,
  docsUrl: DOCS[id],
});

const dom = make("찾기 · 순회");
const edit = make("클래스 · 속성 · 내용");
const ev = make("이벤트");
const view = make("크기 · 스크롤 · 관찰");
const arr = make("배열 · 객체");
const io = make("비동기 · 타이머");

export const javascript: OptionItem[] = [
  dom("qs", ".querySelector() · .querySelectorAll()", "CSS 선택자로 찾기 (첫 번째 · 전부)", { note: "없으면 querySelector는 null, querySelectorAll은 빈 NodeList. NodeList는 forEach만 있어서 map·filter는 [...list]나 Array.from()으로 바꾸기", kw: ["선택자", "찾기", "$", "getElementById", "nodelist"] }),
  dom("closest", ".closest()", "가장 가까운 조상 찾기 (자기 포함)", { note: "없으면 null", kw: ["부모", "조상", "상위"] }),
  dom("matches", ".matches()", "선택자에 맞는지 확인", { kw: ["is", "확인", "체크", "선택자"] }),
  dom("parent", ".parentElement · .children", "부모 요소 · 자식 요소들", { note: "children은 요소만(글자 노드 제외). childNodes는 글자 노드까지", kw: ["부모", "자식", "parent", "children"] }),
  dom("sibling", ".nextElementSibling · .previousElementSibling", "다음 · 이전 형제 요소", { note: "nextSibling은 줄바꿈 같은 글자 노드도 잡아서 Element 버전 사용", kw: ["형제", "다음", "이전", "next", "prev"] }),

  edit("class-add", ".classList.add() · .remove()", "클래스 추가 · 제거", { note: "여러 개를 쉼표로 한 번에: add(\"a\", \"b\")", kw: ["클래스", "class", "addClass", "removeClass"] }),
  edit("class-toggle", ".classList.toggle()", "클래스 넣었다 뺐다", { note: "두 번째 인자로 true/false를 주면 강제로 넣거나 뺌. 돌려주는 값은 클래스가 남았는지(true/false)", kw: ["토글", "active", "toggleClass"] }),
  edit("class-contains", ".classList.contains()", "클래스 있는지 확인", { kw: ["hasClass", "확인", "클래스"] }),
  edit("attr", ".getAttribute() · .setAttribute()", "HTML 속성 읽기·쓰기", { note: "aria-expanded처럼 값이 true/false인 aria 속성도 문자열로: setAttribute(\"aria-expanded\", \"true\"). 속성 지우기는 removeAttribute()", kw: ["속성", "attr", "aria", "웹접근성"] }),
  edit("dataset", ".dataset", "data-* 값 읽기·쓰기 (속성)", { note: "data-slide-index → dataset.slideIndex처럼 camelCase. 값은 항상 문자열이라 숫자는 Number()로 바꾸기", kw: ["data 속성", "data", "데이터"] }),
  edit("text", ".textContent", "글자 읽기·쓰기 (속성)", { tip: "사용자 입력을 넣을 때는 innerHTML 말고 textContent (XSS 방지)", kw: ["텍스트", "text", "innerText", "내용"] }),
  edit("insert-html", ".insertAdjacentHTML()", "HTML 문자열을 지정한 위치에 넣기", { note: "위치: \"beforebegin\" · \"afterbegin\" · \"beforeend\" · \"afterend\". innerHTML += 와 달리 기존 요소를 다시 안 만들어서 이벤트가 유지됨", kw: ["html 넣기", "append", "innerHTML", "템플릿"] }),
  edit("append", ".append() · .prepend()", "요소나 글자를 끝 · 앞에 넣기", { note: "여러 개를 한 번에 넣을 수 있고 문자열은 글자로 들어감", kw: ["추가", "appendChild", "넣기"] }),
  edit("remove", ".remove()", "요소 지우기", { kw: ["삭제", "제거", "removeChild"] }),
  edit("hidden", ".hidden", "숨기기 · 보이기 (속성)", { note: "true면 hidden 속성이 붙어 화면 · 스크린리더 모두에서 숨김. CSS에서 display를 직접 주면 hidden이 안 먹을 수 있음", kw: ["숨기기", "보이기", "show", "hide", "display"] }),

  ev("listen", ".addEventListener()", "이벤트 연결", { kw: ["이벤트", "click", "on", "바인딩"] }),
  ev("once", "{ once: true }", "한 번만 실행되는 이벤트", { note: "한 번 실행되면 알아서 해제", kw: ["한 번만", "one", "once"] }),
  ev("passive", "{ passive: true }", "스크롤·터치 성능 옵션", { note: "핸들러 안에서 preventDefault()를 안 부른다고 약속해서 스크롤이 덜 끊김. scroll · touchmove · wheel처럼 자주 불리는 이벤트에 사용", kw: ["passive", "스크롤 성능", "touchmove", "wheel"] }),
  ev("signal", "{ signal } · AbortController", "이벤트 여러 개 한 번에 해제", { note: "const ac = new AbortController() → addEventListener(type, fn, { signal: ac.signal }) → ac.abort()로 전부 해제. 함수 참조를 따로 들고 있을 필요 없음", kw: ["해제", "off", "abort", "destroy", "정리"] }),
  ev("unlisten", ".removeEventListener()", "이벤트 해제", { note: "붙일 때와 같은 함수(같은 참조)를 넘겨야 해제됨. 화살표 함수를 바로 쓰면 해제 불가", kw: ["해제", "off", "remove"] }),
  ev("delegate", "e.target.closest(selector)", "이벤트 위임", { note: "부모에 한 번만 연결하고 눌린 요소를 closest로 확인. 나중에 붙은 요소도 잡힘", kw: ["위임", "동적", "delegate", "부모에 연결"] }),
  ev("prevent", ".preventDefault()", "기본 동작 막기", { note: "링크 이동 · 폼 제출 등. passive: true로 붙인 이벤트에서는 효과 없음", kw: ["기본 동작", "막기", "submit", "링크", "return false"] }),
  ev("ready", "\"DOMContentLoaded\"", "HTML을 다 읽으면 실행", { note: "<script type=\"module\">이나 defer 스크립트는 이미 HTML을 다 읽은 뒤에 실행돼서 필요 없음", kw: ["ready", "로드", "시작", "init", "load"] }),
  ev("custom", "new CustomEvent()", "직접 만든 이벤트 보내기", { note: "detail에 값을 담아 dispatchEvent()로 보내고 addEventListener로 받기. 부모까지 올라가게 하려면 bubbles: true", kw: ["trigger", "dispatchEvent", "커스텀 이벤트", "detail"] }),

  view("rect", ".getBoundingClientRect()", "화면(뷰포트) 기준 위치 · 크기", { note: "top · left는 지금 스크롤 기준. 문서 기준 위치는 top + window.scrollY", kw: ["위치", "좌표", "offset", "크기"] }),
  view("into-view", ".scrollIntoView()", "요소가 보이게 스크롤", { note: "{ behavior: \"smooth\", block: \"center\" }처럼 옵션. 고정 헤더에 가리면 CSS scroll-margin-top", kw: ["스크롤 이동", "앵커", "보이게"] }),
  view("scroll-to", "window.scrollTo({ top, behavior })", "특정 위치로 스크롤", { note: "behavior: \"smooth\"면 부드럽게. CSS scroll-behavior와 같은 효과", kw: ["스크롤 이동", "맨 위로", "top 버튼", "animate"] }),
  view("scroll-y", "window.scrollY", "세로 스크롤 위치 (속성)", { kw: ["스크롤", "scrollTop", "pageYOffset", "헤더"] }),
  view("io", "new IntersectionObserver()", "요소가 화면에 들어오는지 관찰", { note: "scroll 이벤트 없이 등장 애니메이션 · 지연 로딩 · 무한 스크롤 구현. threshold · rootMargin 옵션", kw: ["화면에 보이면", "등장", "lazy", "스크롤 애니메이션", "observer"] }),
  view("ro", "new ResizeObserver()", "요소 크기가 바뀌는지 관찰", { note: "창 크기가 아니라 요소 크기 기준이라 resize 이벤트보다 정확", kw: ["크기 변경", "resize", "observer"] }),
  view("mq", "window.matchMedia()", "미디어 쿼리 맞는지 확인", { note: ".matches로 지금 상태, change 이벤트로 바뀔 때 실행. (prefers-reduced-motion: reduce)로 움직임 줄이기 설정도 확인", kw: ["반응형", "미디어 쿼리", "모바일", "breakpoint", "reduced motion"] }),
  view("raf", "requestAnimationFrame()", "다음 화면 그리기 직전에 실행", { note: "스크롤 · 마우스 이벤트 안에서 무거운 계산을 한 프레임에 한 번만 하도록 묶을 때 사용", kw: ["애니메이션", "프레임", "raf", "성능"] }),

  arr("map", ".map() · .filter()", "배열 바꾸기 · 거르기", { note: "원래 배열은 그대로 두고 새 배열을 돌려줌", kw: ["배열", "변환", "거르기", "반복"] }),
  arr("find", ".find() · .findIndex()", "조건에 맞는 첫 번째 값 · 위치", { note: "없으면 find는 undefined, findIndex는 -1", kw: ["찾기", "검색", "index"] }),
  arr("some", ".some() · .every()", "하나라도 맞는지 · 전부 맞는지", { kw: ["확인", "조건", "검사"] }),
  arr("includes", ".includes()", "값이 들어 있는지", { note: "문자열에도 있음. indexOf() !== -1 대신 사용", kw: ["포함", "있는지", "indexOf"] }),
  arr("reduce", ".reduce()", "배열을 값 하나로 합치기", { note: "두 번째 인자(시작값)를 꼭 주기. 빈 배열에 시작값이 없으면 에러", kw: ["합계", "누적", "sum"] }),
  arr("from", "Array.from()", "배열처럼 생긴 것을 배열로", { note: "NodeList · 문자열 · Set을 배열로. 두 번째 인자로 바로 map 가능", kw: ["nodelist", "변환", "toArray", "spread"] }),
  arr("at", ".at()", "n번째 값 (음수면 뒤에서)", { note: "at(-1)이 마지막 값", kw: ["마지막", "last", "인덱스"] }),
  arr("entries", "Object.entries() · Object.keys()", "객체를 [키, 값] 배열 · 키 배열로", { note: "for (const [key, value] of Object.entries(obj))처럼 돌기", kw: ["객체 반복", "키", "values", "for in"] }),
  arr("clone", "structuredClone()", "객체 깊은 복사", { note: "JSON.parse(JSON.stringify())와 달리 Date · Map · Set도 복사. 함수 · DOM 요소는 복사 못 함", kw: ["복사", "deep copy", "깊은 복사", "extend"] }),

  io("fetch", "fetch()", "서버에 요청 보내기", { note: "404 · 500도 에러로 안 넘어감. response.ok로 확인하고 response.json()으로 꺼내기", kw: ["ajax", "요청", "api", "http", "json"] }),
  io("async", "async · await", "Promise를 기다리는 문법", { note: "에러는 try/catch로 잡기. await는 async 함수 안이나 모듈 맨 위에서만", kw: ["비동기", "promise", "then", "await"] }),
  io("all", "Promise.all()", "여러 요청을 동시에 보내고 다 기다리기", { note: "하나라도 실패하면 바로 실패. 실패해도 나머지 결과가 필요하면 Promise.allSettled()", kw: ["동시에", "병렬", "여러 요청", "allSettled"] }),
  io("timeout", "setTimeout() · clearTimeout()", "잠시 뒤에 실행 · 취소", { note: "돌려받은 id로 clearTimeout(). 입력할 때마다 다시 시작하면 디바운스", kw: ["타이머", "지연", "debounce", "디바운스", "delay"] }),
];
