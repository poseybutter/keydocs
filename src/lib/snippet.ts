/**
 * 스니펫 코드의 에디터 자리 표시자를 빼고 화면 · 복사용 코드로 바꿔요.
 * ${1:.box} → .box, ${1|a,b|} → a, 자리 표시자만 있는 줄은 줄째로 빼고, { $2 } → {}
 */
export function plainCode(code: string): string {
  return code
    .split("\n")
    .filter((line) => !/^\s*\$\{?\d+\}?\s*$/.test(line))
    .join("\n")
    .replace(/\{ \$\d+ \}/g, "{}")
    .replace(/\$\{\d+:([^}]*)\}/g, "$1")
    .replace(/\$\{\d+\|([^,|]*)[^}]*\}/g, "$1")
    .replace(/\$\{?\d+\}?/g, "");
}
