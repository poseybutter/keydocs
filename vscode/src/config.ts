// keydocs.json: 상위 폴더로 올라가며 가장 가까운 파일 하나. 에디터 설정보다 우선
import { legacyRules } from "../../src/data/legacy";
import { tr } from "./messages";
import { A11Y_RULE_IDS } from "./a11y";
import type { Library } from "../../src/types/item";
import { LIB_LABEL, type Severity } from "./lint";
import type { ProjectFs } from "./project";

export const CONFIG_FILE = "keydocs.json";

export type RuleLevel = "off" | Severity;
export type Baseline = Partial<Record<Library, string>>;
export type KeydocsConfig = {
  /** 낮은 버전 알림 기준, 버전을 못 찾은 파일의 버전 */
  baseline: Baseline;
  rules: Record<string, RuleLevel>;
};

export type LoadedConfig<D> = KeydocsConfig & {
  at?: D;
  /** 해당 부분만 제외하고 적용 */
  errors: string[];
};

const LEVELS: RuleLevel[] = ["off", "info", "warning"];
const LIBS = Object.keys(LIB_LABEL) as Library[];
/** 설정 오타 확인용 */
export const RULE_IDS = [...legacyRules.map((r) => r.id), "unknown-option", "typo", "version", "version-behind", ...A11Y_RULE_IDS];
const VERSION = /^\d+(?:\.\d+){0,2}$/;
const MAX_UP = 30;

export const emptyConfig = (): KeydocsConfig => ({ baseline: {}, rules: {} });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function parseConfig(raw: unknown): { config: KeydocsConfig; errors: string[] } {
  const config = emptyConfig();
  const errors: string[] = [];
  if (!isObject(raw)) return { config, errors: [tr("맨 바깥은 { } 객체여야 함", "The top level must be a { } object")] };
  for (const key of Object.keys(raw)) {
    if (key !== "baseline" && key !== "rules" && key !== "$schema") errors.push(tr(`모르는 항목 "${key}" (baseline · rules만)`, `Unknown key "${key}" (only baseline and rules)`));
  }
  if (raw.baseline !== undefined) {
    if (!isObject(raw.baseline)) errors.push(tr("baseline은 { \"swiper\": \"14\" } 꼴 객체", "baseline must be an object like { \"swiper\": \"14\" }"));
    else
      for (const [lib, v] of Object.entries(raw.baseline)) {
        if (!(LIBS as string[]).includes(lib)) errors.push(tr(`baseline: 모르는 라이브러리 "${lib}" (${LIBS.join(" · ")})`, `baseline: unknown library "${lib}" (${LIBS.join(", ")})`));
        else if (typeof v !== "string" || !VERSION.test(v)) errors.push(tr(`baseline.${lib}: "14" · "3.7" · "3.7.1" 꼴 버전 글자`, `baseline.${lib}: use a version string like "14", "3.7" or "3.7.1"`));
        else config.baseline[lib as Library] = v;
      }
  }
  if (raw.rules !== undefined) {
    if (!isObject(raw.rules)) errors.push(tr("rules는 { \"version-behind\": \"off\" } 꼴 객체", "rules must be an object like { \"version-behind\": \"off\" }"));
    else
      for (const [id, v] of Object.entries(raw.rules)) {
        if (!RULE_IDS.includes(id)) errors.push(tr(`rules: 모르는 규칙 "${id}"`, `rules: unknown rule "${id}"`));
        else if (!LEVELS.includes(v as RuleLevel)) errors.push(tr(`rules.${id}: off · info · warning 중 하나`, `rules.${id}: must be off, info or warning`));
        else config.rules[id] = v as RuleLevel;
      }
  }
  return { config, errors };
}

export function parseConfigText(text: string): { config: KeydocsConfig; errors: string[] } {
  try {
    return parseConfig(JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text));
  } catch (e) {
    return { config: emptyConfig(), errors: [tr("JSON 형식 오류", "Invalid JSON") + `: ${e instanceof Error ? e.message : String(e)}`] };
  }
}

export const mergeConfig = (base: KeydocsConfig, over: KeydocsConfig): KeydocsConfig => ({
  baseline: { ...base.baseline, ...over.baseline },
  rules: { ...base.rules, ...over.rules },
});

export async function findConfig<D>(fs: ProjectFs<D>, dir: D): Promise<LoadedConfig<D>> {
  let d: D | undefined = dir;
  for (let i = 0; d !== undefined && i < MAX_UP; i++, d = fs.parent(d)) {
    const at = fs.join(d, CONFIG_FILE);
    const text = await fs.readText(at);
    if (text === undefined) continue;
    const { config, errors } = parseConfigText(text);
    return { ...config, errors, at };
  }
  return { ...emptyConfig(), errors: [] };
}

/** "11" → 11.999.999. 중간 버전에 추가된 옵션의 오탐 방지 */
export function asVersion(v: string): string {
  const parts = v.split(".");
  while (parts.length < 3) parts.push("999");
  return parts.join(".");
}

export const baselineVersions = (baseline: Baseline): Baseline =>
  Object.fromEntries(Object.entries(baseline).map(([lib, v]) => [lib, asVersion(v!)])) as Baseline;

/** 세기를 직접 정한 규칙은 옛 문법이어도 표시 */
export function applyRules<T extends { code: string; severity: Severity; quiet?: boolean }>(list: T[], rules: Record<string, RuleLevel>): T[] {
  const out: T[] = [];
  for (const f of list) {
    const level = rules[f.code];
    if (level === "off") continue;
    out.push(level ? { ...f, severity: level, ...(f.quiet ? { quiet: false } : {}) } : f);
  }
  return out;
}
