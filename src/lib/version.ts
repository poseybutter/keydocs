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

/** 하한의 메이저 버전: ">=3.7 <4" → 3 */
export function majorOf(range: string): number {
  return Number(versionLabel(range).split(".")[0]);
}
