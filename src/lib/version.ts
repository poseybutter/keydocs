import type { Library } from "../types/item";

/** ">=14 <15" 형식만 허용 */
const RANGE = /^>=(\d+(?:\.\d+){0,2}) <(\d+(?:\.\d+){0,2})$/;

export function parseRange(range: string): { min: string; max: string } | undefined {
  const m = RANGE.exec(range);
  return m ? { min: m[1], max: m[2] } : undefined;
}

export function versionLabel(range: string): string {
  return parseRange(range)?.min ?? range;
}

/** 음수면 a가 낮은 버전 */
/** "11.999.999" → "11.x" */
export const shownVersion = (v: string) => v.replace(/(?:\.999)+$/, ".x");

export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** since 배지를 표시할 최소 버전. 없으면 배지 없음 */
export const RECENT_SINCE: Partial<Record<Library, string>> = {
  swiper: "7.0", // 모듈 · Grid · 클래스 이름 변경 시점
  gsap: "3.10", // quickTo(3.10) · matchMedia(3.11) · 무료화(3.13)
  lenis: "1.0.44", // 패키지 이름이 lenis로 바뀐 버전
  react: "18.0", // createRoot(18) · Actions(19)
  jquery: "3.0",
  sass: "1.60",
};

export function isRecent(lib: Library, since: string): boolean {
  const base = RECENT_SINCE[lib];
  return base !== undefined && compareVersions(since, base) >= 0;
}

export function majorOf(range: string): number {
  return Number(versionLabel(range).split(".")[0]);
}

export type VersionChoice = { value: string; min: string; max?: string; top?: boolean; below?: boolean };

const cut = (v: string, n: number) => v.split(".").slice(0, n).join(".");

/** npm에 없는 메이저 */
export const UNRELEASED_MAJORS: Partial<Record<string, number[]>> = { swiper: [13] };

/** since가 메이저 3개 이상에 걸치면 메이저 단위, 아니면 마이너 단위 */
export function versionChoices(sinces: string[], range: string, skip: number[] = []): VersionChoice[] {
  const cur = majorOf(range);
  const majors = new Set([cur, ...sinces.map((s) => Number(cut(s, 1)))]);
  if (majors.size >= 3) {
    const out: VersionChoice[] = [];
    for (let m = cur - 1; m >= Math.min(...majors); m--) if (!skip.includes(m)) out.push({ value: String(m), min: String(m) });
    return out;
  }
  const points = [...new Set(sinces.map((s) => cut(s, 2)))].sort((a, b) => compareVersions(b, a));
  const out: VersionChoice[] = points.map((p, i) => {
    const prev = points[i - 1];
    const [pMaj, pMin] = p.split(".").map(Number);
    if (!prev) return pMaj < cur ? { value: p, min: p, max: versionLabel(range) } : { value: p, min: p, top: true };
    const [qMaj, qMin] = prev.split(".").map(Number);
    if (pMaj !== qMaj) return { value: p, min: p, max: `${pMaj}.x` };
    return { value: p, min: p, max: qMin - 1 > pMin ? `${pMaj}.${qMin - 1}` : undefined };
  });
  // 이전 기록이 없는 가장 낮은 지점 제외
  const low = points.at(-1);
  if (low && !low.endsWith(".0") && !low.startsWith("0.")) out.push({ value: `<${low}`, min: low, below: true });
  return out;
}

/** missing: 이후에 추가 · partial: 고른 버전 중간에 추가 */
export function availability(since: string | undefined, selected: string | undefined): "ok" | "partial" | "missing" {
  if (!since || !selected) return "ok";
  if (selected.startsWith("<")) return compareVersions(since, selected.slice(1)) >= 0 ? "missing" : "ok";
  const n = selected.split(".").length;
  const d = compareVersions(cut(since, n), selected);
  if (d > 0) return "missing";
  if (d < 0) return "ok";
  return compareVersions(since, cut(since, n)) > 0 ? "partial" : "ok";
}
