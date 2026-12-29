import { describe, expect, it } from "vitest";
import { allItems } from "../data";
import { EN_CATEGORIES, EN_GROUPS, EN_ITEMS } from "../data/en";
import type { Item } from "../types/item";
import { localizeItem } from "./localize";
import { codeParts } from "./richtext";

const HANGUL = /[가-힣]/;
const targets = allItems.filter((i) => EN_CATEGORIES.includes(i.category));
const overrideNotes = (i: Item) =>
  i.kind === "shortcut" ? Object.entries(i.overrides ?? {}).flatMap(([t, o]) => (o.note ? [[t, o.note] as const] : [])) : [];

/** 화면에 보이는 글 전부 (keywords는 검색용이라 제외) */
const shown = (i: Item) =>
  [
    i.title,
    i.note,
    i.tip,
    ...overrideNotes(i).map(([, n]) => n),
    ...(i.kind === "option" ? [i.name, i.type, i.default, i.group] : i.kind === "snippet" ? [i.code, i.preview, i.group] : []),
  ].filter((s): s is string => !!s);

describe("항목 설명 영어", () => {
  it("영어 화면에 한국어가 남지 않음", () => {
    const left = targets.flatMap((i) => shown(localizeItem(i, "en")).filter((s) => HANGUL.test(s)).map((s) => `${i.id}: ${s}`));
    expect(left).toEqual([]);
  });

  it("note · tip · 툴별 메모가 한국어와 짝이 맞음", () => {
    const shape = (i: Item) => [i.id, !!i.note, !!i.tip, overrideNotes(i).map(([t]) => t)];
    expect(targets.map((i) => shape(localizeItem(i, "en")))).toEqual(targets.map(shape));
    const extra = Object.entries(EN_ITEMS).flatMap(([id, en]) => {
      const item = allItems.find((i) => i.id === id);
      const known = item ? overrideNotes(item).map(([t]) => t as string) : [];
      return !item || Object.keys(en.overrides ?? {}).some((t) => !known.includes(t)) ? [id] : [];
    });
    expect(extra).toEqual([]);
  });

  it("[[키]]는 한국어와 똑같고, 코드로 보이는 이름은 한국어 원문에 있는 것만", () => {
    const keysOf = (s = "") => codeParts(s).flatMap((p) => (p.keys ? [p.text] : []));
    const wrong = targets.flatMap((ko) => {
      const en = localizeItem(ko, "en");
      // 코드 예시 속 한국어 자리 이름은 영어 이름으로
      const source = shown(ko).join("\n").replace("초기값", "initialState");
      const pairs = [
        [ko.note, en.note],
        [ko.tip, en.tip],
        ...overrideNotes(ko).map(([, n], i) => [n, overrideNotes(en)[i]?.[1]]),
      ];
      return pairs.flatMap(([k, e]) => [
        ...(keysOf(k).join() === keysOf(e).join() ? [] : [`${ko.id} 키: ${e}`]),
        ...codeParts(e ?? "").flatMap((p) => (p.code && !source.includes(p.text) ? [`${ko.id} 코드: ${p.text}`] : [])),
      ]);
    });
    expect(wrong).toEqual([]);
  });

  it("쓰는 소제목은 모두 번역", () => {
    const groups = new Set(targets.flatMap((i) => (i.kind !== "shortcut" && i.group && HANGUL.test(i.group) ? [i.group] : [])));
    expect([...groups].filter((g) => !EN_GROUPS[g])).toEqual([]);
    expect(Object.keys(EN_GROUPS).filter((g) => !groups.has(g))).toEqual([]);
  });

  it("한국어 화면은 원본 그대로, 번역 없는 항목은 영어 화면에서도 그대로", () => {
    expect(targets.every((i) => localizeItem(i, "ko") === i)).toBe(true);
    const excel = allItems.find((i) => i.category === "excel")!;
    expect(localizeItem(excel, "en")).toBe(excel);
  });
});
