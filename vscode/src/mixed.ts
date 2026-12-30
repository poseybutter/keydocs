// 버전이 다른 페이지들이 같이 쓰는 파일(공통 JS · 끼워 넣는 조각): 불러오는 버전 전부로 검사해서,
// 일부 페이지에서만 고장 나는 코드도 찾아요. 가장 낮은 버전으로만 보면 "3.7 페이지에서만 안 됨"을 놓쳐서
import type { Library } from "../../src/types/item";
import { legacyRules } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import { LIB_LABEL, type Finding } from "./lint";
import { tr } from "./messages";
import { shownVersion } from "./vendor";

/** 이 파일을 쓰는 페이지들의 버전 하나. pages: 그 버전을 불러오는 페이지 수 · example: 그중 한 곳 */
export type Use = { version: string; pages: number; example: string };
/** 버전이 둘 이상인 라이브러리만. 낮은 버전부터 */
export type Mixed = Partial<Record<Library, Use[]>>;

/** 버전마다 한 번씩 더 검사하니까 너무 많으면 많이 쓰는 쪽만 */
const MAX_VERSIONS = 6;

/**
 * 메시지에서 권하는 새 코드가 언제부터 되는지 (api.jquery.com "version added" · 업그레이드 가이드 · React CHANGELOG, 2026-12-29 확인).
 * 쓰는 버전이 여럿이거나 버전을 올리기 전이면, 지금 버전에서도 되는 수정인지 여기서 판단. 없는 규칙은 "모름" = 안 되는 걸로
 */
export const REPLACEMENT_SINCE: Record<string, string> = {
  // .on() · .off() 1.7
  "jquery-bind": "1.7",
  "jquery-unbind": "1.7",
  "jquery-delegate": "1.7",
  "jquery-undelegate": "1.7",
  "jquery-live": "1.7",
  "jquery-event-shorthand": "1.7",
  "jquery-load-shorthand": "1.7",
  "jquery-hover": "1.7",
  "jquery-toggle-functions": "1.7",
  // .addBack() 1.8 · .prop() 1.6 · .done() 1.5, .always() 1.6
  "jquery-and-self": "1.8",
  "jquery-remove-attr-checked": "1.6",
  "jquery-ajax-success": "1.6",
  "jquery-size": "1.0",
  "jquery-ready-event": "1.0",
  "jquery-hash-selector": "1.4",
  // "hover"는 원래 "mouseenter mouseleave"의 다른 이름
  "jquery-hover-event": "1.7",
  // 자바스크립트 기본 기능으로 바꾸는 것
  "jquery-browser": "1.0",
  "jquery-is-array": "1.0",
  "jquery-parse-json": "1.0",
  "jquery-now": "1.0",
  "jquery-trim": "1.0",
  "jquery-is-function": "1.0",
  // React: 매개변수 기본값 · 타입은 늘 됨, createRoot 18, act는 18.3.1부터 react에서
  "react-default-props": "0.14",
  "react-prop-types": "0.14",
  "react-dom-render": "18.0",
  "react-dom-render-import": "18.0",
  "react-dom-hydrate": "18.0",
  "react-unmount": "18.0",
  "react-string-ref": "16.8",
  "react-find-dom-node": "16.8",
  "react-legacy-context": "16.3",
  "react-create-factory": "0.14",
  "react-test-utils": "18.3.1",
  "react-shallow-renderer": "18.0",
  "react-node-stream": "18.0",
  // Sass 모듈 시스템 1.23, math.div() 1.33, color.adjust()는 모듈과 같이
  "sass-import": "1.23.0",
  "sass-map-get": "1.23.0",
  "sass-map-merge": "1.23.0",
  "sass-map-has-key": "1.23.0",
  "sass-map-keys": "1.23.0",
  "sass-map-values": "1.23.0",
  "sass-map-remove": "1.23.0",
  "sass-color-functions": "1.23.0",
  "sass-slash-div": "1.33.0",
  "sass-feature-exists": "1.0.0",
  // 색 투명도(bg-black/50)는 3부터 어디서나 (CHANGELOG 2.2 JIT "universal shorthand color opacity syntax"). 나머지 Tailwind는 4에서만
  "tailwind-opacity": "3.0.0",
  // GSAP: 새 코드(gsap 객체 · 문자열 ease · MotionPath)는 전부 3부터, easeReverse는 3.15. SplitText는 빼면 모양이 달라질 수 있어서 비움
  "gsap-tweenmax-call": "3.0.0",
  "gsap-timeline-new": "3.0.0",
  "gsap-old-class": "3.0.0",
  "gsap-ease": "3.0.0",
  "gsap-ease-linear": "3.0.0",
  "gsap-stagger-methods": "3.0.0",
  "gsap-cycle": "3.0.0",
  "gsap-classname": "3.0.0",
  "gsap-throwprops": "3.0.0",
  "gsap-bezier-plugin": "3.0.0",
  "gsap-bezier-key": "3.0.0",
  "gsap-add-callback": "3.0.0",
  "gsap-gstransform": "3.0.0",
  "gsap-ticker-events": "3.0.0",
  "gsap-global-controls": "3.0.0",
  "gsap-static-defaults": "3.0.0",
  "gsap-static-config": "3.0.0",
  "gsap-selector": "3.0.0",
  "gsap-color-props": "3.0.0",
  "gsap-skew-type": "3.0.0",
  "gsap-on-overwrite": "3.0.0",
  "gsap-overwrite-mode": "3.0.0",
  "gsap-self-param": "3.0.0",
  "gsap-yoyo-ease": "3.15.0",
  "gsap-onStartScope": "3.0.0",
  "gsap-onUpdateScope": "3.0.0",
  "gsap-onCompleteScope": "3.0.0",
  "gsap-onReverseCompleteScope": "3.0.0",
};
const LIB_OF = new Map(legacyRules.map((r) => [r.id, r.library]));

