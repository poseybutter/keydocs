import type { Category } from "../types/item";
import type { VersionChoice } from "./version";
import type { LegacyStatus } from "../data/legacy";
import { load, save } from "./storage";

export type Lang = "ko" | "en";

export function detectLang(): Lang {
  try {
    const host = typeof document === "undefined" ? undefined : document.querySelector<HTMLMetaElement>('meta[name="keydocs-lang"]')?.content;
    if (host === "ko" || host === "en") return host;
    const saved = load<string>("keydocs:lang", "");
    if (saved === "ko" || saved === "en") return saved;
    const list = navigator.languages?.length ? navigator.languages : [navigator.language];
    return list.some((l) => l?.toLowerCase().startsWith("ko")) ? "ko" : "en";
  } catch {
    return "ko";
  }
}

let current: Lang = detectLang();
export const getLang = () => current;
/** 테스트용 */
export const setLang = (l: Lang) => {
  current = l;
};

export function changeLang(l: Lang) {
  current = l;
  save("keydocs:lang", l);
  document.documentElement.lang = l;
}

const ko = {
  all: "전체",
  fav: "즐겨찾기",
  favOff: "즐겨찾기 해제",
  favOf: (title: string) => `${title} 즐겨찾기`,
  groups: { shortcut: "단축키", option: "옵션, 문법", snippet: "스니펫" },
  categoryNav: "카테고리",
  close: "닫기",

  heroTitle: "단축키, 코드 검색",
  heroSub: "프로그램 단축키와 라이브러리 옵션",
  favSub: "별을 누른 항목",
  skip: "결과로 바로가기",
  home: "keydocs 홈",
  help: "도움말",
  otherLang: "English",
  popularTitle: "자주 찾는 검색어",
  popular: ["자동재생", "줄 복제", "가운데 정렬", "모달 스크롤", "@use"],

  placeholder: "자동재생, 줄 복제, slidesPerView…",
  placeholderIn: (label: string) => `${label}에서 찾기`,
  searchLabel: "단축키, 스니펫 검색",
  clear: "검색어 지우기",
  suggestions: "추천 검색어",
  capture: "키로 찾기",
  captureOff: "끄기",
  captureNone: "이 카테고리는 단축키 없음",
  captureLabel: "찾을 키 누르기. Esc로 끝내기",
  capturePlaceholder: "찾을 키 누르기",
  captureHint: "⌘W처럼 브라우저가 사용하는 키는 검색 불가. Esc로 끝내기",

  found: (n: number) => `${n}개 찾음`,
  pressToSearch: "키를 누르면 바로 검색",
  queryStatus: (q: string, where: string | null, n: number) => `‘${q}’ ${where ? `${where}에서 ` : ""}${n}개`,
  copied: "복사 완료",
  copyFailed: "복사 실패. 코드를 직접 선택해 복사",
  inserted: "입력 완료",
  noEditor: "열린 파일 없음",

  emptyCapture: "찾을 단축키 누르기",
  emptyCaptureEx: "예: ⌘ + D, Shift + Alt + ↓",
  emptyFav: "즐겨찾기 없음",
  emptyFavSub: "항목 옆의 별을 눌러 추가",
  notHere: (label: string) => `${label} 검색 결과 없음`,
  foundElsewhere: (n: number) => `다른 카테고리에 ${n}개`,
  seeAll: (n: number) => `전체에서 ${n}개 보기`,
  noCombo: "일치하는 단축키 없음",
  noResult: "검색 결과 없음",

  colFeature: "기능",
  toolLabel: "에디터 기준",
  keymapLabel: "IntelliJ 키맵",
  keymapVscode: "VS Code 키맵",
  keymapDefault: "기본 키맵",
  hitFilter: "검색 결과 거르기",
  jumpNav: "이 페이지 목차",

  detail: (title: string) => `${title} 상세 설명`,
  copyName: "이름 복사",
  copyNameOf: (name: string) => `${name} 이름 복사`,
  copyCode: "복사",
  copyCodeOf: (title: string) => `${title} 코드 복사`,
  type: "타입",
  default: "기본값",
  since: "추가 버전",
  sinceOf: (v: string) => `v${v} 이상`,
  missingOf: (v: string) => `v${v}부터 지원`,
  versionLabel: "버전",
  versionLatest: (v: string) => `${v} (최신)`,
  versionChoice: (c: VersionChoice) =>
    c.max?.endsWith(".x") && c.min.endsWith(".0") ? `v${c.max.slice(0, -2)}` : c.below ? `v${c.min} 미만` : c.top ? `v${c.min} 이상` : c.max && !c.max.endsWith(".x") ? `v${c.min} ~ ${c.max}` : `v${c.min}`,
  changesTitle: (to?: string) => (to ? `v${to} 마이그레이션 가이드` : "마이그레이션 가이드"),
  advisories: (n: number, patched: boolean) => `보안 취약점 ${n}건${patched ? " (최신 패치에서 모두 수정)" : ""}`,
  noAdvisories: "등록된 보안 취약점 없음",
  stableVersion: "안정 버전",
  lastVersion: "마지막 버전",
  support: { ended: "공식 지원 종료", securityOnly: "보안 패치만 제공" },
  severity: { critical: "심각", high: "높음", moderate: "보통", low: "낮음" } as Record<string, string>,
  advisoryType: { rce: "원격 코드 실행", dos: "서비스 거부 (DoS)", prototype: "프로토타입 오염", xss: "크로스 사이트 스크립팅 (XSS)", exposure: "소스 코드 노출" } as Record<string, string>,
  fixedIn: (v: string[]) => `${v.join(", ")}에서 수정`,
  notFixed: "수정된 버전 없음",
  rscOnly: "react-server-dom 패키지 취약점: React Server Components를 사용할 때만 해당",
  advisorySource: (date: string) => `GitHub Advisory Database, ${date} 기준`,
  changeStatus: { removed: "삭제", deprecated: "사용 중단 예정", legacy: "이전 문법" } as Record<LegacyStatus, string>,
  docs: "공식 문서",
  docsOf: (name: string) => `${name} 공식 문서 (새 창)`,
  newWindow: "(새 창)",
  expandsTo: "펼치면",
  fold: "접기",
  showAll: "전체 보기",
  then: "다음",
  noKey: "키 없음",

  sbSearch: "검색 (예: 자동재생, 간격, 줄 복제)",
  sbView: "보기",
  sbOs: "단축키 OS",
  sbAuto: "현재 파일",
  sbScope: (lib: string, sub?: string) => `커서 위치: ${lib}${sub ? ` › ${sub}` : ""} 옵션`,
  sbEditorKeys: "에디터 단축키",
  sbAtCursor: "커서 위치",
  sbNoEditor: "파일을 열면 관련 항목 표시",
  sbNoFile: "이 파일에서 찾은 라이브러리 없음",
  sbKmDefault: "기본",
  sbKeymapOther: (name: string) => `${name} 키맵 미지원. IntelliJ 기본 키맵으로 표시`,
  sbInsertOf: (name: string) => `${name} 입력`,
  sbVersion: (v: string) => `v${v}`,
  sbMore: (n: number) => `${n}개 더 보기`,
  sbRetroOn: "C:\\> 레트로 모드 켬 (386 한 번 더 입력하면 끔)",
  sbRetroOff: "레트로 모드 끔",
  sbRetroHint: "386",
};

