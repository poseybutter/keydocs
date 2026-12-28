import { afterEach, describe, expect, it } from "vitest";
import { legacyRules } from "../../src/data/legacy";
import { LEGACY_EN } from "../../src/data/legacy-en";
import { a11yFindings } from "./a11y";
import { builtinTypes, withBuiltinTypes } from "./builtin";
import { parseConfig } from "./config";
import { entryDocs } from "./complete";
import { OPTION_SCOPES } from "./options";
import { lint } from "./lint";
import { setDiagLang } from "./messages";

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
