import type { Category } from "../types/item";
import type { VersionChoice } from "./version";
import type { Presence } from "./versionDiff";
import type { LegacyStatus } from "../data/legacy";

/**
 * 화면 문구 ko / en. 브라우저 언어가 한국어면 ko, 아니면 en (토글은 일부러 안 둬요: 덜 보여주기).
 * VS Code 사이드바는 확장이 정한 언어(<meta name="keydocs-lang">: 설정 keydocs.language · VS Code 표시 언어)를 따라요.
 * 데이터(제목·메모)의 영어는 data/en/, 끼우는 곳은 localize.ts
 */
export type Lang = "ko" | "en";

export function detectLang(): Lang {
  try {
    const host = typeof document === "undefined" ? undefined : document.querySelector<HTMLMetaElement>('meta[name="keydocs-lang"]')?.content;
    if (host === "ko" || host === "en") return host;
    const list = navigator.languages?.length ? navigator.languages : [navigator.language];
    return list.some((l) => l?.toLowerCase().startsWith("ko")) ? "ko" : "en";
  } catch {
    return "ko";
  }
}

let current: Lang = detectLang();
export const getLang = () => current;
/** 테스트용. 화면에서는 시작할 때 한 번 정해져요 */
export const setLang = (l: Lang) => {
  current = l;
};

