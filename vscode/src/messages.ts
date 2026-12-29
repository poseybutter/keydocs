// 진단 문구 언어. 확장은 VS Code 표시 언어로 정하고(extension.ts), CLI · 훅은 기본값(ko) 그대로
export type DiagLang = "ko" | "en";

let lang: DiagLang = "ko";

export const setDiagLang = (next: DiagLang) => {
  lang = next;
};
export const diagLang = () => lang;
export const isEnglish = () => lang === "en";

/** 지금 언어 쪽 글자 */
export const tr = (ko: string, en: string): string => (lang === "en" ? en : ko);
