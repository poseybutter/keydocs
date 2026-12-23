import { describe, expect, it } from "vitest";
import { applyRules, asVersion, findConfig, mergeConfig, parseConfig, parseConfigText, RULE_IDS } from "./config";
import { LIB_LABEL } from "./lint";
import schema from "../keydocs.schema.json";
import { checkText, configLine, formatJson, formatText, summarize } from "./check";
import { versionFromName } from "./vendor";
import type { ProjectFs } from "./project";

describe("keydocs.json 읽기", () => {
  it("baseline · rules", () => {
    const { config, errors } = parseConfigText('{ "baseline": { "swiper": "11", "jquery": "1.12.4" }, "rules": { "version-behind": "off", "typo": "warning" } }');
    expect(errors).toEqual([]);
    expect(config).toEqual({ baseline: { swiper: "11", jquery: "1.12.4" }, rules: { "version-behind": "off", typo: "warning" } });
  });

  it("잘못 쓴 부분은 빼고 나머지는 적용 + 오류 글", () => {
    const { config, errors } = parseConfig({
      baseline: { swiper: "v11", jquery: "3.7", vue: "3" },
      rules: { "version-behindd": "off", typo: "error", "jquery-size": "off" },
      extra: 1,
    });
    expect(config).toEqual({ baseline: { jquery: "3.7" }, rules: { "jquery-size": "off" } });
    expect(errors).toHaveLength(5);
    expect(errors.join("\n")).toContain('모르는 규칙 "version-behindd"');
  });

  it("$schema는 허용, JSON 형식 오류 · BOM", () => {
    expect(parseConfig({ $schema: "x" }).errors).toEqual([]);
    expect(parseConfigText("{ baseline: }").errors[0]).toContain("JSON 형식 오류");
    expect(parseConfigText('﻿{"baseline":{"gsap":"3"}}').config.baseline).toEqual({ gsap: "3" });
  });

  it("에디터 설정 위에 keydocs.json을 항목마다 덮기", () => {
    const merged = mergeConfig(
      { baseline: { swiper: "14", jquery: "3.7" }, rules: { typo: "off" } },
      { baseline: { swiper: "11" }, rules: { "version-behind": "off" } }
    );
    expect(merged).toEqual({ baseline: { swiper: "11", jquery: "3.7" }, rules: { typo: "off", "version-behind": "off" } });
  });

  it("폴더에서 위로 올라가며 가장 가까운 파일", async () => {
    const files: Record<string, string> = { "/p/keydocs.json": '{"baseline":{"swiper":"11"}}', "/p/sub/keydocs.json": '{"baseline":{"swiper":"12"}}' };
    const fs: ProjectFs<string> = {
      readText: async (at) => files[at],
      readDir: async () => undefined,
      join: (at, ...parts) => [at, ...parts].join("/"),
      parent: (at) => (at === "" ? undefined : at.slice(0, at.lastIndexOf("/"))),
    };
    expect((await findConfig(fs, "/p/a/b")).baseline).toEqual({ swiper: "11" });
    expect((await findConfig(fs, "/p/sub/x")).at).toBe("/p/sub/keydocs.json");
    expect((await findConfig(fs, "/q")).at).toBeUndefined();
  });
});

describe("기준 버전 · 규칙 적용", () => {
  it("적지 않은 자리는 그 안의 마지막", () => {
    expect(asVersion("11")).toBe("11.999.999");
    expect(asVersion("3.7")).toBe("3.7.999");
    expect(asVersion("3.7.1")).toBe("3.7.1");
  });

  it("off는 빼고 세기는 바꿈", () => {
    const list = [
      { code: "typo", severity: "info" as const },
      { code: "version-behind", severity: "info" as const },
      { code: "version", severity: "warning" as const },
    ];
    expect(applyRules(list, { "version-behind": "off", typo: "warning" })).toEqual([
      { code: "typo", severity: "warning" },
      { code: "version", severity: "warning" },
    ]);
  });

  const resolveSrc = (src: string) => versionFromName(src);
  const swiper11 = '<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>';

  it("baseline이 있으면 낮은 버전 경고도 그 기준", () => {
    const def = checkText("a.html", swiper11, {}, { resolveSrc });
    expect(def[0].message).toContain("keydocs 기준 v14");
    expect(def[0].message).toContain("keydocs.json");
    expect(checkText("a.html", swiper11, {}, { resolveSrc, config: { baseline: { swiper: "11" }, rules: {} } })).toEqual([]);
    const own = checkText("a.html", swiper11, {}, { resolveSrc, config: { baseline: { swiper: "12" }, rules: {} } });
    expect(own[0].message).toContain("keydocs.json 기준 v12");
  });

  it("rules로 끄기", () => {
    expect(checkText("a.html", swiper11, {}, { resolveSrc, config: { baseline: {}, rules: { "version-behind": "off" } } })).toEqual([]);
  });

  it("버전을 못 찾으면 baseline 버전으로 검사, 찾은 버전이 우선", () => {
    // $.isArray: jQuery 3.2부터 deprecated → 1.12 기준이면 아직 쓰는 문법
    const code = "if ($.isArray(list)) {}\n";
    expect(checkText("a.js", code).map((r) => r.code)).toContain("jquery-is-array");
    expect(checkText("a.js", code, {}, { config: { baseline: { jquery: "1.12" }, rules: {} } })).toEqual([]);
    expect(checkText("a.js", code, { installed: { jquery: "3.7.1" } }, { config: { baseline: { jquery: "1.12" }, rules: {} } }).map((r) => r.code)).toContain(
      "jquery-is-array"
    );
  });

  it("출력 맨 위에 적용된 keydocs.json", () => {
    const c = { file: "keydocs.json", baseline: { swiper: "11" }, rules: { "version-behind": "off" as const, typo: "warning" as const } };
    expect(configLine(c)).toBe("keydocs.json: 기준 Swiper 11 / 규칙 끔 version-behind / 규칙 세기 typo=warning");
    expect(formatText([], summarize([], 1), {}, [c]).split("\n")[0]).toBe(configLine(c));
    expect(JSON.parse(formatJson([], summarize([], 1), {}, [c])).configs).toEqual([c]);
    expect(JSON.parse(formatJson([], summarize([], 1))).configs).toBeUndefined();
  });
});

describe("keydocs.schema.json (VS Code에서 keydocs.json 자동완성)", () => {
  it("규칙 · 라이브러리 목록이 코드와 같음 (규칙을 추가하면 스키마도)", () => {
    expect(Object.keys(schema.properties.rules.properties).sort()).toEqual([...RULE_IDS].sort());
    expect(Object.keys(schema.properties.baseline.properties).sort()).toEqual(Object.keys(LIB_LABEL).sort());
  });
});
