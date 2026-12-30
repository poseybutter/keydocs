import type { Target } from "../../types/item";

/** note · tip은 한국어에 있으면 필수 */
export type EnText = {
  title: string;
  note?: string;
  tip?: string;
  /** 이름에 한국어가 섞인 항목만 */
  name?: string;
  /** 코드에 한국어가 섞인 항목만 */
  code?: string;
  preview?: string;
  overrides?: Partial<Record<Target, string>>;
};

export type EnTable = Record<string, EnText>;
