import type { CategoryId } from "../../types/item";
import type { EnTable } from "./types";
import { figmaEn } from "./figma";
import { devtoolsEn } from "./devtools";
import { excelEn } from "./excel";
import { powerpointEn } from "./powerpoint";
import { wordEn } from "./word";
import { hangulEn } from "./hangul";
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

export const EN_CATEGORIES: CategoryId[] = ["editor", "figma", "devtools", "excel", "powerpoint", "word", "hangul", "emmet", "swiper", "gsap", "lenis", "scss", "javascript", "jquery", "react"];

export const EN_ITEMS: EnTable = {
  ...editorEn,
  ...figmaEn,
  ...devtoolsEn,
  ...excelEn,
  ...powerpointEn,
  ...wordEn,
  ...hangulEn,
  ...emmetEn,
  ...swiperEn,
  ...gsapEn,
  ...lenisEn,
  ...scssEn,
  ...javascriptEn,
  ...jqueryEn,
  ...reactEn,
};

export const EN_GROUPS: Record<string, string> = {
  "기본 코드": "Starter code",
  "자동재생": "Autoplay",
  "트윈 옵션": "Tween options",
  "메서드": "Methods",
  "옵션": "Options",
  "메서드, 연동": "Methods and integration",
  "스크롤 제외": "Excluding elements",
  "설치, 설정": "Install and setup",
  "모듈": "Modules",
  "선택자": "Selectors",
  "믹스인, 함수": "Mixins and functions",
  "제어문": "Control flow",
  "값, 내장 모듈": "Values and built-in modules",
  "색": "Color",
  "도구, 빌드": "Tools and build",
  "찾기, 순회": "Selecting and traversing",
  "클래스, 속성, 내용": "Classes, attributes and content",
  "클래스, 속성": "Classes and attributes",
  "이벤트": "Events",
  "크기, 스크롤, 관찰": "Size, scroll and observers",
  "배열, 객체": "Arrays and objects",
  "비동기, 타이머": "Async and timers",
  "크기, 위치": "Size and position",
  "성능": "Performance",
  "컴포넌트, API": "Components and APIs",
  "레이아웃": "Layout",
  "동작": "Behavior",
  "페이지네이션, 화살표": "Pagination and navigation",
  "효과": "Effects",
  "메서드, 이벤트": "Methods and events",
  "설치": "Setup",
  "폼": "Forms",
  "CSS 기능": "CSS features",
  "Ajax, 설치": "Ajax and setup",
  "문법": "Syntax",
};

export const EN_TYPES: Record<string, string> = {
  "CSS 클래스": "CSS class",
  "HTML 속성": "HTML attribute",
  "JSX 속성": "JSX attribute",
  "JSX 문법": "JSX syntax",
};
