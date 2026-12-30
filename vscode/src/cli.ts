import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { basisFinder } from "./basis";
import { analyze, checkText, formatGithub, formatJson, formatText, langOf, summarize, type CheckResult, type UsedConfig } from "./check";
import { applyBaseline, compareBaseline, detectLibs, readBaseline, SKIP_DIRS } from "./baseline";
import { fixText } from "./fix";
import { asVersion, CONFIG_FILE, findConfig, type LoadedConfig } from "./config";
import { editedRanges, hookMessage, onlyEdited, type HookInput } from "./hook";
import { includedTexts } from "./include";
import { isMinifiedPlugin } from "./minified";
import { mixedWithout } from "./mixed";
import { installedVersions, loadProject, type Project, type ProjectFs } from "./project";
import { LIB_LABEL, type Finding } from "./lint";
import { formatPlan, notReleased, planUpgrade, prepare } from "./upgrade";
import { upgradeFiles } from "./upgradeFiles";
import type { Library } from "../../src/types/item";
import { previousChoices, rulesBlock, upsertBlock } from "./rules";
import { projectLibs, sessionContext } from "./session";
import {
  indexOf,
  isExternalCode,
  isLibraryFile,
  isThirdParty,
  isVendorCandidate,
  scriptSrcs,
  shownVersion,
  vendorDirsOf,
  versionFromBanner,
  versionFromName,
  versionsFromIndex,
  type Found,
  type ProjectIndex,
  type ProjectVersions,
} from "./vendor";

const skipDir = (name: string) => SKIP_DIRS.has(name) || name.startsWith(".");
const MAX_BYTES = 1_000_000;
const INDEX_TTL_MS = 10 * 60 * 1000;

const HELP = `keydocs: AI가 쓴 프론트엔드 코드 검수 (옛 문법 · 버전 안 맞는 옵션 · 기준보다 낮은 라이브러리)

사용법
  keydocs check [경로...]          파일 · 폴더 검사 (기본: 지금 폴더)
  keydocs check src --json         JSON 출력 (에이전트 · CI용)
  keydocs check --fix              확실한 것만 자동으로 고치기 (오타 추측은 제외)
  keydocs check --all              같은 내용 10곳 이상도 묶지 않고 전부
  keydocs check --format github    GitHub Actions: PR 화면 해당 줄에 경고 표시
  keydocs check --fail-on info     정보도 실패로 (기본 warning, none이면 항상 성공)
  keydocs check --deprecated       아직 동작하는 옛 문법(.bind() · TweenMax 등)과 낮은 버전도 표시
  keydocs check --changed          git에서 바뀐 파일만 보고 (버전은 프로젝트 전체에서 찾음)
  keydocs check --base origin/main PR · CI: 기준 브랜치와 갈라진 뒤 바뀐 파일만
  keydocs upgrade jquery@3.7 [폴더]  버전을 올리면 깨지는 곳과 고치는 순서 (올리기 전에 확인)
    --only <폴더>                  이 폴더 페이지만 올릴 때 (다른 페이지와 같이 쓰는 파일 표시)
    --write                        1단계만 자동으로 고치기 (지금 버전에서도 되는 것)
  keydocs hook                     Claude Code 훅: stdin JSON의 파일에서 방금 고친 부분만 검사
  keydocs session                  Claude Code 세션 시작 훅: 프로젝트 라이브러리 버전을 에이전트에게 미리 알려 줌
  keydocs init [폴더]              AGENTS.md에 프로젝트 버전 · 쓰지 말 옛 문법 (Cursor · Copilot · Codex용)
  keydocs config [폴더]            찾은 버전과 keydocs.json 기준 비교 (--write로 반영)

설정: 프로젝트 폴더의 ${CONFIG_FILE} (검사하는 파일 폴더에서 위로 올라가며 가장 가까운 것)
  {
    "baseline": { "swiper": "11", "jquery": "1.12" },   기준 버전 (낮은 버전 경고 · 버전 못 찾은 파일)
    "rules": { "version-behind": "off", "typo": "warning" }   규칙 끄기(off) · 세기(info · warning)
  }

종료 코드: check 0 문제 없음 · 1 실패 기준에 걸림 · 2 사용법 · 설정 오류
           hook  0 문제 없음 · 2 문제 있음(stderr가 에이전트에게 전달)
`;

