// keydocs check: 터미널 · CI · AI 에이전트 훅에서 쓰는 검사 명령 (VS Code 없이 Node만)
// node keydocs.cjs check [경로...] [--json] [--fail-on warning|info|none]
// 결과는 사람용(파일:줄:칸) 또는 JSON, 실패 기준에 걸리면 종료 코드 1 → 에이전트가 보고 스스로 고침
import { readFile, readdir, stat } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { checkText, formatJson, formatText, langOf, summarize, type CheckResult } from "./check";
import { loadProject, type Project, type ProjectFs } from "./project";
import { isVendorCandidate, pickVersions, scriptSrcs, srcTail, versionFromBanner, versionFromName, type Detected, type Evidence, type Found } from "./vendor";

/** 안 들어가는 폴더: 설치물 · 빌드 결과. 점(.)으로 시작하는 폴더(.git · .metadata 같은 도구 폴더)도 */
const SKIP_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", ".next", ".nuxt", ".svelte-kit", ".output", ".cache", "vendor", "target"]);
const skipDir = (name: string) => SKIP_DIRS.has(name) || name.startsWith(".");
/** 이보다 큰 파일은 번들 · 생성물로 보고 건너뜀 */
const MAX_BYTES = 1_000_000;

const HELP = `keydocs check: AI가 쓴 프론트엔드 코드의 옛 문법 · 설치 버전에 없는 옵션 검사

사용법
  keydocs check [경로...]          파일 · 폴더 검사 (기본: 지금 폴더)
  keydocs check src --json         JSON 출력 (에이전트 · CI용)
  keydocs check --fail-on info     정보도 실패로 (기본 warning, none이면 항상 성공)

종료 코드: 0 문제 없음 · 1 실패 기준에 걸림 · 2 사용법 오류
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

/** 경로들 → 검사할 파일 목록 (폴더는 안까지) */
async function collect(paths: string[]): Promise<{ files: string[]; vendors: string[] }> {
  const out: string[] = [];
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
      if (s.size <= MAX_BYTES && langOf(p)) out.push(p);
      if (isVendorCandidate(basename(p))) vendors.push(p);
    }
  };
  const roots = paths.map((p) => resolve(p));
  for (const p of roots) await walk(p);
  return { files: out, vendors };
}

/**
 * npm 없는 프로젝트의 라이브러리 버전: 마크업 <script src>가 가리키는 파일 · 주소 → 없으면 폴더의 라이브러리 파일
 * (규칙은 vendor.ts pickVersions: 실제로 불러오는 것 우선, 여러 개면 가장 낮은 버전)
 */
async function detectVendored(files: string[], vendors: string[], texts: Map<string, string>): Promise<Detected> {
  const evidence: Evidence[] = [];
  const cache = new Map<string, Found | undefined>();
  const fromFile = async (path: string) => {
    if (!cache.has(path)) {
      const text = await nodeFs.readText(path);
      cache.set(path, versionFromName(path) ?? (text === undefined ? undefined : versionFromBanner(text)));
    }
    return cache.get(path);
  };
  const keys = vendors.map((path) => ({ path, key: "/" + path.replace(/\\/g, "/").toLowerCase() }));

  for (const file of files) {
    if (!langOf(file)?.markup) continue;
    for (const src of scriptSrcs(texts.get(file) ?? "")) {
      const byName = versionFromName(src);
      if (byName) {
        evidence.push({ ...byName, via: "script", source: src });
        continue;
      }
      // 주소 끝 경로가 맞는 파일 (앞의 컨텍스트 경로 /webzine 같은 건 한 칸씩 떼며 다시, 최소 2칸)
      const parts = srcTail(src).split("/");
      for (let i = 0; i <= parts.length - 2; i++) {
        const tail = "/" + parts.slice(i).join("/");
        const hits = keys.filter((k) => k.key.endsWith(tail));
        if (hits.length === 0) continue;
        for (const h of hits) {
          const found = await fromFile(h.path);
          if (found) evidence.push({ ...found, via: "script", source: src });
        }
        break;
      }
    }
  }
  for (const path of vendors) {
    const found = await fromFile(path);
    if (found) evidence.push({ ...found, via: "file", source: path });
  }
  return pickVersions(evidence);
}

type Args = { paths: string[]; json: boolean; failOn: "warning" | "info" | "none" };

function parse(argv: string[]): Args | string {
  const [cmd, ...rest] = argv;
  if (cmd !== "check") return HELP;
  const args: Args = { paths: [], json: false, failOn: "warning" };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json") args.json = true;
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

async function main() {
  const args = parse(process.argv.slice(2));
  if (typeof args === "string") {
    process.stdout.write(args);
    process.exitCode = args === HELP ? 0 : 2;
    return;
  }
  const cwd = process.cwd();
  const { files, vendors } = await collect(args.paths);
  const texts = new Map<string, string>();
  for (const file of files) {
    const text = await nodeFs.readText(file);
    if (text !== undefined) texts.set(file, text);
  }
  const detected = await detectVendored(files, vendors, texts);
  const vendored = Object.fromEntries(Object.values(detected).map((e) => [e.lib, e.version]));
  // 폴더마다 설치 버전 · 타입 한 번만 읽기
  const projects = new Map<string, Promise<Project>>();
  const projectOf = (file: string) => {
    const dir = dirname(file);
    let p = projects.get(dir);
    if (!p) {
      p = loadProject(nodeFs, dir).catch(() => ({}));
      projects.set(dir, p);
    }
    return p;
  };

  const results: CheckResult[] = [];
  for (const [file, text] of texts) {
    const shown = relative(cwd, file).replace(/\\/g, "/") || file;
    const project = await projectOf(file);
    // node_modules에서 찾은 버전이 파일에서 찾은 버전보다 우선
    results.push(...checkText(shown, text, { ...project, installed: { ...vendored, ...project.installed } }));
  }
  const sum = summarize(results, files.length);
  process.stdout.write(args.json ? formatJson(results, sum, detected) : formatText(results, sum, detected));
  const failed = args.failOn === "warning" ? sum.warnings > 0 : args.failOn === "info" ? results.length > 0 : false;
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  process.stderr.write(`keydocs check 오류: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 2;
});
