// 에이전트에게 미리 알려 줄 프로젝트 버전 (SessionStart 훅 · keydocs init)
import type { Library } from "../../src/types/item";
import type { KeydocsConfig } from "./config";
import { LIB_LABEL } from "./lint";
import { ruleLine, rulesFor } from "./rules";
import { shownVersion, VENDOR_LIBS, versionsFromIndex, type ProjectIndex, type VendorLib } from "./vendor";

export type LibInfo = {
  lib: Library;
  version: string;
  where: string;
  /** 다른 버전 → 페이지 수 */
  others?: [string, number][];
};

export function projectLibs(ix: ProjectIndex, installed: Partial<Record<Library, string>> = {}): LibInfo[] {
  const v = versionsFromIndex(ix);
  const counts = new Map<VendorLib, Map<string, number>>();
  for (const [, srcs] of ix.pages) {
    const seen = new Set<string>();
    for (const src of srcs) {
      const f = v.resolveSrc(src);
      if (!f || seen.has(`${f.lib}@${f.version}`)) continue;
      seen.add(`${f.lib}@${f.version}`);
      const m = counts.get(f.lib) ?? new Map<string, number>();
      m.set(f.version, (m.get(f.version) ?? 0) + 1);
      counts.set(f.lib, m);
    }
  }
  const out: LibInfo[] = [];
  for (const lib of VENDOR_LIBS) {
    const npm = installed[lib];
    const e = v.fallback[lib];
    const pages = counts.get(lib);
    if (npm) {
      out.push({ lib, version: npm, where: "node_modules", others: pages ? [...pages].filter(([ver]) => ver !== npm) : undefined });
      continue;
    }
    if (!e) continue;
    const n = pages?.get(e.version);
    const others = pages ? [...pages].filter(([ver]) => ver !== e.version) : [];
    out.push({ lib, version: e.version, where: e.via === "script" && n ? `<script src> ${n}개 페이지` : "라이브러리 파일", others: others.length ? others : undefined });
  }
  // npm으로만 확인하는 라이브러리
  for (const lib of ["next", "react", "sass", "tailwind"] as const) if (installed[lib]) out.push({ lib, version: installed[lib]!, where: "node_modules" });
  return out.map((l) => (l.others?.length ? l : { ...l, others: undefined }));
}

/** Claude Code 제한(1만 자)보다 여유 있게 설정 */
const MAX = 6000;

export function sessionContext(libs: LibInfo[], config?: KeydocsConfig): string {
  const base = Object.entries(config?.baseline ?? {});
  if (!libs.length && !base.length) return "";
  const lines = ["keydocs: 이 프로젝트의 프론트엔드 라이브러리 버전 (코드를 짜기 전에 확인)", ""];
  for (const l of libs) {
    if (!l.others?.length) {
      lines.push(`- ${LIB_LABEL[l.lib]} ${shownVersion(l.version)} (${l.where})`);
      continue;
    }
    // 버전이 섞이면 하나로 정하지 않고 많은 순으로 표시
    const main = l.where === "node_modules" ? `${shownVersion(l.version)} (node_modules)` : undefined;
    const pages = [...(main ? [] : [[l.version, Number(/(\d+)개 페이지/.exec(l.where)?.[1] ?? 0)] as [string, number]]), ...l.others].sort((a, b) => b[1] - a[1]);
    const shown = pages.slice(0, 3).map(([ver, n]) => `${shownVersion(ver)} ${n}개 페이지`);
    const rest = pages.length - shown.length;
    lines.push(`- ${LIB_LABEL[l.lib]}: 페이지마다 다름 (${[...(main ? [main] : []), ...shown].join(" · ")}${rest > 0 ? ` 외 ${rest}개 버전` : ""})`);
  }
  if (base.length) lines.push(`- 기준 버전 (keydocs.json): ${base.map(([lib, ver]) => `${LIB_LABEL[lib as Library]} ${ver}`).join(" · ")}`);
  lines.push(
    "",
    "지킬 것",
    "- 새로 넣는 <script src> · import · CDN 주소의 버전은 위 버전 그대로. 기억하는 다른 버전으로 바꾸지 말 것",
    ...(libs.some((l) => l.others?.length)
      ? ["- 버전이 페이지마다 다른 라이브러리는 고치는 페이지가 불러오는 버전을 따르기. 새 페이지에 쓸 버전은 사용자에게 확인"]
      : []),
    "- 버전을 올리거나 내려야 하면 먼저 사용자에게 묻기",
    "- 옵션 · 메서드 이름은 위 버전 공식 문서에 있는 것만. 모르면 지어내지 말 것"
  );
  const ruleLines: string[] = [];
  for (const l of libs) {
    const seen = new Set<string>();
    const rules = rulesFor(l.lib, l.version)
      .map((r) => ruleLine(r, l.version))
      .filter((r) => !seen.has(r) && seen.add(r));
    if (rules.length) ruleLines.push("", `${LIB_LABEL[l.lib]} ${shownVersion(l.version)}에서 쓰지 말 것`, ...rules);
  }
  let text = lines.join("\n");
  for (const line of ruleLines) {
    if (text.length + line.length + 1 > MAX) {
      text += "\n- (이하 생략: keydocs check로 확인)";
      break;
    }
    text += "\n" + line;
  }
  return text;
}
