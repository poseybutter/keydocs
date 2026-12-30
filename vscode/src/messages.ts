// CLI · 훅은 기본값 ko
export type DiagLang = "ko" | "en";

let lang: DiagLang = "ko";

export const setDiagLang = (next: DiagLang) => {
  lang = next;
};
export const diagLang = () => lang;
export const isEnglish = () => lang === "en";

export const tr = (ko: string, en: string): string => (lang === "en" ? en : ko);
