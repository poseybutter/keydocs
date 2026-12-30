import { describe, expect, it } from "vitest";
import { analyze } from "./check";
import { formatPlan, planUpgrade, prepare, type UpgradeFile } from "./upgrade";

const file = (text: string, current: string[], more: Partial<UpgradeFile> = {}): UpgradeFile => ({ file: "js/common.js", text, current, project: {}, ...more });
const phases = (f: UpgradeFile, to: string, lib: "jquery" | "react" | "swiper" | "gsap" = "jquery") => planUpgrade([f], lib, to).items.map((i) => `${i.phase}${i.auto ? "+auto" : ""} ${i.code}:${i.line}`);

describe("버전 올리기 계획", () => {
  const OLD = `$(document).on("ready", init);
$(".a").size();
$(".b").find("i").andSelf().hide();
$("#agree").removeAttr("checked");
$(".c").bind("click", f);
$.ajax("/api").success(function (d) {}).error(function () {});`;

  it("지금 버전에서도 되는 수정은 먼저, 아직 동작하는 옛 문법은 나중에", () => {
    expect(phases(file(OLD, ["1.12.4"]), "3.7.1")).toEqual([
      "before jquery-ready-event:1",
      "before+auto jquery-size:2",
      "before+auto jquery-and-self:3",
      "before+auto jquery-remove-attr-checked:4",
      "later+auto jquery-bind:5",
      "before+auto jquery-ajax-success:6",
      "before+auto jquery-ajax-success:6",
    ]);
  });

  it("지금 버전이 낮아서 새 코드가 안 되면 버전과 같이", () => {
    // .addBack()은 1.8부터
    expect(phases(file('$(".b").find("i").andSelf();', ["1.7.2"]), "3.7.1")).toEqual(["together+auto jquery-and-self:1"]);
    // 같이 쓰는 페이지 중 가장 낮은 버전 기준
    expect(phases(file('$(".b").find("i").andSelf();', ["1.7.2", "1.12.4"]), "3.7.1")).toEqual(["together+auto jquery-and-self:1"]);
  });

  it("올리기 전후가 같으면 안 나옴, 지금도 고장 난 곳은 따로 셈", () => {
    const plan = planUpgrade([file('$(".a").live("click", f);', ["1.12.4"])], "jquery", "3.7.1");
    expect(plan.items).toEqual([]);
    expect(plan.brokenNow).toBe(1);
    expect(phases(file(OLD, ["3.7.1"]), "3.7.1")).toEqual([]);
  });

  it("jQuery 4: 3.x에서 deprecated던 것이 삭제로", () => {
    expect(phases(file("if ($.isArray(a)) $.trim(s);", ["3.7.1"]), "4.0")).toEqual(["before+auto jquery-is-array:1", "before jquery-trim:1"]);
  });

  it("React: createRoot는 18부터라 17에서 올리면 같이, 18이면 먼저", () => {
    const code = 'import ReactDOM from "react-dom";\nReactDOM.render(<App />, el);\nCard.defaultProps = { a: 1 };';
    const f = (v: string) => file(code, [v], { file: "src/main.jsx", project: { installed: { react: v } } });
    expect(phases(f("17.0.2"), "19.0", "react")).toEqual(["together react-dom-render:2", "before react-default-props:3"]);
    expect(phases(f("18.3.1"), "19.0", "react")).toEqual(["before react-dom-render:2", "before react-default-props:3"]);
  });

  it("아직 멀쩡한 forwardRef는 계획의 나중에만, 평소 검사에는 안 나옴", () => {
    const code = 'import { forwardRef } from "react";\nexport const A = forwardRef((p, ref) => <i ref={ref} />);';
    expect(phases(file(code, ["18.3.1"], { file: "a.jsx" }), "19.0", "react")).toEqual(["later react-forward-ref:2"]);
    expect(analyze(code, { lang: "jsx" }, { installed: { react: "19.3.1" } })).toEqual([]);
  });

  it("Swiper: 새 버전 공식 타입에 없는 옵션", () => {
    expect(phases(file('new Swiper(".a", { loop: true, lazy: true });', ["8.4.7"]), "11.0", "swiper")).toEqual(["together swiper-lazy:1"]);
  });

  it("GSAP 2 → 3: 새 코드는 3에서만 되니까 같이, 옛 이름은 나중에", () => {
    const f = file('TweenMax.to(".a", 1, { x: 1, ease: Power2.easeOut });\nTweenMax.pauseAll();\ntl.staggerTo(".b", 1, { cycle: { x: [1, 2] } }, 0.1);', ["2.1.3"]);
    expect(phases(f, "3.15.0", "gsap")).toEqual([
      "later+auto gsap-tweenmax-call:1",
      "later+auto gsap-ease:1",
      "together+auto gsap-global-controls:2",
      "later gsap-stagger-methods:3",
      "together gsap-cycle:3",
    ]);
    const md = formatPlan(planUpgrade([f], "gsap", "3.15.0"));
    expect(md).toContain('gsap.defaults({ overwrite: "auto" })');
    expect(md).toContain("blog/3-8/#directional-snapping");
  });

  it("GSAP 3 안에서 올리기: 지나가는 버전의 변화만", () => {
    const f = (v: string) => file('gsap.to(".a", { yoyo: true, yoyoEase: "none" });\nnew SplitText(".b", { lineThreshold: 0.2 });', [v]);
    expect(phases(f("3.12.5"), "3.15.0", "gsap")).toEqual(["later gsap-yoyo-ease:1", "together gsap-splittext-line-threshold:2"]);
    expect(phases(f("3.13.0"), "3.15.0", "gsap")).toEqual(["later gsap-yoyo-ease:1"]);
    const md = formatPlan(planUpgrade([f("3.12.5")], "gsap", "3.15.0"));
    expect(md).toContain("word++");
    expect(md).not.toContain("#overwriting");
  });

  it("GSAP 4는 베타라 계획 대신 안내", () => {
    const md = formatPlan(planUpgrade([file("TweenMax.to(a, 1, {});", ["3.15.0"])], "gsap", "4.0"));
    expect(md).toContain("아직 베타");
    expect(prepare(file("TweenMax.pauseAll();", ["3.15.0"]), "gsap", "4.0").count).toBe(0);
    expect(md).not.toContain("없음\n");
  });
});

