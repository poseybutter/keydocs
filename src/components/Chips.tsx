import type { CategoryId, Keymap, Library, Tool } from "../types/item";
import { t } from "../lib/i18n";
import type { VersionChoice } from "../lib/version";
import { changesAfter } from "../lib/versionDiff";
import { RichText } from "./RichText";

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
 * 라이브러리 카테고리 위 "내 버전" select. 고르면 그 버전 → 최신 바뀐 것(공식 마이그레이션 문서) 목록 +
 * 그 버전에 없는 옵션은 아래 목록에서 흐리게. 선택지가 길 수 있어서(Swiper v12~v3) 세그먼트 대신 네이티브 select
 */
export function VersionBar({
  lib,
  latest,
  choices,
  value,
  onChange,
  newCount,
}: {
  lib: Library;
  latest: string;
  choices: VersionChoice[];
  value: string;
  onChange: (v: string) => void;
  /** 고른 버전에 없는(나중에 생긴) 옵션 수 */
  newCount: number;
}) {
  const choice = choices.find((c) => c.value === value);
  const changes = choice ? changesAfter(lib, choice, latest) : [];
  const from = choice ? t().versionChoice(choice) : "";
  return (
    <div className="tool-bar tool-bar--version">
      <div className="tool-bar__group">
        <label className="tool-bar__label" htmlFor="version-select">{t().versionLabel}</label>
        <span className="select-wrap">
          <select id="version-select" className="select" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">{t().versionLatest(latest)}</option>
            {choices.map((c) => (
              <option key={c.value} value={c.value}>{t().versionChoice(c)}</option>
            ))}
          </select>
        </span>
      </div>
      {choice && (
        <section className="vdiff" aria-labelledby="vdiff-title">
          <h3 id="vdiff-title" className="vdiff__title">
            {changes.length ? t().changesTitle(from, latest, changes.length) : t().noChanges(from, latest)}
          </h3>
          {changes.length > 0 && (
            <ul className="vdiff__list">
              {changes.map((c) => (
                <li key={c.id}>
                  <a className="vdiff__item" href={c.docsUrl} target="_blank" rel="noreferrer">
                    <span className="vdiff__ver">v{c.since}</span>
                    <span className="vdiff__body">
                      <span className={`vdiff__status vdiff__status--${c.status}`}>{t().changeStatus[c.status]}</span>
                      {c.old && <code className="vdiff__old">{c.old}</code>}
                      <span className="vdiff__msg"><RichText text={c.message} /></span>
                    </span>
                    <span className="blind">{t().newWindow}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {newCount > 0 && <p className="vdiff__hint">{t().newOptions(newCount)}</p>}
        </section>
      )}
    </div>
  );
}
