// npm 패키지의 .d.ts → 메이저별 옵션 목록 (src/data/builtin-types.json, 인터넷 필요)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SKIP_TYPE_DIRS, typeKeys } from "../vscode/src/types.ts";

/** Swiper 공식 타입은 6부터 포함, 13은 미발매 */
const LIBS = { swiper: { pkg: "swiper", majors: [6, 7, 8, 9, 10, 11, 12, 14] } };

const npm = (args, cwd) => execFileSync("npm", args, { cwd, encoding: "utf8", shell: process.platform === "win32" });

function dtsFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const at = join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP_TYPE_DIRS.has(e.name)) out.push(...dtsFiles(at));
    } else if (e.name.endsWith(".d.ts")) out.push(readFileSync(at, "utf8"));
  }
  return out;
}

const result = {};
for (const [lib, { pkg, majors }] of Object.entries(LIBS)) {
  result[lib] = {};
  for (const major of majors) {
    const versions = JSON.parse(npm(["view", `${pkg}@${major}`, "version", "--json"]));
    const version = [versions].flat().at(-1);
    const dir = mkdtempSync(join(tmpdir(), "keydocs-types-"));
    try {
      const tgz = npm(["pack", `${pkg}@${version}`, "--silent"], dir).trim().split("\n").at(-1);
      execFileSync("tar", ["-xzf", tgz], { cwd: dir });
      const keys = typeKeys(lib, dtsFiles(join(dir, "package")));
      if (!keys) throw new Error(`${pkg}@${version}: 옵션 타입을 못 읽음`);
      const scopes = Object.fromEntries([...keys].map(([scope, set]) => [scope, [...set].sort()]));
      result[lib][major] = { version, scopes };
      console.log(`${pkg}@${version}: 최상위 ${scopes[lib].length}개 · 중첩 ${Object.keys(scopes).length - 1}개`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
writeFileSync(new URL("../src/data/builtin-types.json", import.meta.url), JSON.stringify(result) + "\n");
console.log("✓ src/data/builtin-types.json");