const nodeFs: ProjectFs<string> = {
  async readText(at) {
    try {
      return await readFile(at, "utf8");
    } catch {
      return undefined;
    }
  },
  async readDir(at) {
    try {
      return (await readdir(at, { withFileTypes: true })).map((e) => [e.name, e.isDirectory()]);
    } catch {
      return undefined;
    }
  },
  join: (at, ...parts) => join(at, ...parts),
  parent(at) {
    const up = dirname(at);
    return up === at ? undefined : up;
  },
};

async function addBasis(results: CheckResult[], file: string, text: string, project: Project, versions: ProjectVersions, shown: (p: string) => string) {
  const find = basisFinder({ path: file, project, pages: versions, liveSrcs: langOf(file)?.markup ? scriptSrcs(text) : undefined, readText: nodeFs.readText });
  for (const r of results) {
    const b = r.library && r.version ? await find({ library: r.library as Library, version: r.version } as Finding) : undefined;
    if (b) r.basis = { version: `${LIB_LABEL[b.library]} ${shownVersion(b.version)}`, file: shown(b.file), ...(b.line ? { line: b.line } : {}) };
  }
}

const shownPath = (cwd: string, file: string) => relative(cwd, file).replace(/\\/g, "/") || file;

async function collect(roots: string[]): Promise<{ files: string[]; vendors: string[] }> {
  const files: string[] = [];
  const vendors: string[] = [];
  const walk = async (p: string) => {
    let s;
    try {
      s = await stat(p);
    } catch {
      process.stderr.write(`없는 경로: ${p}\n`);
      return;
    }
    if (s.isDirectory()) {
      if (skipDir(basename(p)) && !roots.includes(p)) return;
      for (const e of await readdir(p, { withFileTypes: true })) {
        if (e.isDirectory() ? !skipDir(e.name) : langOf(e.name) || isVendorCandidate(e.name)) await walk(join(p, e.name));
      }
    } else if (s.isFile()) {
      if (s.size <= MAX_BYTES && langOf(p)) files.push(p);
      if (isVendorCandidate(basename(p))) vendors.push(p);
    }
  };
  for (const p of roots) await walk(p);
  return { files, vendors };
}

async function scan(roots: string[]): Promise<{ texts: Map<string, string>; skipped: string[]; external: Map<string, string>; index: ProjectIndex }> {
  const { files, vendors } = await collect(roots);
  const texts = new Map<string, string>();
  for (const file of files) {
    const text = await nodeFs.readText(file);
    if (text !== undefined) texts.set(file, text);
  }
  const vendorFound = new Map<string, Found | undefined>();
  for (const path of vendors) {
    const head = await nodeFs.readText(path);
    vendorFound.set(path, versionFromName(path) ?? (head === undefined ? undefined : versionFromBanner(head)));
  }
  const skipped: string[] = [];
  const external = new Map<string, string>();
  const vendorDirs = vendorDirsOf(vendors);
  for (const [file, text] of texts) {
    if (isThirdParty(file, text, !!langOf(file)?.markup, vendorDirs)) {
      skipped.push(file);
      external.set(file, text);
      texts.delete(file);
    }
  }
  return { texts, skipped, external, index: indexOf({ texts, isMarkup: (p) => !!langOf(p)?.markup, vendors: vendorFound, roots }) };
}

function projectReader() {
  const cache = new Map<string, Promise<Project>>();
  return (file: string) => {
    const dir = dirname(file);
    let p = cache.get(dir);
    if (!p) {
      p = loadProject(nodeFs, dir).catch(() => ({}));
      cache.set(dir, p);
    }
    return p;
  };
}

