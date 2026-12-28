// 옵션 객체 안 자동완성 · 마우스 올리면 설명(Hover)의 보이는 글. 어느 옵션인지는 options.ts, 여기선 옵션 → 넣을 코드 · 설명 글
import { isEnglish } from "./messages";
import type { Os, SnippetItem } from "../../src/types/item";
import { allItems } from "../../src/data";
import { categories } from "../../src/data/categories";
import { OS_LABEL } from "../../src/lib/keys";
import { codeParts } from "../../src/lib/richtext";
import { versionLabel } from "../../src/lib/version";
import { valueSlot } from "./insert";
import { keyLabel } from "./pick";
import type { OptionEntry } from "./options";

/** 넣을 코드. insert.ts의 값 자리 규칙 그대로: loop: ${1|false,true|}, */
export const entrySnippet = (e: OptionEntry) => `${e.key}: ${valueSlot(e.type, e.def)},`;

const libName = (e: OptionEntry) =>
  [categories.find((c) => c.id === e.item.category)?.label ?? e.item.category, e.item.library && `v${versionLabel(e.item.library.versionRange)}`].filter(Boolean).join(" ");

/** 목록 오른쪽 한 줄: "Swiper v14 · number | "auto"" */
export const entryDetail = (e: OptionEntry) => [libName(e), e.type].filter(Boolean).join(" · ");

/** 메모 · 팁 → 마크다운. 코드 이름은 `코드`, [[키]]는 내 OS 키 글자로 */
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

/** 설명 글 (마크다운). 자동완성 옆 설명 칸과 Hover에 같이 써요 */
export function entryDocs(e: OptionEntry, os: Os): string {
  const { item } = e;
  // 영어 화면: 제목 · 메모 · 팁은 한국어뿐이라 빼고 타입 · 기본값 · 공식 문서만
  if (isEnglish()) {
    return [
      `**\`${item.name}\`**`,
      [e.type && `\`${e.type}\``, e.def !== undefined && `Default \`${e.def}\``, item.since && `Since ${item.since}`, libName(e)].filter(Boolean).join(" · "),
      item.docsUrl && `[Official docs](${item.docsUrl})`,
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  const meta = [
    e.type && `\`${e.type}\``,
    e.def !== undefined && `기본값 \`${e.def}\``,
    item.since && `${item.since}부터`,
    libName(e),
  ].filter(Boolean);
  const name = item.name === e.key ? "" : ` (\`${item.name}\`)`;
  return [
    `**${item.title}**${name}`,
    meta.join(" · "),
    item.note && markdownText(item.note, os),
    item.tip && `💡 ${markdownText(item.tip, os)}`,
    item.docsUrl && `[공식 문서](${item.docsUrl})`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** 접두어로 넣는 스니펫 (sw-init · gs-to · ln-init …) */
const PREFIX_SNIPPETS = allItems.filter((i): i is SnippetItem => i.kind === "snippet" && i.prefix !== undefined);

/** 이 자리에 맞는 접두어 스니펫. js 자리엔 ts 스니펫도 */
export function prefixSnippets(lang: "js" | "html" | "scss"): SnippetItem[] {
  return PREFIX_SNIPPETS.filter((s) => s.lang === lang || (lang === "js" && s.lang === "ts"));
}

/**
 * 넣은 뒤 옵션 목록을 띄울 자리 수. 따옴표 안 자리(선택자 "${1:.box}")는 빼요.
 * gsap.fromTo("${1:.box}", { $2 }, { $0 }) → 2
 */
export const objectStops = (code: string) => code.match(/(?<!")\$\{?\d/g)?.length ?? 0;
