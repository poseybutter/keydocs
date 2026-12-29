// 버전 차이 화면: "내 버전 → 최신 바뀐 것" 목록 · 옵션마다 "있는 버전".
// 근거는 두 가지뿐: 공식 타입에서 뽑은 메이저별 옵션 목록(builtin-types.json, Swiper 6~14) · 공식 마이그레이션 문서 규칙(legacy.ts)
import types from "../data/builtin-types.json";
import { legacyRules, type LegacyRule, type LegacyStatus } from "../data/legacy";
import { LEGACY_EN } from "../data/legacy-en";
import type { Library, OptionItem } from "../types/item";
import { getLang } from "./i18n";
import { availability, compareVersions, type VersionChoice } from "./version";

type Table = Record<string, Record<string, { version: string; scopes: Record<string, string[]> }>>;
const TABLE = types as Table;

/** 이 라이브러리의 내장 메이저 (Swiper [6, 7, …, 14]). 없으면 빈 배열 */
export const typedMajors = (lib: Library): number[] => Object.keys(TABLE[lib] ?? {}).map(Number).sort((a, b) => a - b);

/** 옵션 이름 → 타입 표의 scope · 키 ("autoplay.delay" → swiper.autoplay / delay). 메서드 · 이벤트 · 클래스 같은 건 undefined */
function typeKeyOf(item: OptionItem): { scope: string; key: string } | undefined {
  const lib = item.library?.name;
  if (!lib || !TABLE[lib] || !/^[A-Za-z]+(?:\.[A-Za-z]+)?$/.test(item.name)) return undefined;
  const [a, b] = item.name.split(".");
  return b ? { scope: `${lib}.${a}`, key: b } : { scope: lib, key: a };
}

/** 이 옵션이 들어 있는 내장 메이저. 판단 못 하면 undefined */
export function majorsOf(item: OptionItem): number[] | undefined {
  const k = typeKeyOf(item);
  if (!k) return undefined;
  const lib = item.library!.name;
  const found = typedMajors(lib).filter((m) => TABLE[lib][m].scopes[k.scope]?.includes(k.key));
  // 표 어디에도 없으면 파싱 범위 밖(중첩 옵션 등) → 판단 안 함
  return found.length ? found : undefined;
}

export type Presence = { from: string; fromBefore?: boolean; to?: string };

/**
 * 있는 버전: 시작(since가 있으면 그것, 없으면 표의 첫 메이저 · 표 시작이면 "그 이전부터") ~ 끝(최신이면 to 없음).
 * since도 표도 없으면 undefined
 */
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

/** 빈 자리는 그 안의 마지막: "8" → 8.999.999 */
const upper = (v: string) => [...v.split("."), "999", "999"].slice(0, 3).join(".");

/** 옛 이름. 영어 화면은 코드 속 한국어 자리 이름도 영어로 */
function oldName(r: LegacyRule): string {
  const old = r.old ?? ("key" in r.find ? r.find.key : "");
  return getLang() === "en" ? old.replace("핸들러", "handler").replace("문자열", "string") : old;
}

/** 고른 버전 다음 ~ 데이터 기준 버전(latest)까지 바뀐 것 (공식 마이그레이션 문서 규칙). 오래된 것부터. latest 뒤 규칙(jQuery 4.0 등)은 빼요 */
export function changesAfter(lib: Library, choice: VersionChoice, latest?: string): Change[] {
  const after = (since: string) => (choice.below ? compareVersions(since, choice.min) >= 0 : compareVersions(since, upper(choice.max ?? choice.min)) > 0);
  return legacyRules
    .filter((r) => r.library === lib && after(r.since) && (!latest || compareVersions(r.since, upper(latest)) <= 0))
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

/**
 * 옵션 줄 표시용 최종 판단. 공식 타입 표가 있으면 그게 우선(있음 · 없음), 없으면 since로.
 * 표에 있는 메이저인데 since가 그 메이저 중간이면 partial(파란 배지)
 */
export function optionAvailability(item: OptionItem, selected: string | undefined): "ok" | "partial" | "missing" {
  const bySince = availability(item.since, selected);
  if (!selected || selected.startsWith("<")) return bySince;
  const majors = majorsOf(item);
  const major = Number(selected.split(".")[0]);
  if (!majors || !typedMajors(item.library!.name).includes(major)) return bySince;
  if (!majors.includes(major)) return "missing";
  return bySince === "partial" ? "partial" : "ok";
}
