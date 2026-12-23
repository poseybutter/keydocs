// 공식 npm 패키지의 .d.ts → 메이저별 옵션 키 목록 (vscode/src/builtin-types.json, 커밋 대상).
// node_modules가 없는 JSP · CDN 프로젝트에서도 "그 버전에 없는 옵션"을 잡으려고 내장.
// 각 메이저의 마지막 버전을 npm pack으로 받기만 함 (의존성 추가 없음). 실행: npm run build:types (인터넷 필요)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SKIP_TYPE_DIRS, typeKeys } from "../vscode/src/types.ts";

/** 공식 타입이 들어 있는 메이저. Swiper는 6.0부터 swiper.d.ts 포함 (5 이하는 없음, 13은 발매 안 됨) */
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
writeFileSync(new URL("../vscode/src/builtin-types.json", import.meta.url), JSON.stringify(result) + "\n");
console.log("✓ vscode/src/builtin-types.json");
