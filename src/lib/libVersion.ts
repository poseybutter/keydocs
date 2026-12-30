import { allItems } from "../data";
import releases from "../data/releases.json";
import { VERSION_EDITS } from "../data/by-version";
import type { CategoryId, Item, Library, OptionItem } from "../types/item";
import { ADVISORIES, bySeverity, type Advisory } from "./advisories";
import type { Lang } from "./i18n";
import { availability, compareVersions, parseRange, UNRELEASED_MAJORS, versionChoices, versionLabel, type VersionChoice } from "./version";
import { optionAvailability } from "./versionDiff";

const RELEASES = releases as Partial<Record<Library, { latest: string; minors: string[] }>>;

const FLOOR: Partial<Record<Library, string>> = { swiper: "4", gsap: "3", jquery: "1.7", react: "16", sass: "1.23" };
const EXTRA: Partial<Record<Library, string[]>> = { jquery: ["2.0"] };

export type LibVersions = { name: Library; base: string; end: string; latest?: VersionChoice; choices: VersionChoice[] };

function build(category: CategoryId): LibVersions | undefined {
  const items = allItems.filter((i) => i.category === category && i.kind !== "shortcut");
  const lib = items.find((i): i is OptionItem => i.kind === "option")?.library;
  if (!lib) return undefined;
  const floor = FLOOR[lib.name] ?? "0";
  const base = versionLabel(lib.versionRange);
  const inData = (v: string) => compareVersions(v, floor) >= 0;
  const points = [
    ...items.flatMap((i) => ("since" in i && i.since ? [i.since] : [])),
    ...items.flatMap((i) => (VERSION_EDITS[i.id] ?? []).map((e) => e.before)),
    ...ADVISORIES.filter((a) => a.library === lib.name).flatMap((a) => a.ranges.flat().filter((v): v is string => v !== null)),
    ...(EXTRA[lib.name] ?? []),
  ].filter(inData);
  if (!points.length) return undefined;
  const all = versionChoices(points, lib.versionRange, { skip: UNRELEASED_MAJORS[lib.name], minor: lib.name === "jquery" });
  const lastMinorOf = (major: string) => {
    const v = RELEASES[lib.name]?.minors.filter((m) => m.split(".")[0] === major).at(-1);
    return v?.split(".").slice(0, 2).join(".");
  };
  const closed = all.map((c) => {
    if (!c.max?.endsWith(".x") || c.min.endsWith(".0")) return c;
    const last = lastMinorOf(c.max.slice(0, -2));
    return { ...c, max: last === c.min ? undefined : (last ?? c.max) };
  });
  return { name: lib.name, base, end: parseRange(lib.versionRange)!.max, latest: all.find((c) => c.top), choices: closed.filter((c) => !c.top && (c.below ? compareVersions(c.min, floor) > 0 : inData(c.min))) };
}

const CACHE = new Map<CategoryId, LibVersions | undefined>();
export function libVersions(category: CategoryId): LibVersions | undefined {
  if (!CACHE.has(category)) CACHE.set(category, build(category));
  return CACHE.get(category);
}

const upper = (v: string) => [...v.replace(/\.x$/, "").split("."), "999", "999"].slice(0, 3).join(".");

export type Span = { min: string; max?: string };
export function spanOf(lib: LibVersions, choice?: VersionChoice): Span {
  if (!choice) return { min: lib.latest?.min ?? lib.base };
  if (choice.below) return { min: FLOOR[lib.name] ?? "0", max: `${choice.min}.0-` };
  return { min: choice.min, max: upper(choice.max ?? choice.min) };
}

const below = (span: Span, version: string) => {
  if (!span.max) return false;
  return span.max.endsWith("-") ? compareVersions(span.max.slice(0, -1), version) <= 0 : compareVersions(span.max, version) < 0;
};

export type AdvisoryHit = { advisory: Advisory; fixed: string[] };
export function advisoriesFor(lib: LibVersions, choice?: VersionChoice): AdvisoryHit[] {
  const span = spanOf(lib, choice);
  return ADVISORIES.filter((a) => a.library === lib.name)
    .flatMap((advisory) => {
      const hit = advisory.ranges.filter(([from, fixed]) => !below(span, from!) && (fixed === null || compareVersions(fixed, span.min) > 0));
      return hit.length ? [{ advisory, fixed: hit.flatMap(([, f]) => (f ? [f] : [])).sort(compareVersions) }] : [];
    })
    .sort((a, b) => bySeverity(a.advisory, b.advisory) || compareVersions(b.fixed.at(-1) ?? "0", a.fixed.at(-1) ?? "0"));
}

/** 고른 버전의 마지막 패치에서 모두 수정됐는지 */
export function allPatched(lib: LibVersions, hits: AdvisoryHit[], choice?: VersionChoice): boolean {
  const span = spanOf(lib, choice);
  return hits.every(({ fixed }) => fixed.length > 0 && !below(span, fixed.at(-1)!));
}


export type Release = { version: string; stable: boolean };
/** stable: npm latest, 아니면 그 버전대의 마지막 릴리스 */
export function releaseOf(lib: LibVersions, choice?: VersionChoice): Release | undefined {
  const known = RELEASES[lib.name];
  const span = spanOf(lib, choice);
  const version = known?.minors.filter((v) => compareVersions(v, span.min) >= 0 && compareVersions(v, lib.end) < 0 && !(span.max && (span.max.endsWith("-") ? compareVersions(v, span.max.slice(0, -1)) >= 0 : compareVersions(v, span.max) > 0))).at(-1);
  return version ? { version, stable: version === known!.latest } : undefined;
}

export type Support = "ended" | "securityOnly";
/** jquery.com/support */
export const supportOf = (lib: LibVersions, choice?: VersionChoice): Support | undefined =>
  lib.name === "jquery" ? (compareVersions(spanOf(lib, choice).min, "3.0") < 0 ? "ended" : "securityOnly") : undefined;

const OLD_DOCS: Partial<Record<Library, (url: string, major: string) => string>> = {
  swiper: (url, major) => (["6", "7", "8", "9"].includes(major) ? url.replace("https://swiperjs.com/", `https://v${major}.swiperjs.com/`) : url),
  react: (url, major) => (major === "18" ? url.replace(/^https:\/\/react\.dev\/(reference|learn)/, "https://18.react.dev/$1") : url),
};

export type Versioned<T> = T & { avail?: "partial" | "missing" };

export function applyVersion<T extends Item>(item: T, choice: VersionChoice, lib: LibVersions, lang: Lang): Versioned<T> {
  if (item.kind === "shortcut") return item;
  const span = spanOf(lib, choice);
  const edit = VERSION_EDITS[item.id]?.find((e) => below(span, e.before) && (!e.from || compareVersions(span.min, e.from) >= 0));
  const { before: _before, from: _from, en, ...change } = edit ?? { before: "" };
  const next = { ...item, ...change, ...(lang === "en" ? en : undefined) } as T & { docsUrl?: string; since?: string };
  if (edit?.note === "") next.note = undefined;
  if (edit?.name) next.since = undefined;
  const avail = next.kind === "option" ? optionAvailability(next as OptionItem, choice.value) : availability(next.since, choice.value);
  const docsUrl = next.docsUrl && (OLD_DOCS[lib.name]?.(next.docsUrl, choice.min.split(".")[0]) ?? next.docsUrl);
  return Object.assign(next, { docsUrl, avail: avail === "ok" ? undefined : avail });
}
