import type { Category, CategoryId } from "../types/item";

export const categories: Category[] = [
  { id: "editor", type: "shortcut", label: "에디터", desc: "VS Code, Cursor, IntelliJ", en: { label: "Editor", desc: "VS Code, Cursor, IntelliJ" } },
  { id: "figma", type: "shortcut", label: "Figma", desc: "디자인 도구", en: { desc: "Design tool" } },
  { id: "devtools", type: "shortcut", label: "DevTools", desc: "Chrome 개발자 도구", en: { desc: "Chrome Developer Tools" } },
  { id: "excel", type: "shortcut", label: "Excel", desc: "Microsoft 365", en: { desc: "Microsoft 365" } },
  { id: "powerpoint", type: "shortcut", label: "PowerPoint", desc: "Microsoft 365", en: { desc: "Microsoft 365" } },
  { id: "word", type: "shortcut", label: "Word", desc: "Microsoft 365", en: { desc: "Microsoft 365" } },
  { id: "hangul", type: "shortcut", label: "한글", desc: "한컴오피스", en: { label: "Hangul", desc: "Hancom Office" } },
  { id: "swiper", type: "option", label: "Swiper", desc: "슬라이더 (v14)", en: { desc: "Slider (v14)" } },
  { id: "gsap", type: "option", label: "GSAP", desc: "애니메이션 (v3)", en: { desc: "Animation (v3)" } },
  { id: "lenis", type: "option", label: "Lenis", desc: "부드러운 스크롤 (v1)", en: { desc: "Smooth scrolling (v1)" } },
  { id: "javascript", type: "option", label: "JavaScript", desc: "브라우저 API", en: { desc: "Browser APIs" } },
  { id: "jquery", type: "option", label: "jQuery", desc: "v3.7", en: { desc: "v3.7" } },
  { id: "react", type: "option", label: "React", desc: "v19", en: { desc: "v19" } },
  { id: "scss", type: "option", label: "SCSS", desc: "Dart Sass", en: { desc: "Dart Sass" } },
  { id: "emmet", type: "snippet", label: "Emmet", desc: "HTML, CSS 약어", en: { desc: "HTML and CSS abbreviations" } },
];

export const categoryLabel = (id: CategoryId) => {
  const c = categories.find((c) => c.id === id);
  return c ? `${c.label} ${c.en?.label ?? ""}` : id;
};

export const categoryType = (id: CategoryId) =>
  categories.find((c) => c.id === id)?.type ?? "snippet";
