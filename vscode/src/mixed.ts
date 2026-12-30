import type { Library } from "../../src/types/item";
import { legacyRules } from "../../src/data/legacy";
import { compareVersions } from "../../src/lib/version";
import { LIB_LABEL, type Finding } from "./lint";
import { tr } from "./messages";
import { shownVersion } from "./vendor";

export type Use = { version: string; pages: number; example: string };
export type Mixed = Partial<Record<Library, Use[]>>;

const MAX_VERSIONS = 6;

/** 대체 코드가 동작하기 시작한 버전 */
export const REPLACEMENT_SINCE: Record<string, string> = {
  "jquery-bind": "1.7",
  "jquery-unbind": "1.7",
  "jquery-delegate": "1.7",
  "jquery-undelegate": "1.7",
  "jquery-live": "1.7",
  "jquery-event-shorthand": "1.7",
  "jquery-load-shorthand": "1.7",
  "jquery-hover": "1.7",
  "jquery-toggle-functions": "1.7",
  "jquery-and-self": "1.8",
  "jquery-remove-attr-checked": "1.6",
  "jquery-ajax-success": "1.6",
  "jquery-size": "1.0",
  "jquery-ready-event": "1.0",
  "jquery-hash-selector": "1.4",
  "jquery-hover-event": "1.7",
  "jquery-browser": "1.0",
  "jquery-is-array": "1.0",
  "jquery-parse-json": "1.0",
  "jquery-now": "1.0",
  "jquery-trim": "1.0",
  "jquery-is-function": "1.0",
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
  "sass-import": "1.23.0",
  "sass-map-get": "1.23.0",
  "sass-map-merge": "1.23.0",
  "sass-map-has-key": "1.23.0",
  "sass-map-keys": "1.23.0",
  "sass-map-values": "1.23.0",
  "sass-map-remove": "1.23.0",
  "sass-color-functions": "1.23.0",
  "sass-color-channel": "1.79.0",
  "sass-elseif": "1.0.0",
  "sass-slash-div": "1.33.0",
  "sass-feature-exists": "1.0.0",
  "tailwind-opacity": "3.0.0",
  "next-sync-request-api": "13.0",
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

export const mixedWithout = (mixed: Mixed, installed: Partial<Record<Library, string>> = {}): Mixed =>
  Object.fromEntries(Object.entries(mixed).filter(([lib]) => !installed[lib as Library]));

export const usesLabel = (uses: Use[]): string => uses.map((u) => shownVersion(u.version)).join(" / ");

function whereText(lib: Library, hit: Use[], all: Use[]): string {
  const sum = (list: Use[]) => list.reduce((n, u) => n + u.pages, 0);
  const versions = `${LIB_LABEL[lib]} ${hit.map((u) => shownVersion(u.version)).join(", ")}`;
  const file = hit[0].example.split("/").pop();
  return tr(
    ` 이 파일을 쓰는 페이지 ${sum(all)}곳 중 ${sum(hit)}곳(${versions})에서 문제가 됩니다. 예: ${file}`,
    ` This affects ${sum(hit)} of the ${sum(all)} pages that use this file (${versions}), such as ${file}.`
  );
}

export function checkMixed(base: Finding[], mixed: Mixed, run: (lib: Library, version: string) => Finding[]): Finding[] {
  const out = new Map(base.map((f) => [keyOf(f), f]));
  for (const [lib, every] of Object.entries(mixed) as [Library, Use[]][]) {
    const uses = [...every].sort((a, b) => b.pages - a.pages).slice(0, MAX_VERSIONS).sort((a, b) => compareVersions(a.version, b.version));
    const found = new Map<string, { finding: Finding; hit: Use[] }>();
    for (const use of uses) {
      for (const finding of run(lib, use.version)) {
        const seen = found.get(keyOf(finding));
        if (!seen || (finding.severity === "warning" && seen.finding.severity !== "warning")) found.set(keyOf(finding), { finding, hit: [use] });
        else if (finding.severity === seen.finding.severity) seen.hit.push(use);
      }
    }
    for (const [key, { finding, hit }] of found) {
      const partly = hit.length < uses.length;
      if (partly ? finding.severity !== "warning" : LIB_OF.get(finding.code) !== lib) continue;
      const since = REPLACEMENT_SINCE[finding.code];
      const safe = since !== undefined && compareVersions(uses[0].version, since) >= 0;
      out.set(key, { ...finding, message: finding.message + (partly ? whereText(lib, hit, uses) : ""), fix: safe ? finding.fix : undefined });
    }
  }
  return [...out.values()].sort((a, b) => a.start - b.start);
}
