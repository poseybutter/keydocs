import type { Category } from "../types/item";
import type { VersionChoice } from "./version";
import type { Presence } from "./versionDiff";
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
  colName: "이름",
  colDesc: "설명",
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
  sinceOf: (v: string) => `v${v}부터 지원`,
  missingOf: (v: string) => `v${v}부터 지원`,
  versionLabel: "내 버전",
  versionLatest: (v: string) => `최신 (v${v} 기준)`,
  versionChoice: (c: VersionChoice) =>
    c.below ? `v${c.min} 미만` : c.top ? `v${c.min} 이상` : c.max ? `v${c.min} ~ ${c.max}` : `v${c.min}`,
  presence: "지원 버전",
  presenceText: (p: Presence) => `${p.fromBefore ? `v${p.from} 이전` : `v${p.from}`} ~ ${p.to ? `v${p.to}` : "최신"}`,
  changesTitle: (from: string, to: string, n: number) => `${from} → v${to} 변경 사항 ${n}개`,
  noChanges: (from: string, to: string) => `${from} → v${to} 변경 사항 없음`,
  newOptions: (n: number) => `이 버전에 없는 옵션 ${n}개는 흐리게 표시`,
  changeStatus: { removed: "삭제", deprecated: "사용 중단 예정", legacy: "이전 문법" } as Record<LegacyStatus, string>,
  docs: "공식 문서",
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
  groups: { shortcut: "Shortcuts", option: "Options, syntax", snippet: "Snippets" },
  categoryNav: "Categories",
  close: "Close",

  heroTitle: "Shortcut and Code Search",
  heroSub: "App shortcuts and library options",
  favSub: "Items you starred",
  skip: "Skip to results",
  home: "keydocs home",
  help: "Help",
  otherLang: "한국어",
  popularTitle: "Popular",
  popular: ["autoplay", "duplicate", "align center", "modal", "@use"],

  placeholder: "autoplay, duplicate line, slidesPerView…",
  placeholderIn: (label) => `Search ${label}`,
  searchLabel: "Search shortcuts and snippets",
  clear: "Clear search",
  suggestions: "Suggestions",
  capture: "Search by keys",
  captureOff: "Stop",
  captureNone: "No shortcuts in this category",
  captureLabel: "Press the keys to find. Press Esc to stop",
  capturePlaceholder: "Press keys",
  captureHint: "Keys the browser uses, such as ⌘W, cannot be searched. Press Esc to stop",

  found: (n) => `${n} ${n === 1 ? "result" : "results"}`,
  pressToSearch: "Press keys to search",
  queryStatus: (q, where, n) => `${n} ${n === 1 ? "result" : "results"} for ‘${q}’${where ? ` in ${where}` : ""}`,
  copied: "Copied",
  copyFailed: "Copy failed. Select the code and copy it manually",
  inserted: "Inserted into the editor",
  noEditor: "No open file",

  emptyCapture: "Press the shortcut you're looking for",
  emptyCaptureEx: "e.g. ⌘ + D, Shift + Alt + ↓",
  emptyFav: "No favorites yet",
  emptyFavSub: "Star the items you use often",
  notHere: (label) => `Nothing in ${label}`,
  foundElsewhere: (n) => `${n} found in other categories`,
  seeAll: (n) => `See all ${n}`,
  noCombo: "No shortcut uses this combination",
  noResult: "No results",

  colFeature: "Action",
  colName: "Name",
  colDesc: "Description",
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
  sinceOf: (v) => `Added in v${v}`,
  missingOf: (v) => `Added in v${v}`,
  versionLabel: "Your version",
  versionLatest: (v) => `Latest (v${v})`,
  versionChoice: (c) =>
    c.below ? `Below v${c.min}` : c.top ? `v${c.min}+` : c.max ? `v${c.min} – ${c.max}` : `v${c.min}`,
  presence: "Available in",
  presenceText: (p) => `${p.fromBefore ? `v${p.from} or earlier` : `v${p.from}`} – ${p.to ? `v${p.to}` : "latest"}`,
  changesTitle: (from, to, n) => `${n} ${n === 1 ? "change" : "changes"} from ${from} to v${to}`,
  noChanges: (from, to) => `No changes from ${from} to v${to}`,
  newOptions: (n) => `${n} newer ${n === 1 ? "option is" : "options are"} dimmed below`,
  changeStatus: { removed: "Removed", deprecated: "Deprecated", legacy: "Old syntax" },
  docs: "Docs",
  newWindow: "(opens in new window)",
  expandsTo: "Expands to",
  fold: "Collapse",
  showAll: "Show all",
  then: "then",
  noKey: "No key",

  sbSearch: "Search (e.g. autoplay, gap, duplicate line)",
  sbView: "View",
  sbOs: "Shortcut OS",
  sbAuto: "Match current file",
  sbScope: (lib, sub) => `At cursor: ${lib}${sub ? ` › ${sub}` : ""} options`,
  sbEditorKeys: "Editor shortcuts",
  sbAtCursor: "At cursor",
  sbNoEditor: "Open a file to see related items",
  sbNoFile: "No library found in this file",
  sbKmDefault: "Default",
  sbKeymapOther: (name: string) => `The ${name} keymap is not supported. Showing the IntelliJ default`,
  sbInsertOf: (name) => `Insert ${name} into editor`,
  sbVersion: (v) => `v${v}`,
  sbMore: (n) => `Show ${n} more`,
  sbRetroOn: "C:\\> Retro mode on (type 386 again to turn off)",
  sbRetroOff: "Retro mode off",
  sbRetroHint: "386",
};

const STRINGS: Record<Lang, Strings> = { ko, en };

export const t = (): Strings => STRINGS[current];

export const catLabel = (c: Category) => (current === "en" ? (c.en?.label ?? c.label) : c.label);
export const catDesc = (c: Category) => (current === "en" ? (c.en?.desc ?? c.desc) : c.desc);
