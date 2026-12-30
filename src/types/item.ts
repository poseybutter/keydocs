export type Os = "mac" | "win";

export type Tool = "vscode" | "cursor" | "intellij";
export type Keymap = "vscode" | "default";
/** intellij는 VS Code 키맵, intellij-default는 기본 키맵 */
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

export type KeyCombo = { mac: string[]; win: string[] };

type Base = {
  id: string;
  category: CategoryId;
  title: string;
  keywords: string[];
  note?: string;
  tip?: string;
  verified: boolean;
  /** YYYY-MM-DD */
  verifiedAt?: string;
  source?: string;
};

/** ">=14 <15" 형식만 */
export type LibraryRef = { name: Library; versionRange: string };

export type ShortcutItem = Base & {
  kind: "shortcut";
  keys: KeyCombo;
  tools?: Target[];
  overrides?: Partial<Record<Target, { keys?: KeyCombo; note?: string }>>;
};

export type Library = "swiper" | "gsap" | "lenis" | "jquery" | "sass" | "react" | "tailwind" | "next";

export type SnippetItem = Base & {
  kind: "snippet";
  lang: "js" | "ts" | "scss" | "html" | "emmet";
  code: string;
  preview?: string;
  library?: LibraryRef;
  docsUrl?: string;
  group?: string;
  prefix?: string;
  tags?: string[];
  replaces?: { versionRange: string; code: string; note: string }[];
};

export type OptionItem = Base & {
  kind: "option";
  name: string;
  type?: string;
  default?: string;
  since?: string;
  group?: string;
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
  en?: { label?: string; desc: string };
};
