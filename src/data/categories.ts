import type { Category, CategoryId } from "../types/item";

export const categories: Category[] = [
  { id: "editor", type: "shortcut", label: "에디터", desc: "VS Code · Cursor · IntelliJ (VS Code 키맵 · 기본 키맵)", en: { label: "Editor", desc: "VS Code · Cursor · IntelliJ (VS Code keymap · default keymap)" } },
  { id: "figma", type: "shortcut", label: "Figma", desc: "시안 볼 때 자주 쓰는 것", en: { desc: "What you use when reviewing designs" } },
  { id: "devtools", type: "shortcut", label: "DevTools", desc: "Chrome 개발자 도구", en: { desc: "Chrome Developer Tools" } },
  { id: "excel", type: "shortcut", label: "Excel", desc: "Microsoft 365 기준", en: { desc: "Based on Microsoft 365" } },
  { id: "powerpoint", type: "shortcut", label: "PowerPoint", desc: "Microsoft 365 기준", en: { desc: "Based on Microsoft 365" } },
  { id: "word", type: "shortcut", label: "Word", desc: "Microsoft 365 기준", en: { desc: "Based on Microsoft 365" } },
  { id: "hangul", type: "shortcut", label: "한글", desc: "한컴오피스 한글 · Mac은 2014 for Mac 기준", en: { label: "Hangul", desc: "Hancom Office Hangul · Mac keys from Hangul 2014 for Mac" } },
  { id: "swiper", type: "option", label: "Swiper", desc: "v14 기준 자주 쓰는 옵션", en: { desc: "Common options for v14" } },
  { id: "gsap", type: "option", label: "GSAP", desc: "GSAP 3 · ScrollTrigger 옵션", en: { desc: "GSAP 3 · ScrollTrigger options" } },
  { id: "lenis", type: "option", label: "Lenis", desc: "v1 기준 스무스 스크롤 (GSAP과 별개 라이브러리)", en: { desc: "Smooth scroll for v1 (separate from GSAP)" } },
  { id: "javascript", type: "option", label: "JavaScript", desc: "브라우저 DOM · 이벤트 · 배열 자주 쓰는 API", en: { desc: "Common DOM, event and array APIs" } },
  { id: "jquery", type: "option", label: "jQuery", desc: "v3.7 기준 자주 쓰는 메서드", en: { desc: "Common methods for v3.7" } },
  { id: "react", type: "option", label: "React", desc: "React 19 Hooks · JSX 문법", en: { desc: "React 19 hooks · JSX syntax" } },
  { id: "scss", type: "option", label: "SCSS", desc: "Dart Sass 문법 · 용어 + 자주 쓰는 믹스인", en: { desc: "Dart Sass syntax · terms + common mixins" } },
  { id: "emmet", type: "snippet", label: "Emmet", desc: "약어 → 마크업", en: { desc: "Abbreviation → markup" } },
];

/** 검색용 이름: 한국어 + 영어 둘 다 (어느 언어 화면에서든 "에디터" · "editor"로 찾게) */
export const categoryLabel = (id: CategoryId) => {
  const c = categories.find((c) => c.id === id);
  return c ? `${c.label} ${c.en?.label ?? ""}` : id;
};

export const categoryType = (id: CategoryId) =>
  categories.find((c) => c.id === id)?.type ?? "snippet";
