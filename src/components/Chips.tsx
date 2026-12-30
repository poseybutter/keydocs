import type { CategoryId, Keymap, Tool } from "../types/item";
import { t } from "../lib/i18n";
import { ADVISORY_DATE } from "../lib/advisories";
import { advisoriesFor, allPatched, releaseOf, supportOf, type LibVersions } from "../lib/libVersion";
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

export function VersionBar({ lib, choice, onChange }: { lib: LibVersions; choice?: VersionChoice; onChange: (v: string) => void }) {
  const changes = choice ? changesAfter(lib.name, choice, lib.base) : [];
  const advisories = advisoriesFor(lib, choice);
  const patched = allPatched(lib, advisories, choice);
  const release = releaseOf(lib, choice);
  const support = supportOf(lib, choice);
  const newest = releaseOf(lib);
  const from = lib.latest?.min ?? lib.base;
  const latest = newest && !newest.stable ? `v${from} ~ ${newest.version.split(".").slice(0, 2).join(".")}` : t().versionLatest(lib.latest ? t().versionChoice(lib.latest) : `v${from}`);
  return (
    <div className="ver">
      <div className="ver__pick">
        <label className="ver__label" htmlFor="version-select">{t().versionLabel}</label>
        <span className="select-wrap">
          <select id="version-select" className="select select--sm" value={choice?.value ?? ""} onChange={(e) => onChange(e.target.value)}>
            <option value="">{latest}</option>
            {lib.choices.map((c) => (
              <option key={c.value} value={c.value}>{t().versionChoice(c)}</option>
            ))}
          </select>
        </span>
      </div>
      {release && (
        <span className="ver__release">
          {release.stable ? t().stableVersion : t().lastVersion} <strong>{release.version}</strong>
        </span>
      )}
      {support && (
        <a className="ver__release ver__support" href="https://jquery.com/support/" target="_blank" rel="noreferrer">
          {t().support[support]}
          <span className="blind">{t().newWindow}</span>
        </a>
      )}
      {advisories.length > 0 ? (
        <details className={`vdiff${patched ? "" : " vdiff--security"}`} key={`security-${choice?.value}`}>
          <summary className="vdiff__title">{t().advisories(advisories.length, patched)}</summary>
          <ul className="vdiff__list">
            {advisories.map(({ advisory: a, fixed }) => (
              <li key={a.id + a.package}>
                <a className="vdiff__item" href={`https://github.com/advisories/${a.id}`} target="_blank" rel="noreferrer">
                  <span className={`vdiff__severity vdiff__severity--${a.severity}`}>{t().severity[a.severity] ?? a.severity}</span>
                  <span className="vdiff__body">
                    <span className="vdiff__name">{t().advisoryType[a.type] ?? a.summary}</span>
                    <span className="vdiff__id">{a.cve ?? a.id}</span>
                    <span className="vdiff__msg">
                      {fixed.length ? t().fixedIn(fixed) : t().notFixed}
                    </span>
                  </span>
                  <span className="blind">{t().newWindow}</span>
                </a>
              </li>
            ))}
          </ul>
          {advisories.some(({ advisory }) => advisory.package === "react-server-dom-webpack") && <p className="vdiff__src">{t().rscOnly}</p>}
          <p className="vdiff__src">{t().advisorySource(ADVISORY_DATE)}</p>
        </details>
      ) : (
        <span className="ver__safe">{t().noAdvisories}</span>
      )}
      {changes.length > 0 && (
        <details className="vdiff" key={choice?.value}>
          <summary className="vdiff__title">{t().changesTitle(lib.latest ? undefined : lib.base)}</summary>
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
