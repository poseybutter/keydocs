import { describe, expect, it } from "vitest";
import { allItems } from "./index";
import { compareVersions, majorOf, parseRange } from "../lib/version";
import { SINCE as JQUERY_SINCE } from "./jquery";
import { SINCE as SCSS_SINCE } from "./scss";
import { SINCE as SWIPER_SINCE } from "./swiper";
import { SINCE as GSAP_SINCE } from "./gsap";
import { SINCE as LENIS_SINCE } from "./lenis";
import { SINCE as REACT_SINCE } from "./react";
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

/** 접두어 → 라이브러리 (스니펫 prefix는 라이브러리와 맞아야 함) */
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

  it("옵션은 library 필수 (javascript는 브라우저 내장이라 없음 · since도 없음)", () => {
    const wrong = allItems.filter(
      (i) => i.kind === "option" && (i.category === "javascript" ? !!i.library || i.since !== undefined : !i.library)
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

describe("since (처음 들어온 버전)", () => {
  const withSince = allItems.filter((i) => i.kind === "option" && i.since !== undefined);

  it("버전 꼴이고 지금 버전 범위 상한보다 낮아요", () => {
    const wrong = withSince.filter((i) => {
      if (i.kind !== "option" || !i.library) return true;
      const r = parseRange(i.library.versionRange);
      return !/^\d+(\.\d+){0,2}$/.test(i.since!) || !r || compareVersions(i.since!, r.max) >= 0;
    });
    expect(wrong.map((i) => i.id)).toEqual([]);
  });

  it("SINCE 표의 id가 전부 실제 항목이에요 (오타 방지)", () => {
    const ids = new Set(allItems.map((i) => i.id));
    const missing = [
      ...Object.keys(JQUERY_SINCE).map((k) => `jquery-${k}`),
      ...Object.keys(SCSS_SINCE).map((k) => `scss-${k}`),
      ...Object.keys(SWIPER_SINCE).map((k) => `swiper-${k}`),
      ...Object.keys(GSAP_SINCE).map((k) => `gsap-${k}`),
      ...Object.keys(LENIS_SINCE).map((k) => `lenis-${k}`),
      ...Object.keys(REACT_SINCE).map((k) => `react-${k}`),
    ].filter((id) => !ids.has(id));
    expect(missing).toEqual([]);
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
