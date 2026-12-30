import type { OptionItem } from "../types/item";

const REF = "https://react.dev/reference/react/";
const DOM = "https://react.dev/reference/react-dom/";
const COMMON = `${DOM}components/common`;
const BLOG_19 = "https://react.dev/blog/2024/12/05/react-19";

type Opt = { type?: string; note?: string; kw?: string[]; docs?: string };
export const SINCE: Record<string, string> = {
  portal: "16.0.0",
  fragment: "16.2.0",
  "strict-mode": "16.3.0",
  "create-context": "16.3.0",
  memo: "16.6.0",
  lazy: "16.6.0",
  suspense: "16.6.0",
  "use-state": "16.8.0", "use-reducer": "16.8.0", "use-ref": "16.8.0", "use-context": "16.8.0",
  "use-effect": "16.8.0", "use-layout-effect": "16.8.0", "use-memo": "16.8.0", "use-callback": "16.8.0",
  "use-id": "18.0.0", "use-transition": "18.0.0", "use-deferred-value": "18.0.0", "create-root": "18.0.0",
  use: "19.0.0", "use-action-state": "19.0.0", "use-optimistic": "19.0.0", "use-form-status": "19.0.0",
  "form-action": "19.0.0", "ref-prop": "19.0.0", "context-provider": "19.0.0", metadata: "19.0.0",
};

const make = (group: string) => (id: string, name: string, title: string, o: Opt = {}): OptionItem => ({
  kind: "option",
  verified: true,
  category: "react",
  id: `react-${id}`,
  name,
  title,
  type: o.type ?? "method",
  since: SINCE[id],
  note: o.note,
  keywords: ["react", "리액트", ...(o.kw ?? [])],
  group,
  library: { name: "react", versionRange: ">=19 <20" },
  docsUrl: o.docs ?? `${REF}${name}`,
});

const st = make("Hooks");
const ef = make("Effect");
const pf = make("성능");
const r19 = make("React 19");
const api = make("컴포넌트, API");
const jsx = make("JSX");

