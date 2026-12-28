// 프로젝트 설정 keydocs.json: 기준 버전(baseline) · 규칙 끄기 · 세기(rules).
// Prettier처럼 파일 폴더에서 위로 올라가며 가장 가까운 파일 하나. 에디터 설정(VS Code keydocs.baseline · keydocs.rules)은 개인 기본값, 파일이 우선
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
  /** 프로젝트가 기준으로 삼는 버전. 낮은 버전 경고 기준 + 버전을 못 찾은 파일의 버전 */
  baseline: Baseline;
  /** 규칙 id → off · info · warning */
  rules: Record<string, RuleLevel>;
};

export type LoadedConfig<D> = KeydocsConfig & {
  /** 찾은 keydocs.json 위치. 없으면 undefined */
  at?: D;
  /** 잘못 쓴 부분 (그 부분만 무시하고 나머지는 적용) */
  errors: string[];
};

const LEVELS: RuleLevel[] = ["off", "info", "warning"];
const LIBS = Object.keys(LIB_LABEL) as Library[];
/** lint · check가 내는 규칙 id 전부 (설정 오타를 잡으려고) */
export const RULE_IDS = [...legacyRules.map((r) => r.id), "unknown-option", "typo", "version", "version-behind", ...A11Y_RULE_IDS];
const VERSION = /^\d+(?:\.\d+){0,2}$/;
/** 위로 올라가는 최대 단계 */
const MAX_UP = 30;

export const emptyConfig = (): KeydocsConfig => ({ baseline: {}, rules: {} });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** 설정 값(keydocs.json 내용 · VS Code 설정) → 검사한 설정 + 잘못된 부분 */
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

/** keydocs.json 글자 → 설정 */
export function parseConfigText(text: string): { config: KeydocsConfig; errors: string[] } {
  try {
    return parseConfig(JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text));
  } catch (e) {
    return { config: emptyConfig(), errors: [tr("JSON 형식 오류", "Invalid JSON") + `: ${e instanceof Error ? e.message : String(e)}`] };
  }
}

/** 개인 기본값(에디터 설정) 위에 프로젝트 설정 덮기. 항목마다 (라이브러리 · 규칙 하나씩) */
export const mergeConfig = (base: KeydocsConfig, over: KeydocsConfig): KeydocsConfig => ({
  baseline: { ...base.baseline, ...over.baseline },
  rules: { ...base.rules, ...over.rules },
});

/** 폴더에서 위로 올라가며 가장 가까운 keydocs.json */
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

/**
 * 기준 버전 → 검사에 쓰는 버전. 적지 않은 자리는 그 안의 마지막으로 봐요 ("11" → 11.999.999, "3.7" → 3.7.999).
 * "11"이라고만 했는데 11.1에 들어온 옵션을 "없음"으로 잘못 띄우지 않게
 */
export function asVersion(v: string): string {
  const parts = v.split(".");
  while (parts.length < 3) parts.push("999");
  return parts.join(".");
}

/** 기준 버전 전부 → 검사용 버전 (installed 맨 아래에 깔아요: 실제로 찾은 버전이 늘 우선) */
export const baselineVersions = (baseline: Baseline): Baseline =>
  Object.fromEntries(Object.entries(baseline).map(([lib, v]) => [lib, asVersion(v!)])) as Baseline;

/** 규칙 설정 적용: off는 빼고, 세기는 바꿔요 */
export function applyRules<T extends { code: string; severity: Severity }>(list: T[], rules: Record<string, RuleLevel>): T[] {
  const out: T[] = [];
  for (const f of list) {
    const level = rules[f.code];
    if (level === "off") continue;
    out.push(level ? { ...f, severity: level } : f);
  }
  return out;
}