function configReader() {
  const cache = new Map<string, Promise<LoadedConfig<string>>>();
  return (file: string) => {
    const dir = dirname(file);
    let p = cache.get(dir);
    if (!p) {
      p = findConfig(nodeFs, dir);
      cache.set(dir, p);
    }
    return p;
  };
}

type Format = "text" | "json" | "github";
type Args = { paths: string[]; format: Format; all: boolean; deprecated: boolean; fix: boolean; changed: boolean; base?: string; failOn: "warning" | "info" | "none" };

function parseCheck(rest: string[]): Args | string {
  const args: Args = { paths: [], format: "text", all: false, deprecated: false, fix: false, changed: false, failOn: "warning" };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json") args.format = "json";
    else if (a === "--format") {
      const v = rest[++i];
      if (v !== "text" && v !== "json" && v !== "github") return `--format은 text · json · github 중 하나\n\n${HELP}`;
      args.format = v;
    } else if (a === "--all") args.all = true;
    else if (a === "--deprecated") args.deprecated = true;
    else if (a === "--fix") args.fix = true;
    else if (a === "--changed") args.changed = true;
    else if (a === "--base") {
      const v = rest[++i];
      if (!v || v.startsWith("-")) return `--base에는 브랜치 이름 (예: --base origin/main)\n\n${HELP}`;
      args.base = v;
    }
    else if (a === "--fail-on") {
      const v = rest[++i];
      if (v !== "warning" && v !== "info" && v !== "none") return `--fail-on은 warning · info · none 중 하나\n\n${HELP}`;
      args.failOn = v;
    } else if (a === "-h" || a === "--help") return HELP;
    else if (a.startsWith("-")) return `모르는 옵션: ${a}\n\n${HELP}`;
    else args.paths.push(a);
  }
  if (args.paths.length === 0) args.paths.push(".");
  return args;
}

async function runCheck(rest: string[]) {
  const args = parseCheck(rest);
  if (typeof args === "string") {
    process.stdout.write(args);
    process.exitCode = args === HELP ? 0 : 2;
    return;
  }
  const cwd = process.cwd();
  const { texts, skipped, index } = await scan(args.paths.map((p) => resolve(p)));
  const versions = versionsFromIndex(index);
  const projectOf = projectReader();
  const configOf = configReader();
  const used = new Map<string, UsedConfig>();
  const configErrors = new Map<string, string[]>();
  const results: CheckResult[] = [];
  let hidden = 0;
  const fixed = { files: 0, count: 0, skipped: [] as string[] };
  const changed = args.changed || args.base ? changedFiles(cwd, args.base) : undefined;
  if (changed === null) {
    process.stderr.write(args.base ? `--base: git 저장소가 아니거나 ${args.base}를 못 찾음 (CI에서는 checkout에 fetch-depth: 0)\n` : "--changed: git 저장소가 아니거나 git을 실행할 수 없음\n");
    process.exitCode = 2;
    return;
  }
  for (const [file, original] of texts) {
    let text = original;
    if (changed && !changed.has(resolve(file).toLowerCase())) continue;
    const project = await projectOf(file);
    const config = await configOf(file);
    if (config.at) {
      const shown = shownPath(cwd, config.at);
      used.set(shown, { file: shown, baseline: config.baseline, rules: config.rules });
      if (config.errors.length) configErrors.set(shown, config.errors);
    }
    const installed = { ...versions.versionsOf(file), ...project.installed };
    const included = await includedTexts(nodeFs, dirname(file), text);
    const info = { ...project, installed };
    const opts = { resolveSrc: versions.resolveSrc, config, included, mixed: mixedWithout(versions.mixedOf(file), project.installed) };
    if (args.fix) {
      const kind = langOf(file)!;
      const bom = original.startsWith("\uFEFF") ? "\uFEFF" : "";
      const next = fixText(original.slice(bom.length), (t) => analyze(t, kind, info, opts).filter((f) => args.deprecated || !f.quiet));
      if (next.count) {
        // UTF-8이 아니면 글자가 깨짐
        if (!original.includes("\uFFFD")) {
          text = bom + next.text;
          await writeFile(file, text);
          fixed.files++;
          fixed.count += next.count;
        } else fixed.skipped.push(shownPath(cwd, file));
      }
    }
    const found = checkText(shownPath(cwd, file), text, info, opts);
    const visible = args.deprecated ? found : found.filter((r) => !r.deprecated);
    hidden += found.length - visible.length;
    await addBasis(visible, file, text, project, versions, (p) => shownPath(cwd, p));
    results.push(...visible);
  }
  const checked = changed ? [...texts.keys()].filter((f) => changed.has(resolve(f).toLowerCase())).length : texts.size;
  const sum = summarize(results, checked, skipped.map((f) => shownPath(cwd, f)), hidden);
  const configs = [...used.values()];
  const format = { text: formatText, json: formatJson, github: formatGithub }[args.format];
  process.stdout.write(format(results, sum, versions.fallback, configs, { all: args.all }));
  if (args.fix) {
    process.stderr.write(`고침: 파일 ${fixed.files}개 · ${fixed.count}곳\n`);
    if (fixed.skipped.length) process.stderr.write(`UTF-8이 아니라 고치지 않음: ${fixed.skipped.join(", ")}\n`);
  }
  const failed = args.failOn === "warning" ? sum.warnings > 0 : args.failOn === "info" ? results.length > 0 : false;
  process.exitCode = failed ? 1 : 0;
  for (const [file, errors] of configErrors) {
    process.stderr.write(errors.map((e) => `${file}: ${e}`).join("\n") + "\n");
    process.exitCode = 2;
  }
}

