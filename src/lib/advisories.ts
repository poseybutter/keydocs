import data from "../data/advisories.json";
import type { Library } from "../types/item";
import { compareVersions } from "./version";

export type Advisory = { id: string; cve?: string; library: string; package: string; severity: string; type: string; summary: string; ranges: (string | null)[][] };
export const ADVISORIES = data.items as Advisory[];
export const ADVISORY_DATE = data.checkedAt;

const SEVERITY = ["critical", "high", "moderate", "low"];
export const bySeverity = (a: Advisory, b: Advisory) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity);

const affects = (a: Advisory, version: string) => a.ranges.find(([from, fixed]) => compareVersions(version, from!) >= 0 && (fixed === null || compareVersions(version, fixed) < 0));

export type Vulnerable = { advisories: Advisory[]; safe?: string };

/** safe: 취약점이 하나도 없는 가장 가까운 다음 버전 */
export function vulnerabilitiesOf(library: Library, version: string): Vulnerable | undefined {
  const all = ADVISORIES.filter((a) => a.library === library);
  const advisories = all.filter((a) => affects(a, version)).sort(bySeverity);
  if (!advisories.length) return undefined;
  let safe = version;
  for (;;) {
    const range = all.map((a) => affects(a, safe)).find((r) => r !== undefined);
    if (!range) return { advisories, safe };
    if (range[1] === null) return { advisories };
    safe = range[1];
  }
}
