import type { OptionItem } from "../types/item";

const REF = "https://react.dev/reference/react/";
const DOM = "https://react.dev/reference/react-dom/";
const COMMON = `${DOM}components/common`;
const BLOG_19 = "https://react.dev/blog/2024/12/05/react-19";

type Opt = { type?: string; note?: string; tip?: string; kw?: string[]; docs?: string };
/**
 * 처음 들어온 버전. facebook/react CHANGELOG.md의 "Add ~" · "New ~" 기준 (2026-12-07 확인).
 * JSX 속성(className, key …)처럼 처음부터 있던 건 비움
 */
export const SINCE: Record<string, string> = {
  portal: "16.0.0",
  fragment: "16.2.0", // Fragment named export
  "strict-mode": "16.3.0",
  "create-context": "16.3.0", // "new officially supported context API"
  memo: "16.6.0",
  lazy: "16.6.0",
  suspense: "16.6.0", // unstable_Placeholder → Suspense
  // 16.8.0 "Add Hooks"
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
  tip: o.tip,
  keywords: ["react", "리액트", ...(o.kw ?? [])],
  group,
  library: { name: "react", versionRange: ">=19 <20" },
  // 따로 안 주면 Hook·API 이름 그대로 react.dev 레퍼런스 주소
  docsUrl: o.docs ?? `${REF}${name}`,
});

const st = make("상태 · 기본 Hooks");
const ef = make("Effect");
const pf = make("성능");
const r19 = make("React 19 새 기능");
const api = make("컴포넌트 · API");
const jsx = make("JSX (HTML이랑 다른 점)");

