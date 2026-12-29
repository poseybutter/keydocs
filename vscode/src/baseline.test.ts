import { describe, expect, it } from "vitest";
import { applyBaseline, baselineValue, compareBaseline, detectLibs, readBaseline } from "./baseline";
import type { ProjectFs } from "./project";

const fsOf = (files: Record<string, string>): ProjectFs<string> => ({
  readText: async (at) => files[at],
  readDir: async (dir) => {
    const out = new Map<string, boolean>();
    for (const p of Object.keys(files)) {
      if (!p.startsWith(dir + "/")) continue;
      const [name, ...rest] = p.slice(dir.length + 1).split("/");
      out.set(name, rest.length > 0);
    }
    return [...out];
  },
  join: (at, ...parts) => [at, ...parts].join("/"),
  parent: (at) => (at.includes("/") ? at.slice(0, at.lastIndexOf("/")) : undefined),
});

const page = (v: string) => `<script src="https://cdn.jsdelivr.net/npm/swiper@${v}/swiper-bundle.min.js"></script>`;

describe("keydocs.json 기준 버전 맞추기", () => {
  it("CDN 페이지에서 가장 많이 쓰는 버전 + 다른 버전", async () => {
    const libs = await detectLibs(
      fsOf({ "p/a.html": page("14.2.0"), "p/b.html": page("14.2.0"), "p/c.html": page("12.1.3"), "p/node_modules/x/d.html": page("8.0.0") }),
      "p",
      (x) => x
    );
    expect(libs).toHaveLength(1);
    expect(libs[0]).toMatchObject({ lib: "swiper", version: "14.2.0", others: [["12.1.3", 1]] });
  });

  it("없으면 추가, 적은 자리까지 같으면 같음, 다르면 다름", () => {
    const libs = [
      { lib: "swiper" as const, version: "14.2.0", where: "x" },
      { lib: "jquery" as const, version: "3.7.1", where: "x" },
      { lib: "gsap" as const, version: "3.999.999", where: "x" },
    ];
    expect(compareBaseline(libs, { swiper: "11", jquery: "3.7" }).map((r) => [r.lib, r.found, r.status])).toEqual([
      ["swiper", "14.2.0", "differs"],
      ["jquery", "3.7.1", "same"],
      ["gsap", "3", "add"],
    ]);
    expect(baselineValue("11.999.999")).toBe("11");
  });

  it("rules · 다른 항목은 그대로, 잘못 쓴 파일은 오류", () => {
    const next = applyBaseline('{ "baseline": { "lenis": "1" }, "rules": { "typo": "off" } }', [{ lib: "swiper", found: "14.2.0" }]);
    expect(JSON.parse(next)).toEqual({ baseline: { lenis: "1", swiper: "14.2.0" }, rules: { typo: "off" } });
    expect(JSON.parse(applyBaseline(undefined, [{ lib: "gsap", found: "3" }]))).toEqual({ baseline: { gsap: "3" } });
    expect(readBaseline("{ nope").errors).toHaveLength(1);
    expect(readBaseline(undefined)).toEqual({ baseline: {}, errors: [] });
  });
});
