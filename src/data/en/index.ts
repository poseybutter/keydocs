// 항목 설명의 영어. id로 짝을 맞추고, 화면에 나가기 직전에 lib/localize.ts가 끼워요.
// 아직 없는 카테고리(업무 툴 단축키)는 한국어 그대로
import type { CategoryId } from "../../types/item";
import type { EnTable } from "./types";
import { editorEn } from "./editor";
import { emmetEn } from "./emmet";
import { gsapEn } from "./gsap";
import { javascriptEn } from "./javascript";
import { jqueryEn } from "./jquery";
import { lenisEn } from "./lenis";
import { reactEn } from "./react";
import { scssEn } from "./scss";
import { swiperEn } from "./swiper";

export type { EnText } from "./types";

/** 영어를 다 채운 카테고리. 여기 있으면 항목마다 번역이 있어야 테스트 통과 */
export const EN_CATEGORIES: CategoryId[] = ["editor", "emmet", "swiper", "gsap", "lenis", "scss", "javascript", "jquery", "react"];

export const EN_ITEMS: EnTable = {
  ...editorEn,
  ...emmetEn,
  ...swiperEn,
  ...gsapEn,
  ...lenisEn,
  ...scssEn,
  ...javascriptEn,
  ...jqueryEn,
  ...reactEn,
};

/** 카테고리 안 소제목 */
export const EN_GROUPS: Record<string, string> = {
  "뼈대 코드": "Starter code",
  기본: "Basics",
  "자동재생 · autoplay": "Autoplay",
  "페이지네이션 · 내비게이션": "Pagination · Navigation",
  "기능 · 이벤트": "Features · Events",
  "트윈 옵션": "Tween options",
  메서드: "Methods",
  옵션: "Options",
  "메서드 · 연동": "Methods · Integration",
  "스크롤 막기 · 예외": "Scroll lock · Exceptions",
  "설치 · 설정": "Install · Setup",
  모듈: "Modules",
  선택자: "Selectors",
  "믹스인 · 함수": "Mixins · Functions",
  제어문: "Control flow",
  "값 · 내장 모듈": "Values · Built-in modules",
  "색 · CSS Color 4": "Color · CSS Color 4",
  "최신 CSS랑 같이 쓰기": "With modern CSS",
  "도구 · 빌드": "Tools · Build",
  "찾기 · 순회": "Finding · Traversing",
  "클래스 · 속성 · 내용": "Classes · Attributes · Content",
  "클래스 · 속성": "Classes · Attributes",
  이벤트: "Events",
  "크기 · 스크롤 · 관찰": "Size · Scroll · Observers",
  "배열 · 객체": "Arrays · Objects",
  "비동기 · 타이머": "Async · Timers",
  효과: "Effects",
  "크기 · 위치": "Size · Position",
  "모던 JS랑 같이 쓰기": "With modern JS",
  "상태 · 기본 Hooks": "State · Basic Hooks",
  성능: "Performance",
  "React 19 새 기능": "New in React 19",
  "컴포넌트 · API": "Components · API",
  "JSX (HTML이랑 다른 점)": "JSX (differences from HTML)",
};

/** 옵션 타입 칸에 쓴 한국어 */
export const EN_TYPES: Record<string, string> = {
  "CSS 클래스": "CSS class",
  "HTML 속성": "HTML attribute",
  "JSX 속성": "JSX attribute",
  "JSX 문법": "JSX syntax",
};