type Strings = typeof ko;

const en: Strings = {
  all: "All",
  fav: "Favorites",
  favOff: "Remove from favorites",
  favOf: (title) => `Favorite ${title}`,
  groups: { shortcut: "Shortcuts", option: "Options and syntax", snippet: "Snippets" },
  categoryNav: "Categories",
  close: "Close",

  heroTitle: "Find shortcuts and code",
  heroSub: "Keyboard shortcuts and library options",
  favSub: "Your starred items",
  skip: "Skip to results",
  home: "keydocs home",
  help: "Help",
  otherLang: "한국어",
  popularTitle: "Popular",
  popular: ["autoplay", "duplicate", "center", "modal", "@use"],

  placeholder: "autoplay, duplicate line, slidesPerView…",
  placeholderIn: (label) => `Search ${label}`,
  searchLabel: "Search shortcuts and snippets",
  clear: "Clear search",
  suggestions: "Suggestions",
  capture: "Search by keys",
  captureOff: "Stop",
  captureNone: "No shortcuts in this category",
  captureLabel: "Press the shortcut you want to look up. Press Esc to stop",
  capturePlaceholder: "Press keys",
  captureHint: "Shortcuts reserved by the browser, such as ⌘W, can't be captured. Press Esc to stop",

  found: (n) => `${n} ${n === 1 ? "result" : "results"}`,
  pressToSearch: "Press a shortcut to search",
  queryStatus: (q, where, n) => `${n} ${n === 1 ? "result" : "results"} for ‘${q}’${where ? ` in ${where}` : ""}`,
  copied: "Copied",
  copyFailed: "Couldn't copy. Select the code and copy it manually",
  inserted: "Inserted into the editor",
  noEditor: "No open file",

  emptyCapture: "Press the shortcut you're looking for",
  emptyCaptureEx: "e.g. ⌘ + D, Shift + Alt + ↓",
  emptyFav: "No favorites yet",
  emptyFavSub: "Star the items you use often",
  notHere: (label) => `No results in ${label}`,
  foundElsewhere: (n) => `${n} ${n === 1 ? "result" : "results"} in other categories`,
  seeAll: (n) => `Show all ${n}`,
  noCombo: "No shortcut matches this combination",
  noResult: "No results",

  colFeature: "Action",
  toolLabel: "Editor",
  keymapLabel: "IntelliJ keymap",
  keymapVscode: "VS Code keymap",
  keymapDefault: "Default keymap",
  hitFilter: "Filter results",
  jumpNav: "On this page",

  detail: (title) => `${title} details`,
  copyName: "Copy name",
  copyNameOf: (name) => `Copy ${name}`,
  copyCode: "Copy",
  copyCodeOf: (title) => `Copy ${title} code`,
  type: "Type",
  default: "Default",
  since: "Added in",
  sinceOf: (v) => `v${v}+`,
  missingOf: (v) => `Added in v${v}`,
  versionLabel: "Version",
  versionLatest: (v) => `${v} (latest)`,
  versionChoice: (c) =>
    c.max?.endsWith(".x") && c.min.endsWith(".0") ? `v${c.max.slice(0, -2)}` : c.below ? `Before v${c.min}` : c.top ? `v${c.min}+` : c.max && !c.max.endsWith(".x") ? `v${c.min} – ${c.max}` : `v${c.min}`,
  changesTitle: (to) => (to ? `v${to} migration guide` : "Migration guide"),
  advisories: (n, patched) => `${n} security ${n === 1 ? "advisory" : "advisories"}${patched ? " (all fixed in the latest patch)" : ""}`,
  noAdvisories: "No known security advisories",
  stableVersion: "Stable release",
  lastVersion: "Last release",
  support: { ended: "No longer supported", securityOnly: "Critical fixes only" },
  severity: { critical: "Critical", high: "High", moderate: "Moderate", low: "Low" },
  advisoryType: { rce: "Remote code execution", dos: "Denial of service", prototype: "Prototype pollution", xss: "Cross-site scripting (XSS)", exposure: "Source code exposure" },
  fixedIn: (v) => `Fixed in ${v.join(", ")}`,
  notFixed: "No fixed version",
  rscOnly: "Advisories for react-server-dom packages only affect apps using React Server Components",
  advisorySource: (date) => `GitHub Advisory Database, as of ${date}`,
  changeStatus: { removed: "Removed", deprecated: "Deprecated", legacy: "Legacy" },
  docs: "Docs",
  docsOf: (name) => `${name} docs (new window)`,
  newWindow: "(opens in new window)",
  expandsTo: "Expands to",
  fold: "Collapse",
  showAll: "Show all",
  then: "then",
  noKey: "No shortcut",

  sbSearch: "Search (e.g. autoplay, gap, duplicate line)",
  sbView: "View",
  sbOs: "Shortcut OS",
  sbAuto: "Match current file",
  sbScope: (lib, sub) => `At cursor: ${lib}${sub ? ` › ${sub}` : ""} options`,
  sbEditorKeys: "Editor shortcuts",
  sbAtCursor: "At cursor",
  sbNoEditor: "Open a file to see related items",
  sbNoFile: "No supported library in this file",
  sbKmDefault: "Default",
  sbKeymapOther: (name: string) => `The ${name} keymap isn't supported. Showing the IntelliJ default keymap`,
  sbInsertOf: (name) => `Insert ${name} into editor`,
  sbVersion: (v) => `v${v}`,
  sbMore: (n) => `Show ${n} more`,
  sbRetroOn: "C:\\> Retro mode on (type 386 again to turn off)",
  sbRetroOff: "Retro mode off",
  sbRetroHint: "386",
};

const STRINGS: Record<Lang, Strings> = { ko, en };

export const t = (): Strings => STRINGS[current];

export const catLabel = (c: Category) => (current === "en" ? (c.en ?? c.label) : c.label);