const keyOf = (f: Finding) => `${f.code}@${f.start}`;

/** node_modules에 깔린 라이브러리는 그 버전 하나로 확실해서 빼요 */
export const mixedWithout = (mixed: Mixed, installed: Partial<Record<Library, string>> = {}): Mixed =>
  Object.fromEntries(Object.entries(mixed).filter(([lib]) => !installed[lib as Library]));

/** 화면용: "jQuery 1.12.4 / 3.7.1" */
export const usesLabel = (uses: Use[]): string => uses.map((u) => shownVersion(u.version)).join(" / ");

/** 어느 페이지 얘기인지 뒤에 붙이는 글자 */
function whereText(lib: Library, hit: Use[], all: Use[]): string {
  const sum = (list: Use[]) => list.reduce((n, u) => n + u.pages, 0);
  const versions = `${LIB_LABEL[lib]} ${hit.map((u) => shownVersion(u.version)).join(", ")}`;
  const file = hit[0].example.split("/").pop();
  return tr(
    ` · ${versions} 페이지 ${sum(hit)}곳에서 문제 (이 파일을 쓰는 ${sum(all)}곳 중, 예: ${file})`,
    ` · On ${sum(hit)} of ${sum(all)} pages that use this file, with ${versions} (e.g. ${file})`
  );
}

/**
 * 라이브러리마다 버전을 바꿔 가며 검사한 결과를 합치기. run(lib, version): 그 라이브러리만 그 버전으로 본 결과.
 * 모든 버전에서 같으면 그대로, 일부 버전에서만 나오는 건 고장(warning)만 어느 페이지인지 붙여서:
 * 새 버전에서만 deprecated인 건 낮은 버전 때문에 못 바꾸는 경우가 많아 알려도 할 일이 없어요
 */
export function checkMixed(base: Finding[], mixed: Mixed, run: (lib: Library, version: string) => Finding[]): Finding[] {
  const out = new Map(base.map((f) => [keyOf(f), f]));
  for (const [lib, every] of Object.entries(mixed) as [Library, Use[]][]) {
    const uses = [...every].sort((a, b) => b.pages - a.pages).slice(0, MAX_VERSIONS).sort((a, b) => compareVersions(a.version, b.version));
    const found = new Map<string, { finding: Finding; hit: Use[] }>();
    for (const use of uses) {
      for (const finding of run(lib, use.version)) {
        const seen = found.get(keyOf(finding));
        // 같은 자리가 버전에 따라 deprecated → 삭제로 바뀌면 고장 난 쪽만 세요
        if (!seen || (finding.severity === "warning" && seen.finding.severity !== "warning")) found.set(keyOf(finding), { finding, hit: [use] });
        else if (finding.severity === seen.finding.severity) seen.hit.push(use);
      }
    }
    for (const [key, { finding, hit }] of found) {
      const partly = hit.length < uses.length;
      // 이 라이브러리와 상관없는 것 · 일부 버전에서만 나오는 알림은 처음 결과 그대로
      if (partly ? finding.severity !== "warning" : LIB_OF.get(finding.code) !== lib) continue;
      const since = REPLACEMENT_SINCE[finding.code];
      const safe = since !== undefined && compareVersions(uses[0].version, since) >= 0;
      out.set(key, { ...finding, message: finding.message + (partly ? whereText(lib, hit, uses) : ""), fix: safe ? finding.fix : undefined });
    }
  }
  return [...out.values()].sort((a, b) => a.start - b.start);
}