const UPGRADE_USAGE = "사용법: keydocs upgrade <라이브러리>@<버전> [폴더] [--only 폴더] [--write] [--json] [--all]\n예: keydocs upgrade jquery@3.7.1 · keydocs upgrade react@19\n";

async function minifiedPlugins(root: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const walk = async (dir: string) => {
    for (const [name, isDir] of (await nodeFs.readDir(dir)) ?? []) {
      const path = join(dir, name);
      if (isDir) {
        if (!skipDir(name)) await walk(path);
      } else if (/\.min\.js$/i.test(name) && (await stat(path)).size <= MAX_BYTES) {
        const text = await nodeFs.readText(path);
        if (text !== undefined && isMinifiedPlugin(path, text)) out.set(path, text);
      }
    }
  };
  await walk(root);
  return out;
}

async function runUpgrade(rest: string[]) {
  const flags = { write: false, json: false, all: false };
  const words: string[] = [];
  let only: string | undefined;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--only") only = rest[++i];
    else if (a === "--write" || a === "--json" || a === "--all") flags[a.slice(2) as keyof typeof flags] = true;
    else words.push(a);
  }
  const [, name, to] = /^([a-z]+)@(\d+(?:\.\d+){0,2})$/i.exec(words[0] ?? "") ?? [];
  const lib = name?.toLowerCase() as Library | undefined;
  if (!lib || !(lib in LIB_LABEL) || words.length > 2 || words.slice(1).some((w) => w.startsWith("-")) || (rest.includes("--only") && !only)) {
    process.stdout.write(UPGRADE_USAGE + `라이브러리: ${Object.keys(LIB_LABEL).join(" · ")}\n`);
    process.exitCode = 2;
    return;
  }
  const root = resolve(words[1] ?? ".");
  const scope = only === undefined ? undefined : resolve(root, only);
  const inScope = (file: string) => !scope || !relative(scope, file).startsWith("..");
  const target = asVersion(to);
  if (notReleased(lib, target)) {
    process.stderr.write(formatPlan(planUpgrade([], lib, target)));
    process.exitCode = 2;
    return;
  }
  const { texts, external, index } = await scan([root]);
  const minified = await minifiedPlugins(root);
  index.scripts.push(...minified.keys());
  const versions = versionsFromIndex(index);
  const projectOf = projectReader();
  const configOf = configReader();

  const files = await upgradeFiles(lib, { texts, external, minified, versions, projectOf, configOf, inScope, shown: (p) => shownPath(root, p) });

  if (flags.write) {
    let changed = 0;
    let count = 0;
    for (const { path, file } of files) {
      const next = prepare(file, lib, target);
      // UTF-8이 아니면 글자가 깨짐
      if (!next.count || file.text.includes("\uFFFD")) continue;
      await writeFile(path, (texts.get(path)?.startsWith("\uFEFF") ? "\uFEFF" : "") + next.text);
      file.text = next.text;
      changed++;
      count += next.count;
    }
    process.stderr.write(`1단계 고침: 파일 ${changed}개 · ${count}곳. 지금 버전에서 확인 후 먼저 배포\n`);
  }
  const plan = planUpgrade(files.map((f) => f.file), lib, target);
  process.stdout.write(flags.json ? JSON.stringify(plan, null, 2) + "\n" : formatPlan(plan, { all: flags.all }));
  process.exitCode = plan.items.some((i) => i.phase !== "later") ? 1 : 0;
}

