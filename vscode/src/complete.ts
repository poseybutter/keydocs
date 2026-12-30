import { diagLang, tr } from "./messages";
import type { Os, SnippetItem } from "../../src/types/item";
import { allItems } from "../../src/data";
import { categories } from "../../src/data/categories";
import { OS_LABEL } from "../../src/lib/keys";
import { localizeItem } from "../../src/lib/localize";
import { codeParts } from "../../src/lib/richtext";
import { versionLabel } from "../../src/lib/version";
import { valueSlot } from "./insert";
import { keyLabel } from "./pick";
import type { OptionEntry } from "./options";

export const entrySnippet = (e: OptionEntry) => `${e.key}: ${valueSlot(e.type, e.def)},`;

const libName = (e: OptionEntry) =>
  [categories.find((c) => c.id === e.item.category)?.label ?? e.item.category, e.item.library && `v${versionLabel(e.item.library.versionRange)}`].filter(Boolean).join(" ");

export const entryDetail = (e: OptionEntry) => [libName(e), e.type].filter(Boolean).join(" · ");

function markdownText(text: string, os: Os): string {
  return codeParts(text)
    .map((p) => {
      if (p.keys) {
        const { combo, only } = p.keys;
        return only ? `${OS_LABEL[only]} ${keyLabel(combo[only], only)}` : keyLabel(combo[os], os);
      }
      return p.code ? `\`${p.text}\`` : p.text.replace(/[\\*_[\]<>]/g, (c) => `\\${c}`);
    })
    .join("");
}

export function entryDocs(e: OptionEntry, os: Os): string {
  const item = localizeItem(e.item, diagLang());
  const meta = [
    e.type && `\`${e.type}\``,
    e.def !== undefined && `${tr("기본값", "Default")} \`${e.def}\``,
    item.since && tr(`${item.since}부터`, `Since ${item.since}`),
    libName(e),
  ].filter(Boolean);
  const name = item.name === e.key ? "" : ` (\`${item.name}\`)`;
  return [
    `**${item.title}**${name}`,
    meta.join(" · "),
    item.note && markdownText(item.note, os),
    item.tip && `💡 ${markdownText(item.tip, os)}`,
    item.docsUrl && `[${tr("공식 문서", "Official docs")}](${item.docsUrl})`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export const itemTitle = (item: OptionEntry["item"] | SnippetItem) => localizeItem(item, diagLang()).title;

const PREFIX_SNIPPETS = allItems.filter((i): i is SnippetItem => i.kind === "snippet" && i.prefix !== undefined);

/** js에서는 ts 스니펫도 포함 */
export function prefixSnippets(lang: "js" | "html" | "scss"): SnippetItem[] {
  return PREFIX_SNIPPETS.filter((s) => s.lang === lang || (lang === "js" && s.lang === "ts"));
}

/** 따옴표 안 자리 제외: gsap.fromTo("${1:.box}", { $2 }, { $0 }) → 2 */
export const objectStops = (code: string) => code.match(/(?<!")\$\{?\d/g)?.length ?? 0;
