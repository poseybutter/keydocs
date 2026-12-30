import { readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../src/data/advisories.json", import.meta.url);
const PACKAGES = {
  swiper: ["swiper"],
  gsap: ["gsap"],
  lenis: ["lenis", "@studio-freight/lenis"],
  jquery: ["jquery"],
  react: ["react", "react-dom", "react-server-dom-webpack"],
  sass: ["sass"],
};
const TYPES = [
  [/remote code execution|\bRCE\b/i, "rce"],
  [/denial of service/i, "dos"],
  [/prototype pollution/i, "prototype"],
  [/cross-site scripting|\bXSS\b/i, "xss"],
  [/source code exposure/i, "exposure"],
];
const stable = (v) => (v === "0" ? "0.0.0" : v.split("-")[0]);

function rangesOf(vuln, name) {
  const out = [];
  for (const a of vuln.affected) {
    if (a.package.name !== name || a.package.ecosystem !== "npm") continue;
    for (const r of a.ranges ?? []) {
      let from;
      for (const e of r.events) {
        if (e.introduced !== undefined) from = stable(e.introduced);
        if (e.fixed !== undefined && from !== stable(e.fixed)) out.push([from, stable(e.fixed)]);
        if (e.last_affected !== undefined) throw new Error(`${vuln.id}: last_affected 처리 필요`);
      }
      if (r.events.every((e) => e.fixed === undefined)) out.push([from, null]);
    }
  }
  return out;
}

async function load(library, name) {
  const res = await fetch("https://api.osv.dev/v1/query", { method: "POST", body: JSON.stringify({ package: { name, ecosystem: "npm" } }) });
  if (!res.ok) throw new Error(`OSV ${res.status} (${name})`);
  const { vulns = [] } = await res.json();
  return vulns
    .filter((v) => !v.withdrawn && v.id.startsWith("GHSA-"))
    .map((v) => ({
      id: v.id,
      cve: v.aliases?.find((a) => a.startsWith("CVE-")),
      library,
      package: name,
      severity: (v.database_specific?.severity ?? "").toLowerCase(),
      type: TYPES.find(([re]) => re.test(v.summary))?.[1] ?? "other",
      summary: v.summary,
      ranges: rangesOf(v, name),
    }))
    .filter((v) => v.ranges.length);
}

const items = (await Promise.all(Object.entries(PACKAGES).flatMap(([lib, names]) => names.map((n) => load(lib, n))))).flat().sort((a, b) => (a.id < b.id ? -1 : 1));

if (process.argv.includes("--check")) {
  const saved = JSON.parse(readFileSync(OUT, "utf8"));
  const before = new Map(saved.items.map((i) => [i.id + i.package, JSON.stringify(i)]));
  const changed = items.filter((i) => before.get(i.id + i.package) !== JSON.stringify(i));
  const gone = saved.items.filter((i) => !items.some((n) => n.id === i.id && n.package === i.package));
  for (const i of changed) console.log(`새 기록 또는 변경: ${i.package} ${i.id} ${i.summary}`);
  for (const i of gone) console.log(`없어진 기록: ${i.package} ${i.id}`);
  if (changed.length || gone.length) {
    console.log("npm run build:advisories 실행 후 커밋");
    process.exit(1);
  }
  console.log(`취약점 기록 최신 (${items.length}건)`);
} else {
  writeFileSync(OUT, JSON.stringify({ checkedAt: new Date().toISOString().slice(0, 10), items }, null, 1) + "\n");
  console.log(`취약점 ${items.length}건 저장`);
}
