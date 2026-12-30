// 한꺼번에 고치기 (CLI --fix · VS Code "모두 고치기" · 저장할 때 자동 수정 공용)
import { onJquery } from "../../src/data/legacy";
import type { Finding } from "./lint";
import type { FixEdit } from "./reactFix";

type Safe = (text: string, f: Finding) => boolean;
const always: Safe = () => true;
/** $(…) 체인에서 부른 것만. 다른 라이브러리도 같은 이름을 써요 (d3의 .select(함수)) */
const onlyJquery: Safe = (text, f) => onJquery(text, f.start - 1);
/** import로 가져온 파일은 호출만 바꾸면 이름이 없어서 깨져요 */
const notImported: Safe = (text) => !/\bimport\b[^;]*\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b/.test(text);
const withSassMap: Safe = (text) => /@use\s+["']sass:map["']\s*;/.test(text);

/**
 * 묻지 않고 한꺼번에 고쳐도 되는 규칙과 조건. 여기 없는 규칙은 하나씩 누를 때만 고쳐요:
 * 오타 추측(typo · unknown-option) · 패키지를 새로 설치해야 하는 것(lenis) · CSS나 다른 파일도 같이 바꿔야 하는 것(swiper-container · ThrowPropsPlugin)
 */
const SAFE: Record<string, Safe> = {
  "gsap-tweenmax-call": notImported,
  "gsap-timeline-new": notImported,
  "gsap-ease": always,
  "gsap-ease-linear": always,
  "gsap-global-controls": notImported,
  // 둘 다 적은 코드에서 같은 이름이 두 번 생기지 않게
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

/** 문제 하나를 고치는 자리들 */
export const editsOf = (f: Finding): FixEdit[] => (f.fix ? (f.fix.edits ?? [{ start: f.start, end: f.end, text: f.fix.text }]) : []);

/** 한꺼번에 고칠 수 있는 문제만, 겹치지 않게 앞에서부터 */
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

/** 고친 자리에서 새로 고칠 게 나올 수 있어서 몇 번 되풀이 */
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
