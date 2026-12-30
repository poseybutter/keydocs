import type { Library } from "../types/item";

/**
 * 데이터의 versionRange는 ">=14 <15", ">=3.7 <4"처럼 하한 + 상한 한 가지 꼴만 써요.
 * semver 범위 문법의 일부라 나중에 semver 패키지로 그대로 비교할 수 있어요.
 */
const RANGE = /^>=(\d+(?:\.\d+){0,2}) <(\d+(?:\.\d+){0,2})$/;

export function parseRange(range: string): { min: string; max: string } | undefined {
  const m = RANGE.exec(range);
  return m ? { min: m[1], max: m[2] } : undefined;
}

/** 화면에 보여줄 버전: ">=3.7 <4" → "3.7" */
export function versionLabel(range: string): string {
  return parseRange(range)?.min ?? range;
}

/** "3.7" vs "4" 비교. 빠진 자리는 0: 음수면 a가 낮음 */
/** 화면용: 메이저만 아는 버전 "11.999.999" → "11.x" */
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

/**
 * 이 버전 이상에서 들어온 것만 줄에 since 배지를 달아요 (오래된 건 펼친 설명에만).
 * 전부 달면 배지가 잡음이 돼서, 라이브러리마다 "예전 프로젝트에 없을 수도 있는" 기준을 정해요. 없으면 배지 없음
 */
export const RECENT_SINCE: Partial<Record<Library, string>> = {
  swiper: "7.0", // v7에서 모듈·Grid·클래스 이름이 크게 바뀜. 예전 v4~6 프로젝트 유지보수 때 걸리는 것
  gsap: "3.10", // quickTo · normalizeScroll · Observer · ScrollSmoother(3.10), matchMedia · context(3.11), 무료화(3.13)
  lenis: "1.0.44", // 패키지 이름이 lenis로 바뀐 버전부터 (예전 @studio-freight/lenis 프로젝트와 다른 점)
  react: "18.0", // useId · useTransition · createRoot(18), Actions · use(19)
  jquery: "3.0", // 회사 기준 3.7. 3.x에서 들어온 메서드만
  sass: "1.60", // 1.23 모듈 시스템은 이제 기본. 1.69 first-class 믹스인, 1.79 색 공간, 1.92 mixed-decls 정도
};

export function isRecent(lib: Library, since: string): boolean {
  const base = RECENT_SINCE[lib];
  return base !== undefined && compareVersions(since, base) >= 0;
}

/** 하한의 메이저 버전: ">=3.7 <4" → 3 */
export function majorOf(range: string): number {
  return Number(versionLabel(range).split(".")[0]);
}

/* ── 내 버전 고르기 ─────────────────────────────────────────────
 * 데이터는 한 버전만 담고 있어서, 옛 버전은 since(추가된 버전)로만 비교해요.
 * 삭제·이름 변경은 모르고, since가 빈 항목은 판단하지 않아요 (화면에 안내 문구)
 */

/** select 한 칸. value가 비교 기준, min~max는 화면 표시용 */
export type VersionChoice = { value: string; min: string; max?: string; top?: boolean; below?: boolean };

/** 앞에서 n자리만: ("7.4.0", 1) → "7" */
const cut = (v: string, n: number) => v.split(".").slice(0, n).join(".");

/** 발매 안 된 메이저 (npm에 없음). 메이저 단위 select에서 빼요: Swiper는 12 다음이 14 */
export const UNRELEASED_MAJORS: Partial<Record<string, number[]>> = { swiper: [13] };

/**
 * select에 넣을 버전 (최신 기준 버전은 빼고, 높은 것부터).
 * - since가 걸친 메이저가 3개 이상이면 메이저 단위 (Swiper v12 … v3, React 18 … 16). skip은 발매 안 된 메이저
 * - 아니면 since가 바뀌는 마이너 지점 단위 (GSAP 3.13 · 3.11~3.12 · 3.10 · 3.8~3.9 · 3.8 미만)
 */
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
    // 맨 위 칸: 메이저가 지금보다 낮으면 "v1.7 ~ 3.7"처럼 기준 버전까지, 같으면 "v3.13 이상"
    if (!prev) return pMaj < cur ? { value: p, min: p, max: versionLabel(range) } : { value: p, min: p, top: true };
    const [qMaj, qMin] = prev.split(".").map(Number);
    if (pMaj !== qMaj) return { value: p, min: p, max: `${pMaj}.x` };
    return { value: p, min: p, max: qMin - 1 > pMin ? `${pMaj}.${qMin - 1}` : undefined };
  });
  // 그 아래 칸: 가장 낮은 지점이 X.0(아래는 이전 메이저라 기록 없음)이거나 0.x(1.0 이전)면 뺌
  const low = points.at(-1);
  if (low && !low.endsWith(".0") && !low.startsWith("0.")) out.push({ value: `<${low}`, min: low, below: true });
  return out;
}

/**
 * 고른 버전에서 이 항목을 쓸 수 있는지.
 * - missing: 고른 버전보다 나중에 들어옴
 * - partial: 고른 메이저(마이너) 안의 중간 버전부터 (예: v7 골랐는데 7.4.0부터)
 */
export function availability(since: string | undefined, selected: string | undefined): "ok" | "partial" | "missing" {
  if (!since || !selected) return "ok";
  if (selected.startsWith("<")) return compareVersions(since, selected.slice(1)) >= 0 ? "missing" : "ok";
  const n = selected.split(".").length;
  const d = compareVersions(cut(since, n), selected);
  if (d > 0) return "missing";
  if (d < 0) return "ok";
  return compareVersions(since, cut(since, n)) > 0 ? "partial" : "ok";
}
