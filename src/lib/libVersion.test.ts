import { describe, expect, it } from "vitest";
import { allItems } from "../data";
import { VERSION_EDITS } from "../data/by-version";
import { categories } from "../data/categories";
import type { Item } from "../types/item";
import { advisoriesFor, allPatched, applyVersion, libVersions, releaseOf, supportOf } from "./libVersion";
import { changesAfter } from "./versionDiff";

const libs = categories.flatMap((c) => {
  const lib = libVersions(c.id);
  return lib ? [{ id: c.id, lib, items: allItems.filter((i) => i.category === c.id) }] : [];
});
const at = (id: string, value: string, lang: "ko" | "en" = "ko") => {
  const item = allItems.find((i) => i.id === id)!;
  const lib = libVersions(item.category)!;
  return applyVersion(item, lib.choices.find((c) => c.value === value)!, lib, lang) as Item & Record<string, string | undefined>;
};
const ids = (category: "swiper" | "jquery" | "react" | "gsap", value?: string) => {
  const lib = libVersions(category)!;
  return advisoriesFor(lib, lib.choices.find((c) => c.value === value)).map((a) => a.advisory.cve);
};

describe("버전별 내용", () => {
  it("고를 수 있는 버전은 모두 최신과 다른 내용이 있음", () => {
    const same = libs.flatMap(({ lib, items }) =>
      lib.choices
        .filter((c) => {
          const changed = items.some((i) => {
            const { avail, docsUrl: _a, ...v } = applyVersion(i, c, lib, "ko") as Item & { avail?: string; docsUrl?: string };
            const { docsUrl: _b, ...base } = i as Item & { docsUrl?: string };
            return avail || JSON.stringify(v) !== JSON.stringify(base);
          });
          return !changed && !changesAfter(lib.name, c, lib.base).length && !advisoriesFor(lib, c).length;
        })
        .map((c) => `${lib.name} ${c.value}`)
    );
    expect(same).toEqual([]);
  });

  it("수정 표의 id는 실제 항목, 낮은 버전부터, 한국어 문구에는 영어도 있음", () => {
    for (const [id, edits] of Object.entries(VERSION_EDITS)) {
      expect(allItems.some((i) => i.id === id), id).toBe(true);
      expect(edits.map((e) => Number(e.before.split(".")[0]) * 1000 + Number(e.before.split(".")[1]))).toEqual(
        edits.map((e) => Number(e.before.split(".")[0]) * 1000 + Number(e.before.split(".")[1])).sort((a, b) => a - b)
      );
      for (const e of edits) {
        if (/[가-힣]/.test(e.note ?? "")) expect(e.en?.note, id).toBeTruthy();
        if (/[가-힣]/.test(e.title ?? "")) expect(e.en?.title, id).toBeTruthy();
        expect(/[가-힣]/.test((e.name ?? "") + (e.code ?? "")), id).toBe(false);
      }
    }
  });

  it("이름, 기본값, 코드", () => {
    expect(at("swiper-grid", "6").name).toBe("slidesPerColumn · slidesPerColumnFill");
    expect(at("swiper-grid", "6").avail).toBeUndefined();
    expect(at("swiper-container-class", "7").name).toBe(".swiper");
    expect(at("swiper-autoplay-interaction", "10").default).toBe("true");
    expect(at("swiper-autoplay-interaction", "11").default).toBe("false");
    expect(at("swiper-sk-import", "9").code).toContain('import Swiper, { Navigation, Pagination } from "swiper"');
    expect(at("swiper-sk-import", "10").code).toContain('"swiper/modules"');
    expect(at("swiper-modules", "6").name).toBe("SwiperCore.use()");
    expect(at("swiper-modules", "5").avail).toBe("missing");
    expect(at("react-ref-prop", "18", "en").title).toBe("Expose a DOM node to the parent component");
    expect(at("gsap-sk-st", "<3.3").avail).toBe("missing");
    expect(at("gsap-split", "3.12").name).toBe("new SplitText()");
    expect(at("scss-math-div", "1.92").note).toContain("사용 중단 예정");
  });

  it("이전 문서가 있는 버전은 그 버전 문서로 연결", () => {
    expect(at("swiper-speed", "8").docsUrl).toContain("https://v8.swiperjs.com/");
    expect(at("swiper-speed", "10").docsUrl).toContain("https://swiperjs.com/");
    expect(at("react-use-id", "18").docsUrl).toContain("https://18.react.dev/reference/");
  });
});

describe("버전별 보안 취약점", () => {
  it("해당 범위만", () => {
    expect(ids("swiper")).toEqual([]);
    expect(ids("swiper", "12")).toEqual(["CVE-2026-27212"]);
    expect(ids("swiper", "5")).toEqual(["CVE-2021-23370"]);
    expect(ids("jquery")).toEqual([]);
    expect(ids("jquery", "3.4").sort()).toEqual(["CVE-2020-11022", "CVE-2020-11023"]);
    expect(ids("react", "18")).toEqual([]);
    expect(ids("react")).toContain("CVE-2025-55182");
    expect(ids("gsap", "3.6")).toEqual([]);
    expect(ids("gsap", "3.3")).toEqual(["CVE-2020-28478"]);
  });

  it("그 버전의 최신 패치에서 해결됐는지 구분", () => {
    const patched = (category: "swiper" | "react" | "jquery", value?: string) => {
      const lib = libVersions(category)!;
      const choice = lib.choices.find((c) => c.value === value);
      return allPatched(lib, advisoriesFor(lib, choice), choice);
    };
    expect(patched("react")).toBe(true);
    expect(patched("swiper", "12")).toBe(true);
    expect(patched("swiper", "11")).toBe(false);
    expect(patched("jquery", "3.4")).toBe(false);
  });

  it("고른 범위의 수정 버전만 표시", () => {
    const lib = libVersions("react")!;
    expect(advisoriesFor(lib).find((a) => a.advisory.cve === "CVE-2025-55182")?.fixed).toEqual(["19.0.1", "19.1.2", "19.2.1"]);
  });
});

describe("안정 버전과 지원 상태", () => {
  const at = (category: "swiper" | "jquery" | "scss", value?: string) => {
    const lib = libVersions(category)!;
    const choice = lib.choices.find((c) => c.value === value);
    return [releaseOf(lib, choice), supportOf(lib, choice)] as const;
  };
  it("npm latest면 안정 버전, 아니면 그 버전대의 마지막 버전", () => {
    expect(at("swiper")[0]?.stable).toBe(true);
    expect(at("swiper", "8")[0]).toEqual({ version: "8.4.7", stable: false });
    expect(at("scss")[0]?.stable).toBe(true);
    expect(at("scss", "1.92")[0]).toEqual({ version: "1.109.0", stable: false });
  });
  it("jQuery 공식 지원 정책", () => {
    expect(at("jquery")[1]).toBe("securityOnly");
    expect(at("jquery", "1.12")).toEqual([{ version: "1.12.4", stable: false }, "ended"]);
    expect(at("swiper", "4")[1]).toBeUndefined();
  });
});
