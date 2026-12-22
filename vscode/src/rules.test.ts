import { describe, expect, it } from "vitest";
import { legacyRules } from "../../src/data/legacy";
import { baseline, previousChoices, rulesBlock, rulesFor, upsertBlock, withClaudeImport } from "./rules";

describe("rulesBlock", () => {
  it("설치 버전 기준 옛 문법만 (Swiper 8이면 v9 이후 삭제는 빼요)", () => {
    const ids = rulesFor("swiper", "8.4.7").map((r) => r.id);
    expect(ids).toContain("swiper-watch-visibility");
    expect(ids).not.toContain("swiper-lazy");
    expect(rulesFor("swiper").length).toBe(legacyRules.filter((r) => r.library === "swiper").length);
  });

  it("라이브러리 · 컨벤션 구간", () => {
    const block = rulesBlock({ libs: [{ lib: "jquery", version: "3.7.1" }, { lib: "swiper", version: "14.5.0" }], conventions: [] });
    expect(block.startsWith('<!-- keydocs:start libs="swiper,jquery" conventions="" -->')).toBe(true);
    expect(block.endsWith("<!-- keydocs:end -->")).toBe(true);
    // 정해진 순서(swiper 먼저) · 키 규칙은 키 이름, 코드 규칙은 old
    expect(block.indexOf("### Swiper 14.5.0")).toBeLessThan(block.indexOf("### jQuery 3.7.1"));
    expect(block).toContain("- `lazy` → ");
    expect(block).toContain("- `$.isArray()` → Array.isArray() 사용 (3.2부터 deprecated)");
    expect(block).not.toContain("팀 컨벤션");
    expect(rulesBlock({ libs: [], conventions: ["jquery", "a11y"] })).toContain("### jQuery 팀 컨벤션");
  });

  it("설치 정보가 없으면 keydocs 기준 버전 표시", () => {
    expect(baseline("swiper")).toBe("14");
    expect(rulesBlock({ libs: [{ lib: "swiper" }], conventions: [] })).toContain("### Swiper (설치 정보 없음, v14 기준)");
  });

  it("같은 줄은 한 번만", () => {
    const lines = rulesBlock({ libs: [{ lib: "gsap" }], conventions: [] }).split("\n").filter((l) => l.startsWith("- `"));
    expect(new Set(lines).size).toBe(lines.length);
  });

});

describe("파일 합치기", () => {
  const block = rulesBlock({ libs: [{ lib: "lenis", version: "1.3.30" }], conventions: ["a11y"] });

  it("AGENTS.md: 없으면 구간만, 있으면 뒤에 붙이고, 다시 만들면 구간만 교체", () => {
    expect(upsertBlock(undefined, block)).toBe(`${block}\n`);
    const mine = "# 우리 프로젝트\n\n- 커밋은 한국어\n";
    const first = upsertBlock(mine, block);
    expect(first).toBe(`# 우리 프로젝트\n\n- 커밋은 한국어\n\n${block}\n`);
    const next = rulesBlock({ libs: [{ lib: "react", version: "19.2.0" }], conventions: [] });
    const second = upsertBlock(`${first}\n## 사람이 쓴 아래 내용\n`, next);
    expect(second).toBe(`# 우리 프로젝트\n\n- 커밋은 한국어\n\n${next}\n\n## 사람이 쓴 아래 내용\n`);
  });

  it("지난번 고른 것 읽기", () => {
    expect(previousChoices(upsertBlock("# x", block))).toEqual({ libs: ["lenis"], conventions: ["a11y"] });
    expect(previousChoices("# 구간 없음")).toEqual({});
  });

  it("CLAUDE.md: @AGENTS.md 한 줄만 추가", () => {
    expect(withClaudeImport(undefined)).toBe("@AGENTS.md\n");
    expect(withClaudeImport("# 규칙\n- a\n")).toBe("@AGENTS.md\n\n# 규칙\n- a\n");
    expect(withClaudeImport("# 규칙\n@AGENTS.md\n")).toBeUndefined();
    expect(withClaudeImport("@./AGENTS.md")).toBeUndefined();
  });
});
