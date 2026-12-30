// AI 코드 샘플 검사 결과와 정답표(bench/expected.json) 비교. 검토 후 갱신: npm run bench -- --update
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const EXPECTED = "bench/expected.json";
const update = process.argv.includes("--update");

const out = execFileSync(process.execPath, ["vscode/dist-cli/keydocs.cjs", "check", "bench/fixtures", "--json", "--deprecated", "--fail-on", "none"], { encoding: "utf8" });
const { results } = JSON.parse(out);

/** 문구 수정에 영향받지 않도록 메시지 제외 */
const actual = {};
for (const r of results) {
  const file = r.file.replace(/\\/g, "/").replace(/^.*?bench\/fixtures\//, "");
  (actual[file] ??= []).push(`${r.line} ${r.code}`);
}
for (const list of Object.values(actual)) list.sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
const sorted = Object.fromEntries(Object.entries(actual).sort(([a], [b]) => a.localeCompare(b)));

const byCode = {};
for (const r of results) byCode[r.code] = (byCode[r.code] ?? 0) + 1;
const counts = Object.entries(byCode).sort(([, a], [, b]) => b - a).map(([c, n]) => `${c} ${n}`).join(" · ");

if (update || !existsSync(EXPECTED)) {
  writeFileSync(EXPECTED, JSON.stringify(sorted, null, 2) + "\n");
  console.log(`✓ ${EXPECTED} 갱신: ${results.length}건 (${counts})`);
  process.exit(0);
}

const expected = JSON.parse(readFileSync(EXPECTED, "utf8"));
const added = [];
const removed = [];
for (const file of new Set([...Object.keys(expected), ...Object.keys(sorted)])) {
  const e = new Set(expected[file] ?? []);
  const a = new Set(sorted[file] ?? []);
  for (const x of a) if (!e.has(x)) added.push(`${file}:${x}`);
  for (const x of e) if (!a.has(x)) removed.push(`${file}:${x}`);
}

if (!added.length && !removed.length) {
  console.log(`✓ 정답표와 같음: ${results.length}건 (${counts})`);
  process.exit(0);
}
console.log(`✗ 정답표와 다름 (지금 ${results.length}건: ${counts})`);
if (added.length) console.log(`\n새로 잡힘 ${added.length}건 (오탐인지 확인)\n  ${added.join("\n  ")}`);
if (removed.length) console.log(`\n사라짐 ${removed.length}건 (놓친 건지 확인)\n  ${removed.join("\n  ")}`);
console.log("\n맞게 바뀐 거면: npm run bench -- --update");
process.exitCode = 1;
