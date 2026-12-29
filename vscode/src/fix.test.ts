import { describe, expect, it } from "vitest";
import { legacyRules } from "../../src/data/legacy";
import { applyRuleOff } from "./baseline";
import { analyze, type FileKind } from "./check";
import { disableComment } from "./disable";
import { fixText } from "./fix";

const JS: FileKind = { lang: "js" };
const versions = { installed: { jquery: "3.7.1", gsap: "3.13.0", swiper: "14.0.0", sass: "1.90.0", react: "19.0.0" } };
const check = (kind: FileKind) => (text: string) => analyze(text, kind, versions);
const fix = (text: string, kind = JS) => fixText(text, check(kind)).text;
const codes = (text: string, kind = JS) => check(kind)(text).map((f) => f.code);

describe("한꺼번에 고치기", () => {
  it("여러 곳을 고치고, 다시 검사하면 그 문제는 없음", () => {
    const before = '$(".a").bind("click", f).find("b").click(function () {});\nif ($.isArray(x)) TweenMax.to(".b", 1, { ease: Power3.easeInOut });';
    const after = fix(before);
    expect(after).toBe('$(".a").on("click", f).find("b").on("click", function () {});\nif (Array.isArray(x)) gsap.to(".b", 1, { ease: "power3.inOut" });');
    expect(codes(after)).toEqual([]);
  });

  it("추측이거나 코드가 깨질 수 있으면 그대로", () => {
    for (const code of [
      'new Swiper(".a", { slidesPerVeiw: 1 });',
      'import { TweenMax } from "gsap";\nTweenMax.to(".a", 1, {});',
      '$(init); d3.selectAll("p").select(function () { return this; });',
      '$(init); $Fn(this.exec, this).bind("SHOW_FIND", []);',
      '$(init); $(".a").data("grid").select(function () {});',
      '$(init); $items[0].click(function () {});',
      'new Swiper(".a", { watchSlidesVisibility: true, watchSlidesProgress: true });',
    ])
      expect(fix(code)).toBe(code);
  });

  it('Sass map 함수는 @use "sass:map"이 있을 때만', () => {
    const scss: FileKind = { lang: "scss" };
    expect(fix("a { color: map-get($c, x); }", scss)).toBe("a { color: map-get($c, x); }");
    expect(fix('@use "sass:map";\na { color: map-get($c, x); }', scss)).toBe('@use "sass:map";\na { color: map.get($c, x); }');
  });
});

describe("React defaultProps → 매개변수 기본값", () => {
  const TSX: FileKind = { lang: "jsx" };
  const use = (value: string, params = "{ name, size }: Props") => `function Card(${params}) {\n  return <b>{size}</b>;\n}\n\nCard.defaultProps = {\n  size: ${value},\n};\n`;

  it("import React가 없는 요즘 TSX도 찾아서 고침", () => {
    expect(codes(use("16"), TSX)).toEqual(["react-default-props"]);
    expect(fix(use("16"), TSX)).toBe("function Card({ name, size = 16 }: Props) {\n  return <b>{size}</b>;\n}\n");
    const arrow = 'const Tag = ({ color, on, ...rest }) => <i {...rest} />;\nTag.defaultProps = { color: "red, blue", on: true };\nexport default Tag;\n';
    expect(fix(arrow, TSX)).toBe('const Tag = ({ color = "red, blue", on = true, ...rest }) => <i {...rest} />;\nexport default Tag;\n');
    expect(fixText(arrow, check(TSX)).count).toBe(1);
  });

  it("React를 안 쓰는 프로젝트의 JSX는 안 봄", () => expect(analyze(use("16"), TSX, { installed: {} })).toEqual([]));

  it.each([
    ["배열 · 객체는 렌더마다 새로 생김", use("[]")],
    ["다른 값을 가리킴", use("DEFAULT_SIZE")],
    ["구조 분해 안 함", use("16", "props: Props")],
    ["이미 기본값이 있음", use("16", "{ name, size = 8 }")],
    ["이름을 바꿔 받음", use("16", "{ name, size: s }")],
    ["나머지로 받음", use("16", "{ name, ...rest }")],
    ["타입 단언이 붙음", use("16").replace("};", "} as Partial<Props>;")],
    ["memo로 감쌈", "const Card = memo(({ size }) => <b>{size}</b>);\nCard.defaultProps = { size: 16 };\n"],
  ])("확실하지 않으면 그대로: %s", (_, code) => {
    expect(codes(code, TSX)).toEqual(["react-default-props"]);
    expect(fix(code, TSX)).toBe(code);
  });
});

describe("주석으로 끄기", () => {
  const LINE = '$(".a").bind("click", f);';

  it.each([
    ["다음 줄", `// keydocs-disable-next-line\n${LINE}`, []],
    ["다음 줄, 이 규칙만", `// keydocs-disable-next-line jquery-bind -- 구형 플러그인\n${LINE}`, []],
    ["다른 규칙 이름이면 안 꺼짐", `// keydocs-disable-next-line jquery-size\n${LINE}`, ["jquery-bind"]],
    ["같은 줄", `${LINE} // keydocs-disable-line jquery-bind`, []],
    ["파일 전체", `/* keydocs-disable jquery-bind, jquery-size */\n\n\n${LINE}`, []],
    ["한 줄만 꺼짐", `// keydocs-disable-next-line\n${LINE}\n${LINE}`, ["jquery-bind"]],
    ["문자열 속 글자는 아님", `const s = "keydocs-disable";\n${LINE}`, ["jquery-bind"]],
  ])("%s", (_, code, expected) => expect(codes(code)).toEqual(expected));

  it("끄기 주석을 넣으면 실제로 꺼짐: 스크립트 · 마크업 · JSX", () => {
    const cases: [string, FileKind][] = [
      [`if (a) {\n  ${LINE}\n}`, JS],
      [`<div>\n  <video autoplay></video>\n</div>`, { lang: "js", markup: true }],
      [`<p></p>\n<script>\n  ${LINE}\n</script>`, { lang: "js", markup: true }],
      [`import React from "react";\nexport default () => (\n  <div>\n    <input ref="name" />\n  </div>\n);`, { lang: "jsx" }],
    ];
    const comments = cases.map(([text, kind]) => {
      const [f] = check(kind)(text);
      const c = disableComment(text, f.start, f.code, kind);
      expect(codes(text.slice(0, c.at) + c.text + text.slice(c.at), kind)).toEqual([]);
      return c.text.trim().split(" ")[0];
    });
    expect(comments).toEqual(["//", "<!--", "//", "{/*"]);
  });
});

it("프로젝트에서 규칙 끄기: 다른 설정은 그대로, 파일이 없으면 새로", () => {
  expect(JSON.parse(applyRuleOff('{ "baseline": { "swiper": "11" }, "rules": { "typo": "info" } }', "jquery-bind"))).toEqual({
    baseline: { swiper: "11" },
    rules: { typo: "info", "jquery-bind": "off" },
  });
  expect(JSON.parse(applyRuleOff(undefined, legacyRules[0].id))).toEqual({ rules: { [legacyRules[0].id]: "off" } });
});