export const react: OptionItem[] = [
  st("use-state", "useState", "컴포넌트 상태 만들기", {
    note: "setCount((prev) => prev + 1)처럼 함수로 넘기면 최신 값 기준으로 바뀜",
    tip: "객체·배열은 직접 고치지 말고 `{ ...prev, a: 1 }`처럼 새로 만들어 넘기기. 그대로 고치면 화면이 안 바뀜",
    kw: ["state", "상태", "hook", "훅"],
  }),
  st("use-reducer", "useReducer", "상태 바뀌는 규칙을 한곳에 모으기", {
    note: "상태 여러 개가 엮여서 같이 바뀔 때 useState 대신",
    kw: ["reducer", "dispatch", "상태 관리", "hook"],
  }),
  st("use-ref", "useRef", "다시 그려도 유지되는 값 · DOM 참조", {
    note: "ref.current를 바꿔도 다시 렌더링 안 됨. DOM은 `<div ref={ref}>`로 연결",
    tip: "Swiper·GSAP처럼 DOM 요소가 필요한 라이브러리에 넘길 때 사용",
    kw: ["ref", "dom", "참조", "querySelector", "hook"],
  }),
  st("use-context", "useContext", "Context 값 꺼내기", {
    note: "props를 여러 단계 내려보내기(prop drilling) 싫을 때. React 19부터는 use(Context)도 가능",
    kw: ["context", "전역", "prop drilling", "hook"],
  }),
  st("use-id", "useId", "고유 id 만들기", {
    note: "label의 htmlFor와 input id, aria-describedby 연결용. 목록 `key`로는 쓰지 않기",
    tip: "레이블 연결(KWCAG 2.2 레이블 제공)을 컴포넌트 여러 개에서 id 안 겹치게 할 때",
    kw: ["id", "label", "접근성", "aria", "hook"],
  }),

  ef("use-effect", "useEffect", "그린 뒤에 실행 (구독 · 타이머 · 외부 라이브러리)", {
    note: "두 번째 인자: 빈 배열이면 처음 한 번, 값이 있으면 그 값이 바뀔 때마다. return 함수로 정리(cleanup)",
    tip: "Swiper·GSAP 인스턴스는 여기서 만들고 return에서 destroy()·kill(). 개발 모드 StrictMode에서는 일부러 두 번 실행돼서 정리를 안 하면 두 개가 생김",
    kw: ["effect", "마운트", "mount", "cleanup", "정리", "의존성 배열", "hook"],
  }),
  ef("use-layout-effect", "useLayoutEffect", "화면에 그리기 전에 실행", {
    note: "DOM 크기를 재서 바로 위치를 고칠 때만(깜빡임 방지). 대부분은 useEffect로 충분",
    kw: ["layout", "깜빡임", "크기 측정", "hook"],
  }),

  pf("use-memo", "useMemo", "계산 결과 기억하기", {
    note: "무거운 계산일 때만. 의존성 배열 값이 바뀔 때만 다시 계산",
    kw: ["memo", "메모이제이션", "캐시", "최적화", "hook"],
  }),
  pf("use-callback", "useCallback", "함수 기억하기", {
    note: "memo로 감싼 자식에 함수를 넘길 때 의미 있음. 그 밖에는 대부분 필요 없음",
    kw: ["callback", "함수", "최적화", "hook"],
  }),
  pf("memo", "memo", "props가 같으면 다시 그리지 않기", {
    note: "`memo(Component)`로 감싸기. 객체·함수 props는 매번 새로 만들어지면 소용없음",
    kw: ["memo", "리렌더링", "최적화", "React.memo"],
  }),
  pf("use-transition", "useTransition", "급하지 않은 업데이트 뒤로 미루기", {
    note: "isPending으로 로딩 표시. 탭 전환처럼 무거운 화면을 바꾸는 동안에도 입력은 바로 반응",
    kw: ["transition", "startTransition", "로딩", "pending", "hook"],
  }),
  pf("use-deferred-value", "useDeferredValue", "값을 한 박자 늦게 반영하기", {
    note: "검색어로 큰 목록을 거를 때 입력이 버벅이지 않게",
    kw: ["deferred", "검색", "디바운스", "debounce", "hook"],
  }),

  r19("use", "use", "Promise · Context 읽기", {
    note: "조건문·반복문 안에서도 부를 수 있음 (다른 Hook과 다른 점). Promise면 Suspense와 같이",
    kw: ["use", "promise", "비동기", "data fetching", "react 19"],
  }),
  r19("use-action-state", "useActionState", "폼 제출 결과 · 대기 상태 관리", {
    note: "`const [state, formAction, isPending] = useActionState(fn, 초기값)`",
    kw: ["action", "form", "폼", "제출", "pending", "react 19"],
  }),
  r19("use-optimistic", "useOptimistic", "응답 오기 전에 화면 먼저 바꾸기", {
    note: "좋아요·댓글처럼 실패할 일이 적은 것에. 실패하면 원래 값으로 돌아감",
    kw: ["optimistic", "낙관적 업데이트", "좋아요", "react 19"],
  }),
  r19("use-form-status", "useFormStatus", "부모 form이 제출 중인지 알기", {
    note: "react-dom에서 가져옴. form 안쪽 자식 컴포넌트에서만 동작 (제출 버튼 비활성화 등)",
    kw: ["form", "폼", "submit", "pending", "react 19"],
    docs: `${DOM}hooks/useFormStatus`,
  }),
  r19("form-action", "<form action={fn}>", "폼 제출을 함수로 처리", {
    type: "JSX 속성",
    note: "함수가 FormData를 받음. 성공하면 비제어 입력은 자동으로 비워짐",
    kw: ["form action", "formdata", "submit", "폼 제출", "react 19"],
    docs: `${DOM}components/form`,
  }),
  r19("ref-prop", "ref", "함수 컴포넌트가 ref를 props로 받기", {
    type: "props",
    note: "React 19부터 forwardRef 없이 `function Input({ ref })`처럼 바로 받음",
    kw: ["forwardRef", "ref", "props", "react 19"],
    docs: BLOG_19,
  }),
  r19("context-provider", "<Context value={…}>", "Provider 없이 Context로 바로 감싸기", {
    type: "JSX 문법",
    note: "`<ThemeContext value=\"dark\">`처럼 사용. `.Provider`는 앞으로 지원 중단 예정",
    kw: ["provider", "context", "react 19"],
    docs: BLOG_19,
  }),
  r19("metadata", "<title> · <meta>", "컴포넌트 안에서 문서 제목 · 메타 넣기", {
    type: "JSX 문법",
    note: "어느 컴포넌트에 써도 head로 올라감",
    kw: ["title", "meta", "head", "seo", "react 19"],
    docs: `${DOM}components/title`,
  }),

  api("create-root", "createRoot", "앱 시작 (화면에 붙이기)", {
    note: "react-dom/client에서 가져옴. `createRoot(el).render(<App />)`",
    kw: ["render", "root", "시작", "main"],
    docs: `${DOM}client/createRoot`,
  }),
  api("create-context", "createContext", "Context 만들기", {
    note: "컴포넌트 밖(파일 맨 위)에서 만들기",
    kw: ["context", "전역 상태"],
  }),
  api("fragment", "<>…</>", "감싸는 태그 없이 묶기 (Fragment)", {
    type: "JSX 문법",
    note: "`key`가 필요하면 `<Fragment key={id}>`로",
    kw: ["fragment", "프래그먼트", "빈 태그", "wrapper"],
    docs: `${REF}Fragment`,
  }),
  api("lazy", "lazy", "컴포넌트를 필요할 때 불러오기", {
    note: "`lazy(() => import(\"./Page\"))` + Suspense로 감싸기. 번들 나누기(code splitting)",
    kw: ["lazy", "code splitting", "코드 분할", "dynamic import"],
  }),
  api("suspense", "<Suspense fallback={…}>", "불러오는 동안 대신 보여줄 화면", {
    type: "JSX 문법",
    note: "lazy 컴포넌트나 use(Promise)가 끝날 때까지 fallback을 보여줌",
    kw: ["suspense", "로딩", "fallback", "스켈레톤"],
    docs: `${REF}Suspense`,
  }),
  api("portal", "createPortal", "다른 DOM 위치에 그리기 (모달 · 토스트)", {
    note: "react-dom에서 가져옴. `createPortal(children, document.body)`. 이벤트는 React 트리 기준으로 올라감",
    tip: "부모에 overflow: hidden이나 z-index 문제가 있어서 모달이 잘리거나 가려질 때",
    kw: ["portal", "모달", "modal", "토스트", "z-index"],
    docs: `${DOM}createPortal`,
  }),
  api("strict-mode", "<StrictMode>", "개발 모드에서 실수 찾기", {
    type: "JSX 문법",
    note: "개발 중에만 컴포넌트·Effect를 일부러 두 번 실행해서 정리(cleanup) 빠진 곳을 드러냄. 배포 빌드에는 영향 없음",
    kw: ["strict", "두 번 실행", "두번 렌더링", "개발 모드"],
    docs: `${REF}StrictMode`,
  }),

  jsx("class-name", "className", "class 대신", {
    type: "JSX 속성",
    note: "class는 JS 예약어라서",
    kw: ["class", "클래스"],
    docs: COMMON,
  }),
  jsx("html-for", "htmlFor", "label의 for 대신", {
    type: "JSX 속성",
    kw: ["for", "label", "레이블"],
    docs: COMMON,
  }),
  jsx("style", "style={{ }}", "인라인 스타일은 객체로", {
    type: "JSX 속성",
    note: "속성 이름은 camelCase(backgroundColor). 숫자만 쓰면 px가 붙음 (opacity·zIndex처럼 단위 없는 속성은 제외)",
    kw: ["style", "inline style", "인라인 스타일", "css"],
    docs: COMMON,
  }),
  jsx("on-click", "onClick={fn}", "이벤트는 camelCase + 함수 그대로 넘기기", {
    type: "JSX 속성",
    note: "`onClick={handle}`은 O, `onClick={handle()}`은 X (그릴 때 바로 실행됨). 인자가 필요하면 `onClick={() => handle(id)}`",
    kw: ["event", "이벤트", "click", "onchange", "핸들러"],
    docs: "https://react.dev/learn/responding-to-events",
  }),
  jsx("tab-index", "tabIndex", "tabindex 대신", {
    type: "JSX 속성",
    note: "aria-*와 data-*는 HTML처럼 하이픈 그대로 (aria-label, data-id)",
    kw: ["tabindex", "aria", "data", "접근성"],
    docs: COMMON,
  }),
  jsx("value", "value · defaultValue", "제어 / 비제어 입력", {
    type: "JSX 속성",
    note: "value를 쓰면 onChange도 같이 (안 그러면 입력이 안 됨). 처음 값만 주려면 defaultValue, 체크박스는 checked · defaultChecked",
    kw: ["input", "controlled", "uncontrolled", "제어 컴포넌트", "입력"],
    docs: `${DOM}components/input`,
  }),
  jsx("key", "key", "목록 항목 구분", {
    type: "JSX 속성",
    note: "배열 index 말고 고유 id로. 순서가 바뀌면 상태가 엉뚱한 항목에 붙음",
    kw: ["key", "map", "목록", "리스트", "반복"],
    docs: "https://react.dev/learn/rendering-lists",
  }),
  jsx("and", "{cond && <A />}", "조건부 렌더링", {
    type: "JSX 문법",
    note: "cond가 숫자 0이면 화면에 0이 찍힘. `{count > 0 && …}`처럼 boolean으로 만들기",
    kw: ["조건", "if", "삼항", "conditional", "&&"],
    docs: "https://react.dev/learn/conditional-rendering",
  }),
  jsx("self-closing", "<img />", "빈 태그는 꼭 닫기", {
    type: "JSX 문법",
    note: "`<br />`, `<input />`도 마찬가지",
    kw: ["self closing", "닫는 태그", "br", "input"],
    docs: "https://react.dev/learn/writing-markup-with-jsx",
  }),
  jsx("inner-html", "dangerouslySetInnerHTML", "HTML 문자열 그대로 넣기", {
    type: "JSX 속성",
    note: "`{{ __html: html }}` 형태. XSS 위험이라 믿을 수 있는 내용만 (아니면 DOMPurify 같은 걸로 거른 뒤)",
    kw: ["innerHTML", "html 문자열", "xss", "에디터 내용"],
    docs: COMMON,
  }),
];
