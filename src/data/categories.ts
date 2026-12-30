import type { Category, CategoryId } from "../types/item";

export const categories: Category[] = [
  { id: "editor", type: "shortcut", label: "에디터", en: "Editor" },
  { id: "figma", type: "shortcut", label: "Figma" },
  { id: "devtools", type: "shortcut", label: "DevTools" },
  { id: "excel", type: "shortcut", label: "Excel" },
  { id: "powerpoint", type: "shortcut", label: "PowerPoint" },
  { id: "word", type: "shortcut", label: "Word" },
  { id: "hangul", type: "shortcut", label: "한글", en: "Hangul (HWP)" },
  { id: "swiper", type: "option", label: "Swiper" },
  { id: "gsap", type: "option", label: "GSAP" },
  { id: "lenis", type: "option", label: "Lenis" },
  { id: "javascript", type: "option", label: "JavaScript" },
  { id: "jquery", type: "option", label: "jQuery" },
  { id: "react", type: "option", label: "React" },
  { id: "scss", type: "option", label: "SCSS" },
  { id: "emmet", type: "snippet", label: "Emmet" },
];

export const categoryLabel = (id: CategoryId) => {
  const c = categories.find((c) => c.id === id);
  return c ? `${c.label} ${c.en ?? ""}` : id;
};

export const categoryType = (id: CategoryId) =>
  categories.find((c) => c.id === id)?.type ?? "snippet";
