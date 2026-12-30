import { onJquery } from "../../src/data/legacy";
import type { Finding } from "./lint";
import type { FixEdit } from "./reactFix";

type Safe = (text: string, f: Finding) => boolean;
const always: Safe = () => true;
/** d3의 .select(함수) 등 같은 이름의 메서드 제외 */
const onlyJquery: Safe = (text, f) => onJquery(text, f.start - 1);
/** import한 이름은 호출만 바꾸면 오류 발생 */
const notImported: Safe = (text) => !/\bimport\b[^;]*\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b/.test(text);
const withSassMap: Safe = (text) => /@use\s+["']sass:map["']\s*;/.test(text);

/** 일괄 수정해도 안전한 규칙. 나머지는 하나씩만 수정 */
const SAFE: Record<string, Safe> = {
  "gsap-tweenmax-call": notImported,
  "gsap-timeline-new": notImported,
  "gsap-ease": always,
  "gsap-ease-linear": always,
  "gsap-global-controls": notImported,
  // 같은 옵션 중복 방지
  "swiper-watch-visibility": (text) => !text.includes("watchSlidesProgress"),
  "swiper-modules-import": always,
  "swiper-scss-import": always,
  "lenis-wheel-events-target": always,
  "lenis-naive-dimensions": always,
  "jquery-bind": onlyJquery,
  "jquery-unbind": onlyJquery,
  "jquery-and-self": onlyJquery,
  "jquery-size": onlyJquery,
  "jquery-load-shorthand": onlyJquery,
  "jquery-event-shorthand": onlyJquery,
  "jquery-ajax-success": always,
  "jquery-remove-attr-checked": onlyJquery,
  "jquery-hover-event": always,
  "jquery-is-array": always,
  "jquery-parse-json": always,
  "jquery-now": always,
  "jquery-unique": always,
  "react-default-props": always,
  "sass-map-get": withSassMap,
  "sass-map-merge": withSassMap,
  "sass-map-has-key": withSassMap,
  "sass-map-keys": withSassMap,
  "sass-map-values": withSassMap,
  "sass-map-remove": withSassMap,
};

export const editsOf = (f: Finding): FixEdit[] => (f.fix ? (f.fix.edits ?? [{ start: f.start, end: f.end, text: f.fix.text }]) : []);

export function fixable(text: string, findings: Finding[]): Finding[] {
  const out: Finding[] = [];
  const taken: FixEdit[] = [];
  for (const f of [...findings].sort((a, b) => a.start - b.start)) {
    const edits = editsOf(f);
    if (!edits.length || !SAFE[f.code]?.(text, f) || edits.some((e) => taken.some((t) => e.start < t.end && t.start < e.end))) continue;
    taken.push(...edits);
    out.push(f);
  }
  return out;
}

export const fixEdits = (text: string, findings: Finding[]): FixEdit[] =>
  fixable(text, findings)
    .flatMap(editsOf)
    .sort((a, b) => a.start - b.start);

export function applyEdits(text: string, edits: FixEdit[]): string {
  let out = "";
  let at = 0;
  for (const e of edits) {
    out += text.slice(at, e.start) + e.text;
    at = e.end;
  }
  return out + text.slice(at);
}

/** 수정한 자리에서 새 문제가 나올 수 있어 반복 */
export function fixText(text: string, check: (text: string) => Finding[]): { text: string; count: number } {
  let count = 0;
  for (let pass = 0; pass < 5; pass++) {
    const found = fixable(text, check(text));
    if (!found.length) break;
    text = applyEdits(text, fixEdits(text, found));
    count += found.length;
  }
  return { text, count };
}