function changedFiles(cwd: string, base?: string): Set<string> | null {
  const git = (args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  try {
    const top = git(["rev-parse", "--show-toplevel"]).trim();
    const list = [
      ...git(["diff", "--name-only", "HEAD"]).split("\n"),
      ...git(["ls-files", "--others", "--exclude-standard"]).split("\n"),
      ...(base ? git(["diff", "--name-only", "--diff-filter=d", `${base}...HEAD`]).split("\n") : []),
    ];
    return new Set(list.filter(Boolean).map((p) => resolve(top, p).toLowerCase()));
  } catch {
    return null;
  }
}

function readStdin(): Promise<string> {
  return new Promise((ok) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => ok(data));
  });
}

function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16);
}

async function cachedIndex(root: string): Promise<ProjectIndex> {
  const file = join(tmpdir(), "keydocs", `index-${hash(root.toLowerCase())}.json`);
  try {
    const s = await stat(file);
    if (Date.now() - s.mtimeMs < INDEX_TTL_MS) return JSON.parse(await readFile(file, "utf8")) as ProjectIndex;
  } catch {
  }
  const { index } = await scan([root]);
  try {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(index));
  } catch {
  }
  return index;
}

async function runHook() {
  let input: HookInput;
  try {
    input = JSON.parse(await readStdin()) as HookInput;
  } catch {
    return; // 에이전트 작업은 막지 않음
  }
  const file = input.tool_input?.file_path;
  if (!file || !langOf(file)) return;
  const text = await nodeFs.readText(file);
  if (text === undefined || isExternalCode(text) || isLibraryFile(file)) return;

  const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || dirname(file));
  const index = await cachedIndex(root);
  if (langOf(file)?.markup) index.pages = [...index.pages.filter(([p]) => p !== file), [file, scriptSrcs(text)]];
  const versions = versionsFromIndex(index);
  const project = await projectReader()(file);
  const installed = { ...versions.versionsOf(file), ...project.installed };
  const rel = shownPath(root, file);
  const shown = rel.startsWith("..") ? file.replace(/\\/g, "/") : rel;
  const config = await findConfig(nodeFs, dirname(file));
  const included = await includedTexts(nodeFs, dirname(file), text);
  const all = checkText(shown, text, { ...project, installed }, { resolveSrc: versions.resolveSrc, config, included, mixed: mixedWithout(versions.mixedOf(file), project.installed) });
  const results = onlyEdited(all.filter((r) => !r.deprecated), text, editedRanges(input, text));
  if (results.length === 0) return;
  await addBasis(results, file, text, project, versions, (p) => shownPath(root, p));
  process.stderr.write(hookMessage(shown, results) + "\n");
  process.exitCode = 2;
}

/** 홈, 드라이브 최상위 제외 */
const tooBroad = (root: string) => resolve(root) === resolve(homedir()) || dirname(resolve(root)) === resolve(root);

async function projectInfo(root: string) {
  const npm = (await nodeFs.readText(join(root, "package.json"))) !== undefined;
  const [index, installed, config] = await Promise.all([cachedIndex(root), npm ? installedVersions(nodeFs, root) : {}, findConfig(nodeFs, root)]);
  return { libs: projectLibs(index, installed), config };
}

