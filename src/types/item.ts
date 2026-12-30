export type Os = "mac" | "win";

export type Tool = "vscode" | "cursor" | "intellij";
export type Keymap = "vscode" | "default";
/** intellij: VS Code 키맵 · intellij-default: 기본 키맵 */
export type Target = Tool | "intellij-default";

export type CategoryId =
  | "editor"
  | "figma"
  | "devtools"
  | "excel"
  | "powerpoint"
  | "word"
  | "hangul"
  | "emmet"
  | "swiper"
  | "gsap"
  | "lenis"
  | "scss"
  | "javascript"
  | "jquery"
  | "react";

/** OS별 토큰 배열. 기호(⌘, Ctrl) 변환은 화면에서만 */
export type KeyCombo = { mac: string[]; win: string[] };

type Base = {
  id: string;
  category: CategoryId;
  title: string;
  /** 검색용 별칭 (한글 · 영어 · 줄임말) */
  keywords: string[];
  note?: string;
  tip?: string;
  /** 공식 문서 확인 여부. "확인 필요"가 있으면 false */
  verified: boolean;
  /** "YYYY-MM-DD". 확인한 날짜를 모르면 생략 */
  verifiedAt?: string;
  /** 출처 URL */
  source?: string;
};

/** ">=14 <15" 형식만 허용 */
export type LibraryRef = { name: Library; versionRange: string };

export type ShortcutItem = Base & {
  kind: "shortcut";
  keys: KeyCombo;
  /** 생략 시 모든 툴 공통 */
  tools?: Target[];
  overrides?: Partial<Record<Target, { keys?: KeyCombo; note?: string }>>;
};

export type Library = "swiper" | "gsap" | "lenis" | "jquery" | "sass" | "react" | "tailwind" | "next";

export type SnippetItem = Base & {
  kind: "snippet";
  lang: "js" | "ts" | "scss" | "html" | "emmet";
  /** 자리 표시자(${1:3000}) 사용 가능 */
  code: string;
  /** Emmet을 펼친 결과 */
  preview?: string;
  library?: LibraryRef;
  docsUrl?: string;
  group?: string;
  /** 자동완성 접두어: sw- gs- ln- jq- */
  prefix?: string;
  tags?: string[];
  /** 이전 메이저 버전 문법 */
  replaces?: { versionRange: string; code: string; note: string }[];
};

export type OptionItem = Base & {
  kind: "option";
  /** 코드에 쓰는 이름 그대로 ("autoplay.delay", ".on()") */
  name: string;
  type?: string;
  /** 확인된 값만 작성 */
  default?: string;
  /** 처음 추가된 버전. 공식 문서에서 확인한 값만 작성 */
  since?: string;
  group?: string;
  /** javascript 카테고리만 생략 */
  library?: LibraryRef;
  docsUrl?: string;
};

export type Item = ShortcutItem | SnippetItem | OptionItem;

export type CategoryType = "shortcut" | "option" | "snippet";

export type Category = {
  id: CategoryId;
  type: CategoryType;
  label: string;
  desc: string;
  /** label이 브랜드 이름이면 생략 */
  en?: { label?: string; desc: string };
};