describe("1단계 자동 수정", () => {
  it("고친 코드는 지금 버전에서 문제없고, 계획에서 그만큼 사라짐", () => {
    const f = file('$(".a").size();\n$.ajax("/x").complete(f);\n$("#a").prop("id"), $("#a").removeAttr("selected");\n$(".c").bind("click", f);', ["1.12.4"]);
    const next = prepare(f, "jquery", "3.7.1");
    expect(next.count).toBe(3);
    // 급하지 않은 .bind()는 안 건드림
    expect(next.text).toBe('$(".a").length;\n$.ajax("/x").always(f);\n$("#a").prop("id"), $("#a").prop("selected", false);\n$(".c").bind("click", f);');
    expect(analyze(next.text, { lang: "js" }, { installed: { jquery: "1.12.4" } })).toEqual([]);
    expect(phases({ ...f, text: next.text }, "3.7.1")).toEqual(["later+auto jquery-bind:4"]);
  });

  it("지금 버전에서 안 되는 수정 · 외부 코드는 안 고침", () => {
    const code = '$(".b").find("i").andSelf();';
    expect(prepare(file(code, ["1.7.2"]), "jquery", "3.7.1").count).toBe(0);
    expect(prepare(file(code, ["1.12.4"], { external: true }), "jquery", "3.7.1").count).toBe(0);
  });
});

it("보고서: 순서 · 같이 쓰는 파일 · 외부 플러그인 · 직접 확인할 것", () => {
  const md = formatPlan(
    planUpgrade(
      [
        file('$(".b").find("i").andSelf();', ["1.7.2"], { shared: true }),
        file("$(this).size();\n$(this).size();", ["1.12.4"], { file: "js/a.js" }),
        file("$(this).size();", ["1.12.4"], { file: "js/plugin/slider.js", external: true }),
      ],
      "jquery",
      "3.7.1"
    )
  );
  expect(md).toMatch(/^# jQuery 3\.7\.1로 올리기 계획/);
  expect(md).toContain("미리 고칠 수 있음 2 · 같이 바꿔야 함 1 · 외부 코드 1");
  expect(md.indexOf("js/a.js:1")).toBeLessThan(md.indexOf("js/common.js:1 (안 올리는 페이지도 같이 씀)"));
  expect(md.indexOf("js/common.js:1")).toBeLessThan(md.indexOf("js/plugin/slider.js:1"));
  // 3.5 전후로 올릴 때만 해당하는 항목도 포함
  expect(md).toContain("upgrade-guide/3.5/");
  expect(formatPlan(planUpgrade([file("$(1)", ["3.4.0"])], "jquery", "3.7.1"))).not.toContain("upgrade-guide/1.9/#attr");
});
