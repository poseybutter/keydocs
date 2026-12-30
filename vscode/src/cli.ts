// keydocs CLI: 터미널 · CI · AI 에이전트 훅에서 쓰는 검사 명령 (VS Code 없이 Node만)
//   keydocs check [경로...] [--json] [--fail-on warning|info|none]   폴더 · 파일 검사
//   keydocs hook                                                     Claude Code PostToolUse 훅 (stdin JSON)
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { analyze, checkText, formatGithub, formatJson, formatText, langOf, summarize, type CheckResult, type UsedConfig } from "./check";
import { applyBaseline, compareBaseline, detectLibs, readBaseline, SKIP_DIRS } from "./baseline";
import { fixText } from "./fix";
import { asVersion, CONFIG_FILE, findConfig, type LoadedConfig } from "./config";
import { editedRanges, hookMessage, onlyEdited, type HookInput } from "./hook";
import { includedTexts } from "./include";
import { isMinifiedPlugin } from "./minified";
import { mixedWithout } from "./mixed";
import { installedVersions, loadProject, type Project, type ProjectFs } from "./project";
import { LIB_LABEL } from "./lint";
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
} from "./vendor";

/** 안 들어가는 폴더: 설치물 · 빌드 결과 · 테스트 샘플(SKIP_DIRS, baseline.ts). 점(.)으로 시작하는 폴더(.git · .metadata)도. 검사 경로로 직접 주면 검사 */
const skipDir = (name: string) => SKIP_DIRS.has(name) || name.startsWith(".");
/** 이보다 큰 파일은 번들 · 생성물로 보고 건너뜀 */
const MAX_BYTES = 1_000_000;
/** 훅 색인 캐시 유효 시간: 라이브러리 파일 · 페이지 <script>가 바뀌어도 이 안에는 옛 색인 (고친 페이지 자신은 늘 새로 읽음) */
const INDEX_TTL_MS = 10 * 60 * 1000;

