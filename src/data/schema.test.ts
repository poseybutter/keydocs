import { describe, expect, it } from "vitest";
import { allItems } from "./index";
import { compareVersions, majorOf, parseRange } from "../lib/version";
import type { Item, Library, LibraryRef, SnippetItem } from "../types/item";

// 데이터 스키마 검사. 다른 입구(VS Code 확장, MCP)가 같은 JSON을 읽어서 여기서 막아요
const snippets = allItems.filter((i): i is SnippetItem => i.kind === "snippet");
const withLib = allItems.filter((i): i is Item & { library: LibraryRef } => "library" in i && !!i.library);

const isHttps = (s: string) => {
  try {
    return new URL(s).protocol === "https:";
  } catch {
    return false;
  }
};

/** 접두어 → 라이브러리 (docs/ROADMAP.md 접두어 규칙) */
const PREFIX: Record<string, Library> = { sw: "swiper", gs: "gsap", ln: "lenis", mx: "sass", jq: "jquery" };

describe("데이터 스키마", () => {
  it("JSON으로 바꿔도 그대로예요 (함수·순환 참조 없음)", () => {
    expect(JSON.parse(JSON.stringify(allItems))).toEqual(allItems);
  });

  it("note·tip에 '확인 필요'가 있으면 verified: false, 아니면 true", () => {
    const wrong = allItems.filter((i) => /확인 필요/.test(`${i.note ?? ""} ${i.tip ?? ""}`) === i.verified);
    expect(wrong.map((i) => i.id)).toEqual([]);
  });

  it("verifiedAt은 verified: true일 때만, 실제 있는 날짜 YYYY-MM-DD", () => {
    const wrong = allItems.filter(
      (i) =>
        i.verifiedAt !== undefined &&
        (!i.verified || !/^\d{4}-\d{2}-\d{2}$/.test(i.verifiedAt) || new Date(i.verifiedAt).toISOString().slice(0, 10) !== i.verifiedAt)
    );
    expect(wrong.map((i) => i.id)).toEqual([]);
  });

  it("docsUrl · source는 https 주소", () => {
    const wrong = allItems.filter(
      (i) => ("docsUrl" in i && i.docsUrl !== undefined && !isHttps(i.docsUrl)) || (i.source !== undefined && !isHttps(i.source))
    );
    expect(wrong.map((i) => i.id)).toEqual([]);
  });

  it("versionRange는 \">=14 <15\" 꼴이고 하한 < 상한", () => {
    const wrong = withLib.filter((i) => {
      const r = parseRange(i.library.versionRange);
      return !r || compareVersions(r.min, r.max) >= 0;
    });
    expect(wrong.map((i) => i.id)).toEqual([]);
  });

  it("라이브러리마다 버전은 하나만 (한 버전만 관리)", () => {
    const byLib = new Map<string, Set<string>>();
    for (const i of withLib) {
      const { name, versionRange } = i.library;
      byLib.set(name, (byLib.get(name) ?? new Set()).add(versionRange));
    }
    const mixed = [...byLib].filter(([, v]) => v.size > 1).map(([n, v]) => `${n}: ${[...v].join(", ")}`);
    expect(mixed).toEqual([]);
  });
});

describe("스니펫 접두어", () => {
  it("접두어가 겹치지 않아요", () => {
    const prefixes = snippets.flatMap((s) => (s.prefix ? [s.prefix] : []));
    expect(prefixes.filter((p, i) => prefixes.indexOf(p) !== i)).toEqual([]);
  });

  it("접두어는 sw- gs- ln- mx- jq- 중 하나이고 라이브러리와 맞아요", () => {
    const wrong = snippets.filter((s) => {
      if (!s.prefix) return false;
      const m = /^([a-z]+)-[a-z0-9-]+$/.exec(s.prefix);
      return !m || !PREFIX[m[1]] || PREFIX[m[1]] !== s.library?.name;
    });
    expect(wrong.map((s) => s.id)).toEqual([]);
  });

  it("Emmet 말고 스니펫은 전부 접두어 + 버전이 있어요", () => {
    const missing = snippets.filter((s) => s.category !== "emmet" && (!s.prefix || !s.library));
    expect(missing.map((s) => s.id)).toEqual([]);
  });

  it("Emmet은 에디터 내장이라 접두어 없음", () => {
    expect(snippets.filter((s) => s.category === "emmet" && s.prefix).map((s) => s.id)).toEqual([]);
  });

  it("replaces는 지금보다 이전 메이저 버전 범위", () => {
    const wrong = snippets.filter((s) =>
      (s.replaces ?? []).some((r) => !parseRange(r.versionRange) || !s.library || majorOf(r.versionRange) >= majorOf(s.library.versionRange))
    );
    expect(wrong.map((s) => s.id)).toEqual([]);
  });
});