const ko = {
  all: "전체",
  fav: "즐겨찾기",
  favOff: "즐겨찾기 해제",
  favOf: (title: string) => `${title} 즐겨찾기`,
  groups: { shortcut: "단축키", option: "옵션 · 문법", snippet: "스니펫" },
  categoryNav: "카테고리",
  close: "닫기",

  heroTitle: "단축키 · 코드 검색",
  heroSub: "업무 프로그램 단축키부터 코딩 옵션까지 한곳에. 이름이 기억 안 나면 하고 싶은 동작 그대로 검색",
  favSub: "별을 누른 항목만 모아 보기",
  skip: "결과로 바로가기",
  home: "keydocs 홈",
  help: "확장 · 도움말",
  popularTitle: "많이 찾는 것",
  popular: ["자동재생", "줄 복제", "가운데 정렬", "모달 스크롤", "@use"],

  placeholder: "자동재생, 줄 복제, slidesPerView…",
  placeholderIn: (label: string) => `${label}에서 찾기`,
  searchLabel: "단축키, 스니펫 검색",
  clear: "검색어 지우기",
  suggestions: "추천 검색어",
  capture: "키로 찾기",
  captureOff: "끄기",
  captureNone: "이 카테고리는 단축키 없음",
  captureLabel: "찾고 싶은 키 조합 누르기. Esc를 누르면 글자 검색으로 돌아감.",
  capturePlaceholder: "찾을 키 누르기",
  captureHint: "누른 조합과 같은 단축키 검색. 브라우저가 먼저 쓰는 키(⌘W, ⌘T 등)는 잡히지 않음. Esc로 끝내기",

  found: (n: number) => `${n}개 찾음`,
  pressToSearch: "키를 누르면 바로 검색",
  queryStatus: (q: string, where: string | null, n: number) => `‘${q}’ ${where ? `${where}에서 ` : ""}${n}개`,
  copied: "복사 완료",
  copyFailed: "복사 실패. 코드를 직접 선택해 복사",
  inserted: "편집기에 넣기 완료",
  noEditor: "넣을 편집기 없음. 파일을 먼저 열기",

  emptyCapture: "찾고 싶은 단축키를 그대로 누르기",
  emptyCaptureEx: "예: ⌘ + D, Shift + Alt + ↓",
  emptyFav: "아직 즐겨찾기 없음",
  emptyFavSub: "자주 쓰는 항목의 별을 눌러 모아 두기",
  notHere: (label: string) => `${label}에는 없음`,
  foundElsewhere: (n: number) => `다른 곳에서 ${n}개 찾음`,
  seeAll: (n: number) => `전체에서 ${n}개 보기`,
  noCombo: "이 조합으로 등록된 단축키 없음",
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

  tip: "팁",
  detail: (title: string) => `${title} 상세 설명`,
  copyName: "이름 복사",
  copyNameOf: (name: string) => `${name} 이름 복사`,
  copyCode: "복사",
  copyCodeOf: (title: string) => `${title} 코드 복사`,
  type: "타입",
  default: "기본값",
  since: "추가 버전",
  sinceOf: (v: string) => `v${v}부터 지원`,
  missingOf: (v: string) => `이 버전에 없음. v${v}부터 지원`,
  versionLabel: "내 버전",
  versionLatest: (v: string) => `최신 (v${v} 기준)`,
  versionChoice: (c: VersionChoice) =>
    c.below ? `v${c.min} 미만` : c.top ? `v${c.min} 이상` : c.max ? `v${c.min} ~ ${c.max}` : `v${c.min}`,
  presence: "있는 버전",
  presenceText: (p: Presence) => `${p.fromBefore ? `v${p.from} 이전` : `v${p.from}`} ~ ${p.to ? `v${p.to}` : "최신"}`,
  changesTitle: (from: string, to: string, n: number) => `${from} → v${to} 바뀐 것 ${n}개`,
  noChanges: (from: string, to: string) => `${from} → v${to} 바뀐 것 없음 (공식 마이그레이션 문서 기준)`,
  newOptions: (n: number) => `새로 생긴 옵션 ${n}개는 아래 목록에서 흐리게 표시`,
  changeStatus: { removed: "삭제", deprecated: "사용 중단 예정", legacy: "옛 방식" } as Record<LegacyStatus, string>,
  docs: "공식 문서",
  newWindow: "(새 창)",
  expandsTo: "펼치면",
  fold: "접기",
  showAll: "전체 보기",
  then: "다음",
  noKey: "키 없음",

  // VS Code · Cursor 사이드바 (src/sidebar)
  sbSearch: "검색 (예: 자동재생, 간격, 줄 복제)",
  sbView: "보기",
  sbOs: "단축키 OS",
  sbAuto: "지금 파일에 맞춰",
  sbScope: (lib: string, sub?: string) => `커서 위치 · ${lib}${sub ? ` › ${sub}` : ""} 옵션`,
  sbEditorKeys: "에디터 단축키",
  sbAtCursor: "커서 위치",
  sbNoEditor: "파일을 열면 맞는 항목을 먼저 표시",
  sbNoFile: "이 파일에 맞는 라이브러리 없음. 검색하거나 보기에서 고르기",
  sbKmDefault: "기본",
  sbKeymapOther: (name: string) => `지금 키맵(${name}) 데이터 없음. IntelliJ 기본 키맵 기준`,
  sbInsertOf: (name: string) => `${name} 편집기에 넣기`,
  sbInstalled: (v: string) => `설치 v${v} 기준`,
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
  groups: { shortcut: "Shortcuts", option: "Options & Syntax", snippet: "Snippets" },
  categoryNav: "Categories",
  close: "Close",

  heroTitle: "Shortcut & Code Search",
  heroSub: "Shortcuts for work apps and options for coding, all in one place. Can't remember the name? Search for what you want to do.",
  favSub: "Only the items you starred",
  skip: "Skip to results",
  home: "keydocs home",
  help: "Extension & help",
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
  captureLabel: "Press the key combination to find. Press Esc to go back to text search.",
  capturePlaceholder: "Press keys",
  captureHint: "Finds shortcuts that match the keys you press. Keys the browser uses first (⌘W, ⌘T, etc.) can't be captured. Press Esc to stop",

  found: (n) => `${n} ${n === 1 ? "result" : "results"}`,
  pressToSearch: "Press keys to search",
  queryStatus: (q, where, n) => `${n} ${n === 1 ? "result" : "results"} for ‘${q}’${where ? ` in ${where}` : ""}`,
  copied: "Copied",
  copyFailed: "Copy failed. Select the code and copy it manually",
  inserted: "Inserted into the editor",
  noEditor: "No editor to insert into. Open a file first",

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

  tip: "Tip",
  detail: (title) => `${title} details`,
  copyName: "Copy name",
  copyNameOf: (name) => `Copy ${name}`,
  copyCode: "Copy",
  copyCodeOf: (title) => `Copy ${title} code`,
  type: "Type",
  default: "Default",
  since: "Added in",
  sinceOf: (v) => `Added in v${v}`,
  missingOf: (v) => `Not in this version. Added in v${v}`,
  versionLabel: "Your version",
  versionLatest: (v) => `Latest (v${v})`,
  versionChoice: (c) =>
    c.below ? `Below v${c.min}` : c.top ? `v${c.min}+` : c.max ? `v${c.min} – ${c.max}` : `v${c.min}`,
  presence: "Available in",
  presenceText: (p) => `${p.fromBefore ? `v${p.from} or earlier` : `v${p.from}`} – ${p.to ? `v${p.to}` : "latest"}`,
  changesTitle: (from, to, n) => `${n} ${n === 1 ? "change" : "changes"} from ${from} to v${to}`,
  noChanges: (from, to) => `No changes from ${from} to v${to} (per official migration guides)`,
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
  sbScope: (lib, sub) => `At cursor · ${lib}${sub ? ` › ${sub}` : ""} options`,
  sbEditorKeys: "Editor shortcuts",
  sbAtCursor: "At cursor",
  sbNoEditor: "Open a file to see matching items first",
  sbNoFile: "No matching library in this file. Search or pick a view",
  sbKmDefault: "Default",
  sbKeymapOther: (name: string) => `No data for keymap ${name}. Showing IntelliJ default keymap`,
  sbInsertOf: (name) => `Insert ${name} into editor`,
  sbInstalled: (v) => `Installed v${v}`,
  sbMore: (n) => `Show ${n} more`,
  sbRetroOn: "C:\\> Retro mode on (type 386 again to turn off)",
  sbRetroOff: "Retro mode off",
  sbRetroHint: "386",
};

const STRINGS: Record<Lang, Strings> = { ko, en };

/** 지금 언어의 문구. 렌더할 때마다 부르기 (모듈 맨 위에서 고정해 두면 언어가 안 바뀜) */
export const t = (): Strings => STRINGS[current];

/** 카테고리 이름·설명. 영어 문구가 없으면 한국어 그대로 */
export const catLabel = (c: Category) => (current === "en" ? (c.en?.label ?? c.label) : c.label);
export const catDesc = (c: Category) => (current === "en" ? (c.en?.desc ?? c.desc) : c.desc);
