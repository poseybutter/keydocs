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
