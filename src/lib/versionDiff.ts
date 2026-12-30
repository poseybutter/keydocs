import types from "../data/builtin-types.json";
import { legacyRules, type LegacyRule, type LegacyStatus } from "../data/legacy";
import { LEGACY_EN } from "../data/legacy-en";
import type { Library, OptionItem } from "../types/item";
import { getLang } from "./i18n";
import { availability, compareVersions, type VersionChoice } from "./version";

type Table = Record<string, Record<string, { version: string; scopes: Record<string, string[]> }>>;
const TABLE = types as Table;

export const typedMajors = (lib: Library): number[] => Object.keys(TABLE[lib] ?? {}).map(Number).sort((a, b) => a - b);

function typeKeyOf(item: OptionItem): { scope: string; key: string } | undefined {
  const lib = item.library?.name;
  if (!lib || !TABLE[lib] || !/^[A-Za-z]+(?:\.[A-Za-z]+)?$/.test(item.name)) return undefined;
  const [a, b] = item.name.split(".");
  return b ? { scope: `${lib}.${a}`, key: b } : { scope: lib, key: a };
}

export function majorsOf(item: OptionItem): number[] | undefined {
  const k = typeKeyOf(item);
  if (!k) return undefined;
  const lib = item.library!.name;
  const found = typedMajors(lib).filter((m) => TABLE[lib][m].scopes[k.scope]?.includes(k.key));
  return found.length ? found : undefined;
}

export type Presence = { from: string; fromBefore?: boolean; to?: string };

export function presenceOf(item: OptionItem): Presence | undefined {
  const majors = majorsOf(item);
  if (majors) {
    const all = typedMajors(item.library!.name);
    const first = majors[0];
    const last = majors.at(-1)!;
    const since = item.since && Number(item.since.split(".")[0]) === first ? item.since : undefined;
    return {
      from: since ?? String(first),
      fromBefore: !since && first === all[0],
      to: last === all.at(-1) ? undefined : String(last),
    };
  }
  return item.since ? { from: item.since } : undefined;
}

export type Change = { id: string; old: string; message: string; since: string; status: LegacyStatus; docsUrl: string };

const upper = (v: string) => [...v.split("."), "999", "999"].slice(0, 3).join(".");

function oldName(r: LegacyRule): string {
  const old = r.old ?? ("key" in r.find ? r.find.key : "");
  return getLang() === "en" ? old.replace("핸들러", "handler").replace("문자열", "string") : old;
}

export function changesAfter(lib: Library, choice: VersionChoice, latest?: string): Change[] {
  const after = (since: string) => (choice.below ? compareVersions(since, choice.min) >= 0 : compareVersions(since, upper(choice.max ?? choice.min)) > 0);
  const inRange = (v: string | undefined): v is string => !!v && after(v) && (!latest || compareVersions(v, upper(latest)) <= 0);
  return legacyRules
    .filter((r) => r.library === lib)
    .flatMap((r) => (inRange(r.removedIn) ? [{ ...r, since: r.removedIn, status: "removed" as const }] : inRange(r.since) ? [r] : []))
    .sort((a, b) => compareVersions(a.since, b.since))
    .map((r: LegacyRule) => ({
      id: r.id,
      old: oldName(r),
      message: getLang() === "en" ? LEGACY_EN[r.id] : r.message,
      since: r.since,
      status: r.status,
      docsUrl: r.docsUrl,
    }));
}

export function optionAvailability(item: OptionItem, selected: string | undefined): "ok" | "partial" | "missing" {
  const bySince = availability(item.since, selected);
  if (!selected || selected.startsWith("<")) return bySince;
  const majors = majorsOf(item);
  const major = Number(selected.split(".")[0]);
  if (!majors || !typedMajors(item.library!.name).includes(major)) return bySince;
  if (!majors.includes(major)) return "missing";
  return bySince === "partial" ? "partial" : "ok";
}
