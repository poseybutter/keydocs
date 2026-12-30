// AI 규칙 파일(AGENTS.md · CLAUDE.md) 만들기. vscode 모듈 없이 글자만 만들어요 (vitest로 테스트)
// AGENTS.md: Cursor · Copilot · Codex 등이 읽는 공통 파일 → 실제 내용
// CLAUDE.md: Claude Code(VS Code의 Claude 포함)가 읽는 파일 → 첫 줄 @AGENTS.md 로 불러오기만 (Claude Code 공식 권장 방식)
// 사람이 쓴 내용은 안 건드리고 <!-- keydocs:start --> ~ <!-- keydocs:end --> 구간만 바꿔요
import type { Library } from "../../src/types/item";
import { allItems } from "../../src/data";
import { effectiveRule, legacyRules, type LegacyRule } from "../../src/data/legacy";
import { compareVersions, versionLabel } from "../../src/lib/version";
import { LIB_LABEL, STATUS_TEXT } from "./lint";
import { shownVersion } from "./vendor";

export const LIBRARIES: Library[] = ["swiper", "gsap", "lenis", "jquery", "react", "sass", "tailwind"];

/** 고를 수 있는 팀 컨벤션 (회사 밖 프로젝트엔 안 맞을 수 있어서 기본은 꺼짐) */
export type Convention = "jquery" | "a11y";

export const CONVENTIONS: Record<Convention, { label: string; description: string; lines: string[] }> = {
  jquery: {
    label: "jQuery 팀 컨벤션",
    description: "IIFE + SEL · CLS · NS · CONFIG 상수 + .init()",
    lines: [
      "파일마다 IIFE로 감싸서 전역 오염 방지",
      "선택자는 `SEL`, 클래스 이름은 `CLS`, 이벤트 네임스페이스는 `NS`, 설정값은 `CONFIG` 상수 객체에 모으기",
      "모듈은 객체 리터럴 + `.init()`에서 시작, 메서드는 축약 문법(`init() {}`)",
      '이벤트에 네임스페이스 붙이기(`"click.gnb"` 꼴, 이름은 `NS`에) → `.off(".gnb")`로 한 번에 해제 · 중복 바인딩 방지',
      "jQuery 객체 변수는 `$` 접두어(`const $btn = $(SEL.btn)`), `var` 대신 `const` · `let`",
    ],
  },
  a11y: {
    label: "접근성 (KWCAG 2.2)",
    description: "정지 버튼 · 포커스 링 · 숨김 텍스트 · aria-label",
    lines: [
      "자동으로 움직이는 콘텐츠(Swiper autoplay 등)는 재생 · 정지 버튼 필수",
      "`outline: none`만 쓰기 금지. `:focus-visible` 포커스 링 같이",
      "스크린리더용 숨김 텍스트는 `.blind` (`display: none`은 스크린리더도 못 읽음)",
      "아이콘만 있는 버튼은 `aria-label`, 클릭 요소는 `button` · `a`",
      "Swiper는 `a11y` 안내 문구(prevSlideMessage 등)를 한국어로",
    ],
  },
};

export type RuleLib = { lib: Library; /** 설치된 버전. 없으면 keydocs 기준 버전으로 표시, 옛 문법은 전부 */ version?: string };
export type RulesInput = { libs: RuleLib[]; conventions: Convention[] };

const START = /<!-- keydocs:start([^>]*)-->/;
const END = "<!-- keydocs:end -->";

/** keydocs 데이터의 기준 버전 (swiper → "14") */
export function baseline(lib: Library): string | undefined {
  for (const item of allItems) {
    if (item.kind !== "shortcut" && item.library?.name === lib) return versionLabel(item.library.versionRange);
  }
  return undefined;
}

/** 이 버전에 해당하는 옛 문법 (설치 버전이 since보다 낮으면 아직 쓰는 문법이라 빼요) */
export function rulesFor(lib: Library, version?: string): LegacyRule[] {
  return legacyRules.filter((r) => r.library === lib && !r.upgradeOnly && (!version || compareVersions(version, r.since) >= 0));
}

