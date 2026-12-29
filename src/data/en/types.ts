import type { Target } from "../../types/item";

/** 항목 하나의 영어. note · tip은 한국어에 있으면 꼭 있어야 해요 (en.test.ts가 검사) */
export type EnText = {
  title: string;
  note?: string;
  tip?: string;
  /** 이름에 한국어가 섞인 것만: @use "파일" as 이름 */
  name?: string;
  /** 코드에 한국어가 섞인 것만 */
  code?: string;
  preview?: string;
  /** 툴마다 다른 메모 (ShortcutItem.overrides의 note) */
  overrides?: Partial<Record<Target, string>>;
};

export type EnTable = Record<string, EnText>;
