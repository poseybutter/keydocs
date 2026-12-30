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

export function VersionBar({ lib, latest, choices, value, onChange }: { lib: Library; latest: string; choices: VersionChoice[]; value: string; onChange: (v: string) => void }) {
  const choice = choices.find((c) => c.value === value);
  const changes = choice ? changesAfter(lib, choice, latest) : [];
  return (
    <div className="ver">
      <div className="ver__pick">
        <label className="ver__label" htmlFor="version-select">{t().versionLabel}</label>
        <span className="select-wrap">
          <select id="version-select" className="select select--sm" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">{lib === "jquery" ? `v${latest}` : t().versionLatest(latest)}</option>
            {choices.map((c) => (
              <option key={c.value} value={c.value}>{t().versionChoice(c)}</option>
            ))}
          </select>
        </span>
      </div>
      {changes.length > 0 && (
        <details className="vdiff" key={value}>
          <summary className="vdiff__title">{t().changesTitle(latest, changes.length)}</summary>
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
        </details>
      )}
    </div>
  );
}
