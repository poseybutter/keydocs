// 공개 저장소 검사: 규칙별 알림 수를 기록(bench/repos.json)과 비교. 검토 후 갱신: npm run bench:repos -- --update (인터넷 필요)
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const FILE = "bench/repos.json";
const CACHE = join(tmpdir(), "keydocs-bench-repos");
const PARALLEL = 4;
/** 파일 100개당 알림 상한. 넘으면 실패 */
const MAX_PER_100 = 5;
const update = process.argv.includes("--update");
const show = process.argv.includes("--show");

const repos = JSON.parse(readFileSync(FILE, "utf8"));

async function download(name, commit) {
  const dir = join(CACHE, `${name.replace("/", "_")}-${commit.slice(0, 10)}`);
  if (existsSync(join(dir, ".done"))) return dir;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const res = await fetch(`https://codeload.github.com/${name}/tar.gz/${commit}`, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  writeFileSync(join(dir, "repo.tgz"), Buffer.from(await res.arrayBuffer()));
  await run("tar", ["xzf", "repo.tgz", "--strip-components=1", "--exclude=*.png", "--exclude=*.jpg", "--exclude=*.webp", "--exclude=*.svg", "--exclude=*.mp4", "--exclude=*.gif"], { cwd: dir }).catch(() => {});
  rmSync(join(dir, "repo.tgz"));
  writeFileSync(join(dir, ".done"), "");
  return dir;
}

async function check(name, { commit }) {
  const dir = await download(name, commit);
  const cli = join(process.cwd(), "vscode/dist-cli/keydocs.cjs");
  const { stdout } = await run(process.execPath, [cli, "check", ".", "--json", "--fail-on", "none"], { cwd: dir, maxBuffer: 1 << 28 }).catch((e) => ({ stdout: e.stdout }));
  const { summary, results } = JSON.parse(stdout);
  const rules = {};
  for (const r of results) rules[r.code] = (rules[r.code] ?? 0) + 1;
  if (show) for (const r of results) console.log(`${name}/${r.file}:${r.line} [${r.code}] ${readFileSync(join(dir, r.file), "utf8").split("\n")[r.line - 1].trim().slice(0, 140)}`);
  return { files: summary.files, rules: Object.fromEntries(Object.entries(rules).sort()) };
}

execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "-c", "vite.cli.config.ts"].map((a) => (a.startsWith("node_modules") ? join(process.cwd(), a) : a)), { cwd: "vscode", stdio: "ignore" });

const names = Object.keys(repos);
const next = {};
let i = 0;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (i < names.length) {
      const name = names[i++];
      next[name] = { commit: repos[name].commit, ...(await check(name, repos[name])) };
    }
  })
);

let failed = false;
let files = 0;
let total = 0;
for (const name of names) {
  const { files: n, rules } = next[name];
  const count = Object.values(rules).reduce((a, b) => a + b, 0);
  files += n;
  total += count;
  const diff = [...new Set([...Object.keys(rules), ...Object.keys(repos[name].rules ?? {})])].filter((r) => (rules[r] ?? 0) !== (repos[name].rules?.[r] ?? 0));
  const noisy = count > 3 && (count / n) * 100 > MAX_PER_100;
  if (noisy || (diff.length && !update)) failed = true;
  console.log(`${noisy ? "✗ 알림 과다" : diff.length ? "≠" : "✓"} ${name}: 파일 ${n} · 알림 ${count}${diff.length ? ` (${diff.map((r) => `${r} ${repos[name].rules?.[r] ?? 0} → ${rules[r] ?? 0}`).join(", ")})` : ""}`);
}
console.log(`저장소 ${names.length}곳 · 파일 ${files}개 · 알림 ${total}건 (100개당 ${((total / files) * 100).toFixed(1)}건)`);
if (update) writeFileSync(FILE, JSON.stringify(Object.fromEntries(names.map((n) => [n, next[n]])), null, 2) + "\n");
else if (failed) console.log("달라진 결과 확인: npm run bench:repos -- --show · 맞으면 -- --update");
process.exit(failed ? 1 : 0);
