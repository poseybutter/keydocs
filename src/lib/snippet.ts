/** 자리 표시자 제거: ${1:.box} → .box, ${1|a,b|} → a */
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