async function runSession() {
  let input: { cwd?: string } = {};
  if (!process.stdin.isTTY) {
    try {
      input = JSON.parse(await readStdin()) as { cwd?: string };
    } catch {
    }
  }
  // 빈 문자열도 있어서 ?? 대신 ||
  const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (tooBroad(root)) return;
  const { libs, config } = await projectInfo(root);
  const text = sessionContext(libs, config);
  if (!text) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } }) + "\n");
}

async function runInit(rest: string[]) {
  const root = resolve(rest.find((a) => !a.startsWith("-")) ?? ".");
  const { libs } = await projectInfo(root);
  if (!libs.length) {
    process.stdout.write("찾은 라이브러리 없음 (node_modules · <script src> · 라이브러리 파일): AGENTS.md 안 만듦\n");
    return;
  }
  const file = join(root, "AGENTS.md");
  const existing = await nodeFs.readText(file);
  const block = rulesBlock({ libs: libs.map((l) => ({ lib: l.lib, version: l.version })), conventions: previousChoices(existing).conventions ?? [] });
  await writeFile(file, upsertBlock(existing, block));
  const names = libs.map((l) => `${LIB_LABEL[l.lib]} ${shownVersion(l.version)}`).join(" · ");
  process.stdout.write(`✓ ${shownPath(process.cwd(), file)}: ${names}\n  Cursor · Copilot · Codex가 읽음. Claude Code는 keydocs 플러그인이 세션 시작 때 알려 줌\n`);
}

async function runConfig(rest: string[]) {
  const unknown = rest.find((a) => a.startsWith("-") && a !== "--write");
  if (unknown) {
    process.stdout.write(`모르는 옵션: ${unknown}\n\n${HELP}`);
    process.exitCode = 2;
    return;
  }
  const root = resolve(rest.find((a) => !a.startsWith("-")) ?? ".");
  const file = join(root, CONFIG_FILE);
  const text = await nodeFs.readText(file);
  const { baseline, errors } = readBaseline(text);
  if (errors.length) {
    process.stderr.write(errors.map((e) => `${shownPath(process.cwd(), file)}: ${e}`).join("\n") + "\n");
    process.exitCode = 2;
    return;
  }
  const rows = compareBaseline(await detectLibs(nodeFs, root, (p) => p), baseline);
  if (!rows.length) {
    process.stdout.write("프로젝트에서 라이브러리 버전을 찾지 못함 (node_modules · <script src> · 라이브러리 파일)\n");
    return;
  }
  for (const r of rows) {
    const mark = r.status === "same" ? "같음" : r.status === "add" ? "추가" : "다름";
    const change = r.status === "differs" ? `${r.current} → ${r.found}` : r.found;
    const others = r.info.others?.map(([v, n]) => `${shownVersion(v)} ${n}개 페이지`).join(" · ");
    process.stdout.write(`${mark}  ${LIB_LABEL[r.lib]} ${change}  (${r.info.where}${others ? ` · 다른 버전: ${others}` : ""})\n`);
  }
  const changes = rows.filter((r) => r.status !== "same");
  if (!changes.length) {
    process.stdout.write(`✓ ${CONFIG_FILE}이 프로젝트 버전과 같음\n`);
  } else if (rest.includes("--write")) {
    await writeFile(file, applyBaseline(text, changes));
    process.stdout.write(`✓ ${shownPath(process.cwd(), file)} 저장\n`);
  } else {
    process.stdout.write("반영하려면: keydocs config --write\n");
    process.exitCode = 1;
  }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "check") return runCheck(rest);
  if (cmd === "hook") return runHook();
  if (cmd === "session") return runSession();
  if (cmd === "upgrade") return runUpgrade(rest);
  if (cmd === "init") return runInit(rest);
  if (cmd === "config") return runConfig(rest);
  process.stdout.write(HELP);
  process.exitCode = cmd === undefined || cmd === "-h" || cmd === "--help" ? 0 : 2;
}

main().catch((e) => {
  process.stderr.write(`keydocs 오류: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
});
