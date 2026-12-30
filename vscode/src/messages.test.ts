import { afterEach, describe, expect, it } from "vitest";
import { legacyRules } from "../../src/data/legacy";
import { LEGACY_EN } from "../../src/data/legacy-en";
import { a11yFindings } from "./a11y";
import { builtinTypes, withBuiltinTypes } from "./builtin";
import { parseConfig } from "./config";
import { lint } from "./lint";
import { setDiagLang } from "./messages";
import { entryDocs, itemTitle } from "./complete";
import { OPTION_SCOPES, optionAt } from "./options";
import { findPicks } from "./pick";

const HANGUL = /[ㄱ-ㅎㅏ-ㅣ가-힣]/;

afterEach(() => setDiagLang("ko"));

describe("영어 진단 문구", () => {
  it("모든 옛 문법 규칙에 영어가 있고, 남는 항목 없음", () => {
    expect(Object.keys(LEGACY_EN).sort()).toEqual(legacyRules.map((r) => r.id).sort());
    for (const [id, text] of Object.entries(LEGACY_EN)) expect(text, id).not.toMatch(HANGUL);
  });

  it("영어로 바꾸면 메시지 · 빠른 수정 제목에 한글 없음", () => {
    setDiagLang("en");
    const env = withBuiltinTypes({ lang: "js" as const, installed: { swiper: "8.0.0", jquery: "3.7.1" } });
    const code = 'new Swiper(".s", { sslidesPerView: 1, lazy: true, autoplay: { delay: 1 } }); $(".a").bind("click", f); $(".b").slick({ autoplay: true });';
    const found = [...lint(code, env), ...a11yFindings(code), ...a11yFindings('<video autoplay muted></video>')];
    expect(found.length).toBeGreaterThan(4);
    for (const f of found) {
      expect(f.message).not.toMatch(HANGUL);
      if (f.fix) expect(f.fix.title).not.toMatch(HANGUL);
    }
    for (const version of [undefined, "8.0.0"]) expect(builtinTypes("swiper", version)!.label).not.toMatch(HANGUL);
    const errors = parseConfig({ x: 1, baseline: { a: "1", swiper: "x" }, rules: { nope: "off", typo: "x" } }).errors;
    expect(errors).toHaveLength(5);
    for (const e of errors) expect(e).not.toMatch(HANGUL);
  });
});

describe("영어 Hover", () => {
  it("모든 옵션 설명에 한글 없음", () => {
    setDiagLang("en");
    for (const entries of OPTION_SCOPES.values()) for (const e of entries) expect(entryDocs(e, "win"), e.item.id).not.toMatch(HANGUL);
  });
});

describe("항목 설명 언어: Hover · 자동완성 · 검색 선택창", () => {
  const delay = () => optionAt('import Swiper from "swiper";\nnew Swiper(".a", { autoplay: { ', "delay")!;

  it("Hover: 영어면 설명 · 기본값 · 문서 링크 모두 영어", () => {
    setDiagLang("en");
    const docs = entryDocs(delay(), "win");
    expect(docs).toContain("**Delay between slides (ms)**");
    expect(docs).toContain("Default `3000`");
    expect(docs).toContain("[Official docs](");
    expect(docs).not.toMatch(/[가-힣]/);
    expect(itemTitle(delay().item)).toBe("Delay between slides (ms)");
    setDiagLang("ko");
    expect(entryDocs(delay(), "win")).toContain("**자동재생 간격(ms)**");
  });

  it("선택창: 언어를 바꾸면 바로 바뀌고, 한국어 검색어도 계속 찾음", () => {
    setDiagLang("en");
    const pick = (q: string) => findPicks(q, "win", { languageId: "javascript" })[0];
    expect(pick("autoplay.delay")).toMatchObject({ label: "autoplay.delay", description: "Delay between slides (ms)" });
    expect(pick("autoplay.delay").detail).toContain("Default 3000");
    expect(pick("duplicate line").label).toBe("Duplicate line");
    expect(pick("줄 복제").label).toBe("Duplicate line");
    setDiagLang("ko");
    expect(pick("autoplay.delay").description).toBe("자동재생 간격(ms)");
  });

  it("검색창 예시 단어는 모두 결과가 있음", () => {
    const examples = { ko: ["자동재생", "간격", "줄 복제"], en: ["autoplay", "gap", "stagger", "duplicate line"] };
    const empty = (Object.keys(examples) as ("ko" | "en")[]).flatMap((lang) => {
      setDiagLang(lang);
      return examples[lang].filter((q) => findPicks(q, "win").length === 0);
    });
    expect(empty).toEqual([]);
  });

  it("넣는 코드는 언어와 상관없이 같음 (Emmet 예시 글자만 다름)", () => {
    const actions = (lang: "ko" | "en") => {
      setDiagLang(lang);
      const picks = findPicks("", "win").filter((p) => p.action.type !== "info" && p.id !== "emmet-text");
      return new Map(picks.map((p) => [p.id, p.action]));
    };
    expect(actions("en")).toEqual(actions("ko"));
  });
});

describe("예시 단어의 첫 결과 (JS 파일)", () => {
  it.each([
    ["en", "gap", "spaceBetween"],
    ["ko", "간격", "spaceBetween"],
    ["en", "autoplay", "autoplay"],
    ["ko", "자동재생", "autoplay"],
  ] as const)("%s: %s → %s", (lang, query, label) => {
    setDiagLang(lang);
    expect(findPicks(query, "win", { languageId: "javascript" })[0].label).toBe(label);
  });
});