export const react: OptionItem[] = [
  st("use-state", "useState", "상태 만들기", { note: "객체와 배열은 새로 만들어서 전달", kw: ["state", "상태", "hook", "훅"] }),
  st("use-reducer", "useReducer", "여러 상태를 함께 관리", { kw: ["reducer", "dispatch", "상태 관리", "hook"] }),
  st("use-ref", "useRef", "렌더링과 무관한 값, DOM 참조", { kw: ["ref", "dom", "참조", "querySelector", "hook"] }),
  st("use-context", "useContext", "Context 값 읽기", { kw: ["context", "전역", "prop drilling", "hook"] }),
  st("use-id", "useId", "고유 id 만들기", { note: "목록의 key로 사용 금지", kw: ["id", "label", "접근성", "aria", "hook"] }),

  ef("use-effect", "useEffect", "렌더링 후 실행", { note: "정리할 작업은 함수로 반환", kw: ["effect", "마운트", "mount", "cleanup", "정리", "의존성 배열", "hook"] }),
  ef("use-layout-effect", "useLayoutEffect", "화면에 그리기 전에 실행", { kw: ["layout", "깜빡임", "크기 측정", "hook"] }),

  pf("use-memo", "useMemo", "계산 결과 저장", { kw: ["memo", "메모이제이션", "캐시", "최적화", "hook"] }),
  pf("use-callback", "useCallback", "함수 저장", { kw: ["callback", "함수", "최적화", "hook"] }),
  pf("memo", "memo", "props가 같으면 다시 렌더링하지 않기", { kw: ["memo", "리렌더링", "최적화", "React.memo"] }),
  pf("use-transition", "useTransition", "급하지 않은 업데이트 미루기", { kw: ["transition", "startTransition", "로딩", "pending", "hook"] }),
  pf("use-deferred-value", "useDeferredValue", "값을 늦게 반영하기", { kw: ["deferred", "검색", "디바운스", "debounce", "hook"] }),

  r19("use", "use", "Promise, Context 읽기", { kw: ["use", "promise", "비동기", "data fetching", "react 19"] }),
  r19("use-action-state", "useActionState", "폼 결과와 대기 상태", { kw: ["action", "form", "폼", "제출", "pending", "react 19"] }),
  r19("use-optimistic", "useOptimistic", "응답 전에 화면 먼저 변경", { kw: ["optimistic", "낙관적 업데이트", "좋아요", "react 19"] }),
  r19("use-form-status", "useFormStatus", "부모 폼의 제출 상태", {
    note: "form 안의 자식 컴포넌트에서만 동작",
    kw: ["form", "폼", "submit", "pending", "react 19"],
    docs: `${DOM}hooks/useFormStatus`,
  }),
  r19("form-action", "<form action={fn}>", "함수로 폼 제출 처리", { type: "JSX 속성", kw: ["form action", "formdata", "submit", "폼 제출", "react 19"], docs: `${DOM}components/form` }),
  r19("ref-prop", "ref", "ref를 props로 받기", {
    type: "props",
    note: "19 전에는 forwardRef 필요",
    kw: ["forwardRef", "ref", "props", "react 19"],
    docs: BLOG_19,
  }),
  r19("context-provider", "<Context value={…}>", "Context 값 전달", {
    type: "JSX 문법",
    note: "19 전에는 Context.Provider",
    kw: ["provider", "context", "react 19"],
    docs: BLOG_19,
  }),
  r19("metadata", "<title> · <meta>", "문서 제목, 메타 태그", { type: "JSX 문법", kw: ["title", "meta", "head", "seo", "react 19"], docs: `${DOM}components/title` }),

  api("create-root", "createRoot", "앱 시작", { kw: ["render", "root", "시작", "main"], docs: `${DOM}client/createRoot` }),
  api("create-context", "createContext", "Context 만들기", { kw: ["context", "전역 상태"] }),
  api("fragment", "<>…</>", "태그 없이 묶기", {
    type: "JSX 문법",
    note: "key가 필요하면 `<Fragment key={id}>`",
    kw: ["fragment", "프래그먼트", "빈 태그", "wrapper"],
    docs: `${REF}Fragment`,
  }),
  api("lazy", "lazy", "필요할 때 컴포넌트 불러오기", { kw: ["lazy", "code splitting", "코드 분할", "dynamic import"] }),
  api("suspense", "<Suspense fallback={…}>", "불러오는 동안 보여 줄 화면", { type: "JSX 문법", kw: ["suspense", "로딩", "fallback", "스켈레톤"], docs: `${REF}Suspense` }),
  api("portal", "createPortal", "다른 DOM 위치에 렌더링", { kw: ["portal", "모달", "modal", "토스트", "z-index"], docs: `${DOM}createPortal` }),
  api("strict-mode", "<StrictMode>", "개발 중 문제 확인", {
    type: "JSX 문법",
    note: "개발 중에는 Effect가 두 번 실행됨",
    kw: ["strict", "두 번 실행", "두번 렌더링", "개발 모드"],
    docs: `${REF}StrictMode`,
  }),

  jsx("class-name", "className", "HTML의 class", { type: "JSX 속성", kw: ["class", "클래스"], docs: COMMON }),
  jsx("html-for", "htmlFor", "label의 for", {
    type: "JSX 속성",
    kw: ["for", "label", "레이블"],
    docs: COMMON,
  }),
  jsx("style", "style={{ }}", "인라인 스타일", { type: "JSX 속성", kw: ["style", "inline style", "인라인 스타일", "css"], docs: COMMON }),
  jsx("on-click", "onClick={fn}", "이벤트 연결", {
    type: "JSX 속성",
    note: "`handle()`이 아니라 `handle` 전달",
    kw: ["event", "이벤트", "click", "onchange", "핸들러"],
    docs: "https://react.dev/learn/responding-to-events",
  }),
  jsx("tab-index", "tabIndex", "HTML의 tabindex", { type: "JSX 속성", kw: ["tabindex", "aria", "data", "접근성"], docs: COMMON }),
  jsx("value", "value · defaultValue", "입력값", {
    type: "JSX 속성",
    note: "value에는 onChange 필요",
    kw: ["input", "controlled", "uncontrolled", "제어 컴포넌트", "입력"],
    docs: `${DOM}components/input`,
  }),
  jsx("key", "key", "목록 항목 구분", {
    type: "JSX 속성",
    note: "배열 index 대신 고유 id 사용",
    kw: ["key", "map", "목록", "리스트", "반복"],
    docs: "https://react.dev/learn/rendering-lists",
  }),
  jsx("and", "{cond && <A />}", "조건부 렌더링", {
    type: "JSX 문법",
    note: "0은 화면에 표시됨. `{count > 0 && …}` 사용",
    kw: ["조건", "if", "삼항", "conditional", "&&"],
    docs: "https://react.dev/learn/conditional-rendering",
  }),
  jsx("self-closing", "<img />", "빈 태그 닫기", { type: "JSX 문법", kw: ["self closing", "닫는 태그", "br", "input"], docs: "https://react.dev/learn/writing-markup-with-jsx" }),
  jsx("inner-html", "dangerouslySetInnerHTML", "HTML 문자열 넣기", {
    type: "JSX 속성",
    note: "사용자 입력에는 사용 금지 (XSS)",
    kw: ["innerHTML", "html 문자열", "xss", "에디터 내용"],
    docs: COMMON,
  }),
];
