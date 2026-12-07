import type { CategoryId, Keymap, Tool } from "../types/item";
import { t } from "../lib/i18n";
import type { VersionChoice } from "../lib/version";

export type Scope = "all" | "fav" | CategoryId;

export const TOOLS: { id: Tool; label: string }[] = [
  { id: "vscode", label: "VS Code" },
  { id: "cursor", label: "Cursor" },
  { id: "intellij", label: "IntelliJ" },
];

const KEYMAPS: { id: Keymap; label: () => string }[] = [
  { id: "vscode", label: () => t().keymapVscode },
  { id: "default", label: () => t().keymapDefault },
];

/**
 * 에디터 기준(툴) + IntelliJ면 키맵 탭.
 * 데스크톱 에디터 메뉴에서는 툴은 LNB 2depth가 대신해서 숨기고, 키맵 탭만 남겨요
 */
export function ToolSegment({
  value,
  onChange,
  keymap,
  onKeymapChange,
  lnbCovers = false,
}: {
  value: Tool;
  onChange: (t: Tool) => void;
  keymap: Keymap;
  onKeymapChange: (k: Keymap) => void;
  lnbCovers?: boolean;
}) {
  const ij = value === "intellij";
  return (
    <div className={`tool-bar${lnbCovers && !ij ? " tool-bar--lnb" : ""}`}>
      <div className={`tool-bar__group${lnbCovers ? " tool-bar__group--lnb" : ""}`}>
        <span className="tool-bar__label" id="tool-label">{t().toolLabel}</span>
        <div className="seg" role="group" aria-labelledby="tool-label">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" className="seg__btn" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {ij && (
        <div className="tool-bar__group">
          <span className="tool-bar__label" id="keymap-label">{t().keymapLabel}</span>
          <div className="seg" role="group" aria-labelledby="keymap-label">
            {KEYMAPS.map((k) => (
              <button key={k.id} type="button" className="seg__btn" aria-pressed={keymap === k.id} onClick={() => onKeymapChange(k.id)}>
                {k.label()}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 라이브러리 카테고리 위 "내 버전" select. 고르면 그 버전에 없는 옵션을 옅게 표시해요.
 * 선택지가 길 수 있어서(Swiper v13~v3) 세그먼트 대신 네이티브 select
 */
export function VersionBar({
  latest,
  choices,
  value,
  onChange,
}: {
  latest: string;
  choices: VersionChoice[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="tool-bar">
      <div className="tool-bar__group">
        <label className="tool-bar__label" htmlFor="version-select">{t().versionLabel}</label>
        <select id="version-select" className="select" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t().versionLatest(latest)}</option>
          {choices.map((c) => (
            <option key={c.value} value={c.value}>{t().versionChoice(c)}</option>
          ))}
        </select>
      </div>
      {value && <p className="tool-bar__hint">{t().versionHint}</p>}
    </div>
  );
}