/** 옛 문법 한 줄: `lazy` → Lazy 모듈 삭제 … (9.0에서 삭제). 같은 문구는 한 번만 */
export function ruleLine(r: LegacyRule, version?: string): string {
  const { status, since } = effectiveRule(r, version);
  const old = "key" in r.find ? r.find.key : r.old;
  return `- ${old ? `\`${old}\` → ` : ""}${r.message} (${since}${STATUS_TEXT[status]})`;
}

/** 표시용 라이브러리 이름 */
function libTitle({ lib, version }: RuleLib): string {
  if (version) return `${LIB_LABEL[lib]} ${shownVersion(version)}`;
  const base = baseline(lib);
  return `${LIB_LABEL[lib]} (설치 정보 없음${base ? `, v${base} 기준` : ""})`;
}

/** keydocs 구간 전체 (시작 · 끝 표시 포함) */
export function rulesBlock({ libs, conventions }: RulesInput): string {
  const order = (l: Library) => LIBRARIES.indexOf(l);
  const sorted = [...libs].sort((a, b) => order(a.lib) - order(b.lib));
  const conv = (Object.keys(CONVENTIONS) as Convention[]).filter((c) => conventions.includes(c));
  const out = [
    `<!-- keydocs:start libs="${sorted.map((l) => l.lib).join(",")}" conventions="${conv.join(",")}" -->`,
    "## 라이브러리 버전 · 옛 문법",
    "",
    '> keydocs가 만든 구간. 직접 고치면 다시 만들 때 덮어씀 (VS Code 명령 "keydocs: AI 규칙 파일 만들기" · npx keydocs init)',
    "",
    "- 아래 버전 문법으로 작성. 예전 버전 예제(오래된 블로그 · 답변) 문법 금지",
    "- 새로 넣는 <script src> · import · CDN 주소의 버전은 아래 버전 그대로. 올리거나 내려야 하면 먼저 묻기",
    "- 옵션 · 메서드 이름은 설치된 패키지 타입(.d.ts) · 공식 문서에 있는 것만. 모르면 지어내지 말고 확인",
  ];
  for (const l of sorted) {
    const rules = rulesFor(l.lib, l.version);
    out.push("", `### ${libTitle(l)}`, "");
    if (rules.length === 0) {
      out.push("- 이 버전 기준 옛 문법 규칙 없음");
      continue;
    }
    out.push("쓰지 말 것:", "");
    const seen = new Set<string>();
    for (const r of rules) {
      const line = ruleLine(r, l.version);
      if (!seen.has(line)) out.push(line);
      seen.add(line);
    }
  }
  for (const c of conv) {
    out.push("", `### ${CONVENTIONS[c].label}`, "", ...CONVENTIONS[c].lines.map((t) => `- ${t}`));
  }
  out.push(END);
  return out.join("\n");
}

/** AGENTS.md에 구간 넣기 · 바꾸기. 파일이 없으면 구간만 */
export function upsertBlock(existing: string | undefined, block: string): string {
  if (!existing?.trim()) return `${block}\n`;
  const start = START.exec(existing);
  const end = start ? existing.indexOf(END, start.index) : -1;
  if (start && end >= 0) return existing.slice(0, start.index) + block + existing.slice(end + END.length);
  return `${existing.replace(/\s*$/, "")}\n\n${block}\n`;
}

/** 지난번에 고른 것 (구간 시작 표시에서 읽기) */
export function previousChoices(agents: string | undefined): { libs?: Library[]; conventions?: Convention[] } {
  const attrs = agents && START.exec(agents)?.[1];
  if (!attrs) return {};
  const list = (name: string) => (new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1] ?? "").split(",").filter(Boolean);
  return {
    libs: list("libs").filter((l): l is Library => (LIBRARIES as string[]).includes(l)),
    conventions: list("conventions").filter((c): c is Convention => c in CONVENTIONS),
  };
}

/** CLAUDE.md: @AGENTS.md 불러오기가 없으면 맨 위에 추가. 이미 있으면 undefined (안 바꿈) */
export function withClaudeImport(existing: string | undefined): string | undefined {
  const line = "@AGENTS.md";
  if (!existing?.trim()) return `${line}\n`;
  if (/^@(?:\.\/)?AGENTS\.md\s*$/m.test(existing)) return undefined;
  return `${line}\n\n${existing}`;
}
