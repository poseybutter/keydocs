// 내장 옵션 목록과 npm 최신 비교. 새 메이저면 종료 코드 1 (인터넷 필요)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const PKG = { swiper: "swiper" };

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { SKIP_TYPE_DIRS, typeKeys } = await server.ssrLoadModule("/vscode/src/types.ts");
await server.close();

const table = JSON.parse(readFileSync(new URL("../src/data/builtin-types.json", import.meta.url), "utf8"));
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

function keysOf(pkg, lib, version) {
  const dir = mkdtempSync(join(tmpdir(), "keydocs-types-"));
  try {
    const tgz = npm(["pack", `${pkg}@${version}`, "--silent"], dir).trim().split("\n").at(-1);
    execFileSync("tar", ["-xzf", tgz], { cwd: dir });
    const keys = typeKeys(lib, dtsFiles(join(dir, "package")));
    if (!keys) throw new Error(`${pkg}@${version}: 옵션 타입을 못 읽음 (파서 확인 필요)`);
    return Object.fromEntries([...keys].map(([scope, set]) => [scope, [...set].sort()]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function diff(before, after, lib) {
  const name = (scope, key) => (scope === lib ? key : `${scope.slice(lib.length + 1)}.${key}`);
  const flat = (t) => new Set(Object.entries(t).flatMap(([scope, keys]) => keys.map((k) => name(scope, k))));
  const a = flat(before);
  const b = flat(after);
  return { removed: [...a].filter((k) => !b.has(k)).sort(), added: [...b].filter((k) => !a.has(k)).sort() };
}

let fail = 0;
for (const [lib, pkg] of Object.entries(PKG)) {
  const latest = npm(["view", pkg, "version"]).trim();
  const majors = Object.keys(table[lib] ?? {}).map(Number).sort((x, y) => x - y);
  const top = majors.at(-1);
  const stored = table[lib][top];
  const major = Number(latest.split(".")[0]);
  if (latest === stored.version) {
    console.log(`✓ ${lib}: 내장 ${stored.version} = npm 최신`);
    continue;
  }
  const { removed, added } = diff(stored.scopes, keysOf(pkg, lib, latest), lib);
  if (major > top) {
    fail++;
    console.log(`↑ ${lib}: 새 메이저 ${latest} (내장 최신 ${stored.version})`);
    console.log(`  사라진 옵션 ${removed.length}개: ${removed.join(", ") || "없음"}`);
    console.log(`  새 옵션 ${added.length}개: ${added.join(", ") || "없음"}`);
    console.log(`  → 마이그레이션 문서에서 위 항목 확인 · legacy.ts 규칙 · 데이터 수정 후 build-types.mjs LIBS에 ${major} 추가, npm run build:types`);
  } else {
    console.log(`· ${lib}: 같은 메이저 새 버전 ${latest} (내장 ${stored.version}). 새 옵션 ${added.length}개${added.length ? `: ${added.join(", ")}` : ""}${removed.length ? ` · 사라진 옵션 ${removed.join(", ")} (확인 필요)` : ""}`);
  }
}
process.exitCode = fail ? 1 : 0;
