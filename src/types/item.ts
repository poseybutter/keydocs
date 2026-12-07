export type Os = "mac" | "win";

/** 에디터 카테고리 안에서 구분하는 툴. IntelliJ는 VS Code 키맵 기준 */
export type Tool = "vscode" | "cursor" | "intellij";
/** IntelliJ 키맵. 회사에서는 VS Code 키맵을 써서 기본값이 vscode */
export type Keymap = "vscode" | "default";
/**
 * 데이터에서 키를 고를 때 기준. IntelliJ는 키맵에 따라 둘로 나뉘어요
 * - intellij: IntelliJ + VS Code 키맵
 * - intellij-default: IntelliJ 기본 키맵
 */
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
  | "jquery"
  | "react";

/**
 * 키는 정규화된 토큰 배열로 저장해요.
 * 수정키: "ctrl" | "alt" | "shift" | "meta"
 * 일반 키: "P", "↓", "/", "F12", "Tab" ...
 * 화면에 그릴 때만 OS별 기호(⌘, Ctrl 등)로 바꿔요.
 */
export type KeyCombo = { mac: string[]; win: string[] };

type Base = {
  id: string;
  category: CategoryId;
  title: string;
  /** 검색용 별칭. 한글·영어·줄임말을 넉넉하게 */
  keywords: string[];
  note?: string;
  /** 실무 팁. note와 따로 💡 박스로 보여줘요. 예: "팝업존처럼 등록 개수가 바뀌는 곳에 좋아요" */
  tip?: string;
};

export type ShortcutItem = Base & {
  kind: "shortcut";
  keys: KeyCombo;
  /** 없으면 모든 툴 공통 */
  tools?: Target[];
  /** 툴마다 다를 때만 덮어써요 */
  overrides?: Partial<Record<Target, { keys?: KeyCombo; note?: string }>>;
};

export type Library = "swiper" | "gsap" | "lenis" | "jquery" | "sass" | "react";

export type SnippetItem = Base & {
  kind: "snippet";
  lang: "js" | "scss" | "html" | "emmet";
  code: string;
  /** Emmet처럼 펼친 결과를 보여줄 때 */
  preview?: string;
  library?: { name: Library; version: string };
  docsUrl?: string;
  /** 카테고리 안 소제목. 예: "자주 쓰는 믹스인" */
  group?: string;
};

/**
 * 라이브러리 옵션·메서드 한 줄. 코드 예시 없이 이름과 짧은 설명만 둬요.
 * title이 설명("한 화면에 보이는 슬라이드 수")이고, name이 코드에 쓰는 이름이에요.
 */
export type OptionItem = Base & {
  kind: "option";
  /** 코드에 쓰는 이름 그대로. 중첩이면 "autoplay.delay", 메서드면 ".on()" */
  name: string;
  /** 값 형태. 예: "number", "boolean", "number | \"auto\"" */
  type?: string;
  /** 기본값. 확실할 때만 적어요 */
  default?: string;
  /** 카테고리 안에서 묶을 소제목. 예: "ScrollTrigger" */
  group?: string;
  library: { name: Library; version: string };
  docsUrl?: string;
};

export type Item = ShortcutItem | SnippetItem | OptionItem;

/** LNB에서 묶는 기준. 키로 찾기는 shortcut에서만 돼요 */
export type CategoryType = "shortcut" | "option" | "snippet";

export type Category = {
  id: CategoryId;
  type: CategoryType;
  label: string;
  /** 칩 아래 한 줄 설명 */
  desc: string;
  /** 영어 화면용. label이 브랜드 이름 그대로면 생략 */
  en?: { label?: string; desc: string };
};
