import type { LegacyRule, LegacyStatus } from "../data/legacy";
import { LEGACY_EN } from "../data/legacy-en";
import type { Library } from "../types/item";
import type { Lang } from "./i18n";

const LABEL: Record<Library, string> = { swiper: "Swiper", gsap: "GSAP", lenis: "Lenis", jquery: "jQuery", sass: "Sass", react: "React", tailwind: "Tailwind CSS", next: "Next.js" };

/** "3.0" → "3", "1.80.0" → "1.80" */
const short = (v: string) => v.replace(/(?:\.0)+$/, "");
const named = (rule: LegacyRule, since: string) => `${LABEL[rule.library]} ${short(since)}`;
const sentence = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);

const REASON: Record<Lang, Record<LegacyStatus, (v: string) => string>> = {
  ko: {
    removed: (v) => `${v}에서 삭제됐습니다.`,
    deprecated: (v) => `${v}부터 사용을 권장하지 않습니다.`,
    legacy: (v) => `${v}부터는 옛 문법입니다.`,
  },
  en: {
    removed: (v) => `Removed in ${v}.`,
    deprecated: (v) => `Deprecated since ${v}.`,
    legacy: (v) => `This is legacy syntax since ${v}.`,
  },
};

const raw = (rule: LegacyRule, lang: Lang) => (lang === "en" ? LEGACY_EN[rule.id] : rule.message);

export const legacyAdvice = (rule: LegacyRule, since: string, lang: Lang): string => sentence(raw(rule, lang).replace("{v}", named(rule, since)));

export function legacyText(rule: LegacyRule, { status, since }: { status: LegacyStatus; since: string }, lang: Lang): string {
  const advice = legacyAdvice(rule, since, lang);
  return rule.hasReason || raw(rule, lang).includes("{v}") ? advice : `${advice} ${REASON[lang][status](named(rule, since))}`;
}
