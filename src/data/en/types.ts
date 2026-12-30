import type { Target } from "../../types/item";

export type EnText = {
  title: string;
  note?: string;
  tip?: string;
  name?: string;
  code?: string;
  preview?: string;
  overrides?: Partial<Record<Target, string>>;
};

export type EnTable = Record<string, EnText>;