const HELP = `keydocs: AI가 쓴 프론트엔드 코드 검수 (옛 문법 · 버전 안 맞는 옵션 · 기준보다 낮은 라이브러리)

사용법
  keydocs check [경로...]          파일 · 폴더 검사 (기본: 지금 폴더)
  keydocs check src --json         JSON 출력 (에이전트 · CI용)
  keydocs check --fix              확실한 것만 자동으로 고치기 (오타 추측은 제외)
  keydocs check --all              같은 내용 10곳 이상도 묶지 않고 전부
  keydocs check --format github    GitHub Actions: PR 화면 해당 줄에 경고 표시
  keydocs check --fail-on info     정보도 실패로 (기본 warning, none이면 항상 성공)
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

const shownPath = (cwd: string, file: string) => relative(cwd, file).replace(/\\/g, "/") || file;

/** 경로들 → 검사할 파일 · 라이브러리 파일 목록 (폴더는 안까지) */
async function collect(roots: string[]): Promise<{ files: string[]; vendors: string[] }> {
  const files: string[] = [];
  /** 버전을 읽어 볼 라이브러리 파일 (.min.js 포함, 검사는 안 함) */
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

/**
 * 프로젝트 읽기: 검사할 글자들 + 버전 색인.
 * 복사해 넣은 외부 라이브러리 · SDK(맨 위 라이선스 주석)와 라이브러리 예제 · 데모 페이지는 팀 코드 검사 · 버전 근거에서 빼요
 */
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
  /** 건너뛴 외부 코드의 글자 (버전 올리기 계획에서 플러그인 확인용) */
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

/** 폴더마다 node_modules 설치 버전 · 타입 한 번만 읽기 */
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

/** 폴더마다 가장 가까운 keydocs.json 한 번만 읽기 */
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

/* ── check ───────────────────────────────────────────── */

type Format = "text" | "json" | "github";
type Args = { paths: string[]; format: Format; all: boolean; fix: boolean; changed: boolean; base?: string; failOn: "warning" | "info" | "none" };

function parseCheck(rest: string[]): Args | string {
  const args: Args = { paths: [], format: "text", all: false, fix: false, changed: false, failOn: "warning" };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json") args.format = "json";
    else if (a === "--format") {
      const v = rest[++i];
      if (v !== "text" && v !== "json" && v !== "github") return `--format은 text · json · github 중 하나\n\n${HELP}`;
      args.format = v;
    } else if (a === "--all") args.all = true;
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
  /** 쓴 keydocs.json (경로 → 설정), 잘못 쓴 부분 */
  const used = new Map<string, UsedConfig>();
  const configErrors = new Map<string, string[]>();
  const results: CheckResult[] = [];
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
    // node_modules에서 찾은 버전이 파일 · 페이지에서 찾은 버전보다 우선 (keydocs.json 기준 버전은 그 아래, checkText에서)
    const installed = { ...versions.versionsOf(file), ...project.installed };
    const included = await includedTexts(nodeFs, dirname(file), text);
    const info = { ...project, installed };
    const opts = { resolveSrc: versions.resolveSrc, config, included, mixed: mixedWithout(versions.mixedOf(file), project.installed) };
    if (args.fix) {
      const kind = langOf(file)!;
      const bom = original.startsWith("\uFEFF") ? "\uFEFF" : "";
      const next = fixText(original.slice(bom.length), (t) => analyze(t, kind, info, opts));
      if (next.count) {
        // UTF-8이 아닌 파일(EUC-KR 등)은 다시 쓰면 글자가 깨져서 건드리지 않아요
        if (!original.includes("\uFFFD")) {
          text = bom + next.text;
          await writeFile(file, text);
          fixed.files++;
          fixed.count += next.count;
        } else fixed.skipped.push(shownPath(cwd, file));
      }
    }
    results.push(...checkText(shownPath(cwd, file), text, info, opts));
  }
  const checked = changed ? [...texts.keys()].filter((f) => changed.has(resolve(f).toLowerCase())).length : texts.size;
  const sum = summarize(results, checked, skipped.map((f) => shownPath(cwd, f)));
  const configs = [...used.values()];
  const format = { text: formatText, json: formatJson, github: formatGithub }[args.format];
  process.stdout.write(format(results, sum, versions.fallback, configs, { all: args.all }));
  if (args.fix) {
    process.stderr.write(`고침: 파일 ${fixed.files}개 · ${fixed.count}곳\n`);
    if (fixed.skipped.length) process.stderr.write(`UTF-8이 아니라 고치지 않음: ${fixed.skipped.join(", ")}\n`);
  }
  const failed = args.failOn === "warning" ? sum.warnings > 0 : args.failOn === "info" ? results.length > 0 : false;
  process.exitCode = failed ? 1 : 0;
  // 설정을 잘못 쓰면 그 부분은 빼고 검사했지만, 모르고 넘어가지 않게 실패(2)
  for (const [file, errors] of configErrors) {
    process.stderr.write(errors.map((e) => `${file}: ${e}`).join("\n") + "\n");
    process.exitCode = 2;
  }
}

/* ── upgrade ─────────────────────────────────────────── */

const UPGRADE_USAGE = "사용법: keydocs upgrade <라이브러리>@<버전> [폴더] [--only 폴더] [--write] [--json] [--all]\n예: keydocs upgrade jquery@3.7.1 · keydocs upgrade react@19\n";

/** 폴더 안 압축된 jQuery 플러그인들 (경로 → 글자) */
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

/** 버전 올리기 미리 보기. 종료 코드 0 새로 깨지는 곳 없음 · 1 있음 · 2 사용법 */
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
  // 아직 안 나온 버전: "깨지는 곳 없음"으로 읽히지 않게 사용법 오류와 같은 코드로
  if (notReleased(lib, target)) {
    process.stderr.write(formatPlan(planUpgrade([], lib, target)));
    process.exitCode = 2;
    return;
  }
  const { texts, external, index } = await scan([root]);
  const minified = await minifiedPlugins(root);
  // 어느 페이지가 불러오는지 알 수 있게 색인에도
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
      // UTF-8이 아닌 파일(EUC-KR 등)은 다시 쓰면 글자가 깨져서 안 건드려요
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

/**
 * git에서 바뀐 파일 (커밋 안 한 수정 · 스테이징 · 새 파일). base가 있으면 base 브랜치와 갈라진 뒤 바뀐 것도 (PR · CI용: 체크아웃한 상태라 커밋 안 한 변경이 없음).
 * 절대 경로 소문자. git이 아니거나 base를 못 찾으면 null
 */
function changedFiles(cwd: string, base?: string): Set<string> | null {
  const git = (args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  try {
    const top = git(["rev-parse", "--show-toplevel"]).trim();
    const list = [
      ...git(["diff", "--name-only", "HEAD"]).split("\n"),
      ...git(["ls-files", "--others", "--exclude-standard"]).split("\n"),
      // A...HEAD: base와 갈라진 지점부터 HEAD까지 (base 쪽 새 커밋은 안 섞임). 지운 파일은 빼요
      ...(base ? git(["diff", "--name-only", "--diff-filter=d", `${base}...HEAD`]).split("\n") : []),
    ];
    return new Set(list.filter(Boolean).map((p) => resolve(top, p).toLowerCase()));
  } catch {
    return null;
  }
}

/* ── hook ────────────────────────────────────────────── */

function readStdin(): Promise<string> {
  return new Promise((ok) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => ok(data));
  });
}

/** 같은 글자 → 같은 숫자 (캐시 파일 이름용, FNV-1a) */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16);
}

/** 프로젝트 버전 색인: 임시 폴더 캐시 → 없거나 오래됐으면 새로 훑기 (큰 프로젝트도 파일 고칠 때마다 수십 초 안 걸리게) */
async function cachedIndex(root: string): Promise<ProjectIndex> {
  const file = join(tmpdir(), "keydocs", `index-${hash(root.toLowerCase())}.json`);
  try {
    const s = await stat(file);
    if (Date.now() - s.mtimeMs < INDEX_TTL_MS) return JSON.parse(await readFile(file, "utf8")) as ProjectIndex;
  } catch {
    /* 없으면 새로 */
  }
  const { index } = await scan([root]);
  try {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(index));
  } catch {
    /* 캐시를 못 써도 검사는 계속 */
  }
  return index;
}

async function runHook() {
  let input: HookInput;
  try {
    input = JSON.parse(await readStdin()) as HookInput;
  } catch {
    return; // 훅 입력이 아니면 조용히 통과 (에이전트 작업을 막지 않게)
  }
  const file = input.tool_input?.file_path;
  if (!file || !langOf(file)) return;
  const text = await nodeFs.readText(file);
  if (text === undefined || isExternalCode(text) || isLibraryFile(file)) return;

  const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || dirname(file));
  const index = await cachedIndex(root);
  // 고친 파일이 페이지면 <script>는 지금 글자로 (캐시는 고치기 전일 수 있어서)
  if (langOf(file)?.markup) index.pages = [...index.pages.filter(([p]) => p !== file), [file, scriptSrcs(text)]];
  const versions = versionsFromIndex(index);
  const project = await projectReader()(file);
  const installed = { ...versions.versionsOf(file), ...project.installed };
  // 프로젝트 밖 파일은 ../../ 대신 그대로
  const rel = shownPath(root, file);
  const shown = rel.startsWith("..") ? file.replace(/\\/g, "/") : rel;
  // keydocs.json을 잘못 쓴 부분은 빼고 적용 (훅에서는 에이전트 작업을 막지 않게 오류로 안 멈춤)
  const config = await findConfig(nodeFs, dirname(file));
  const included = await includedTexts(nodeFs, dirname(file), text);
  const all = checkText(shown, text, { ...project, installed }, { resolveSrc: versions.resolveSrc, config, included, mixed: mixedWithout(versions.mixedOf(file), project.installed) });
  const results = onlyEdited(all, text, editedRanges(input, text));
  if (results.length === 0) return;
  process.stderr.write(hookMessage(shown, results) + "\n");
  process.exitCode = 2;
}

/* ── session · init ─────────────────────────────────── */

/** 프로젝트로 보기 어려운 곳(홈 · 드라이브 맨 위)은 안 훑어요: 세션 시작이 느려지지 않게 */
const tooBroad = (root: string) => resolve(root) === resolve(homedir()) || dirname(resolve(root)) === resolve(root);

async function projectInfo(root: string) {
  // node_modules는 프로젝트 폴더에 package.json이 있을 때만 (없으면 위로 올라가다 바깥 폴더 · 홈의 node_modules를 잘못 읽음)
  const npm = (await nodeFs.readText(join(root, "package.json"))) !== undefined;
  const [index, installed, config] = await Promise.all([cachedIndex(root), npm ? installedVersions(nodeFs, root) : {}, findConfig(nodeFs, root)]);
  return { libs: projectLibs(index, installed), config };
}

/** SessionStart 훅: 찾은 버전이 있을 때만 additionalContext. 어떤 경우에도 세션을 막지 않음 */
async function runSession() {
  let input: { cwd?: string } = {};
  if (!process.stdin.isTTY) {
    try {
      input = JSON.parse(await readStdin()) as { cwd?: string };
    } catch {
      /* 훅 입력이 아니어도 지금 폴더로 */
    }
  }
  // 빈 값("")은 없는 걸로 (??는 빈 글자를 그대로 써서 엉뚱한 폴더를 훑음)
  const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
  if (tooBroad(root)) return;
  const { libs, config } = await projectInfo(root);
  const text = sessionContext(libs, config);
  if (!text) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } }) + "\n");
}

/** AGENTS.md keydocs 구간 만들기 · 바꾸기 (지난번 컨벤션 선택은 유지) */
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

/** keydocs.json 기준 버전 비교 · 반영. 종료 코드 0 같음 · 1 다름(반영 안 함) · 2 사용법 · 파일 오류 */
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
  // 훅에서 keydocs 자체 오류로 에이전트 작업을 막지 않게 1(비차단 오류)
  process.exitCode = 1;
});
