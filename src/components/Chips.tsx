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
