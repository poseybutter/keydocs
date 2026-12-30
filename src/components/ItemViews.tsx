import { Children, useState } from "react";
import type { OptionItem, Os, SnippetItem, Target, Tool } from "../types/item";
import type { Resolved } from "../lib/resolve";
import { Icon } from "./Icon";
import { KeyCols } from "./Kbd";
import { Hl } from "./Highlight";
import { RichText } from "./RichText";
import { t } from "../lib/i18n";
import { versionLabel, type VersionChoice } from "../lib/version";
import { presenceOf } from "../lib/versionDiff";
import { plainCode } from "../lib/snippet";

const TOOL_LABEL: Record<Tool, string> = { vscode: "VS Code", cursor: "Cursor", intellij: "IntelliJ" };

function onlyTool(tools?: Target[]): Tool | undefined {
  if (!tools) return undefined;
  const set = new Set(tools.map((t): Tool => (t === "intellij-default" ? "intellij" : t)));
  return set.size === 1 ? [...set][0] : undefined;
}
const LIB_LABEL = { swiper: "Swiper", gsap: "GSAP", lenis: "Lenis", jquery: "jQuery", sass: "Sass", react: "React", tailwind: "Tailwind CSS", next: "Next.js" } as const;

function FavButton({ on, onToggle, title }: { on: boolean; onToggle: () => void; title: string }) {
  return (
    <button
      type="button"
      className="fav"
      aria-pressed={on}
      aria-label={t().favOf(title)}
      data-tip={on ? t().favOff : t().fav}
      data-tip-pos="left"
      onClick={onToggle}
    >
      <Icon name="star" size={18} />
    </button>
  );
}

function Note({ text }: { text: string }) {
  return (
    <p className="row__note">
      <RichText text={text} />
    </p>
  );
}

type Common = { os: Os; fav: boolean; onToggleFav: () => void; q?: string };

function Row({ id, head, children, fav, onToggleFav, title, variant }: { id: string; head: React.ReactNode; children: React.ReactNode; fav: boolean; onToggleFav: () => void; title: string; variant?: "key" }) {
  const [open, setOpen] = useState(false);
  const bodyId = `row-${id}`;
  const hasBody = Children.toArray(children).length > 0;
  return (
    <li className={`row${variant ? ` row--${variant}` : ""}${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="fav row__fav"
        aria-pressed={fav}
        aria-label={t().favOf(title)}
        data-tip={fav ? t().favOff : t().fav}
        onClick={onToggleFav}
      >
        <Icon name="star" size={18} />
      </button>
      <div className="row__head">
        {hasBody && (
          <button
            type="button"
            className="row__toggle"
            aria-expanded={open}
            aria-controls={bodyId}
            aria-label={t().detail(title)}
            onClick={() => setOpen(!open)}
          />
        )}
        {head}
        <span className="row__end">
          {hasBody && (
            <span className="row__chev" aria-hidden="true">
              <Icon name="arrow" size={18} />
            </span>
          )}
        </span>
      </div>
      {hasBody && (
        <div className="row__body" id={bodyId} hidden={!open}>
          {children}
        </div>
      )}
    </li>
  );
}

export function ShortcutRow({ item, fav, onToggleFav, q }: Omit<Common, "os"> & { item: Resolved }) {
  if (item.kind !== "shortcut") return null;
  const k = item.resolvedKeys ?? item.keys;
  const note = item.resolvedNote;
  const only = onlyTool(item.tools);
  return (
    <Row
      id={item.id}
      variant="key"
      fav={fav}
      onToggleFav={onToggleFav}
      title={item.title}
      head={
        <>
          <span className="row__text">
            <span className="row__title">
              <Hl text={item.title} q={q} />
              {only && <span className="badge">{TOOL_LABEL[only]}</span>}
            </span>
          </span>
          <KeyCols keys={k} />
        </>
      }
    >
      {note && <Note text={note} />}
    </Row>
  );
}

export function OptionRow({ item, fav, onToggleFav, onCopy, q, avail }: Omit<Common, "os"> & { item: OptionItem; onCopy: (text: string) => void; avail?: "partial" | "missing" }) {
  const copyable = !item.name.includes(" · ");
  const values = item.type?.includes('"') ? item.type : undefined;
  const from = item.since ?? presenceOf(item)?.from;
  const name = <code><Hl text={item.name} q={q} /></code>;
  return (
    <li className={`opt${avail === "missing" ? " is-missing" : ""}`}>
      <FavButton on={fav} onToggle={onToggleFav} title={item.name} />
      <div className="opt__name">
        {copyable ? (
          <button type="button" className="opt__copy" aria-label={t().copyNameOf(item.name)} title={t().copyName} onClick={() => onCopy(item.name)}>
            {name}
          </button>
        ) : (
          name
        )}
      </div>
      <div className="opt__text">
        <p className="opt__desc">
          <Hl text={item.title} q={q} />
          {avail && from && <span className="opt__since">{t().sinceOf(from)}</span>}
        </p>
        {values && <p className="opt__values"><code>{values}</code></p>}
        {item.note && <p className="opt__note"><RichText text={item.note} /></p>}
      </div>
      <div className="opt__default">
        {item.default !== undefined && (
          <>
            <span className="opt__default-label">{t().default}</span>
            <code>{item.default}</code>
          </>
        )}
      </div>
      <div className="opt__acts">
        {item.docsUrl && (
          <a className="opt__docs" href={item.docsUrl} target="_blank" rel="noreferrer" aria-label={t().docsOf(item.name)}>
            {t().docs}
          </a>
        )}
      </div>
    </li>
  );
}

const LONG = 12;

export function SnippetCard({ item, fav, onToggleFav, onCopy, q, version }: Common & { item: SnippetItem; onCopy: (text: string) => void; version?: VersionChoice }) {
  const code = item.lang === "emmet" ? item.code : plainCode(item.code);
  const lines = code.split("\n").length + (item.preview ? item.preview.split("\n").length : 0);
  const isLong = lines > LONG;
  const [open, setOpen] = useState(false);
  const codeId = `code-${item.id}`;

  return (
    <article className="snip" aria-labelledby={`${codeId}-t`}>
      <header className="snip__head">
        <h3 className="snip__title" id={`${codeId}-t`}><Hl text={item.title} q={q} /></h3>
        <div className="snip__meta">
          {item.library && (
            <span className="badge badge--lib">
              {LIB_LABEL[item.library.name]} {version ? t().versionChoice(version) : `v${versionLabel(item.library.versionRange)}`}
            </span>
          )}
        </div>
        <FavButton on={fav} onToggle={onToggleFav} title={item.title} />
      </header>

      <div className={`snip__body${isLong && !open ? " is-folded" : ""}`} id={codeId}>
        {item.lang === "emmet" ? (
          <div className="emmet">
            <code className="emmet__abbr">{item.code}</code>
            {item.preview && (
              <>
                <span className="emmet__arrow" role="img" aria-label={t().expandsTo}>
                  <Icon name="arrow" size={18} />
                </span>
                <pre className="code"><code>{item.preview}</code></pre>
              </>
            )}
          </div>
        ) : (
          <pre className="code"><code>{code}</code></pre>
        )}
        <button type="button" className="copy" onClick={() => onCopy(code)} aria-label={t().copyCodeOf(item.title)}>
          <Icon name="copy" size={16} />
          <span>{t().copyCode}</span>
        </button>
      </div>

      {isLong && (
        <button type="button" className="snip__more" aria-expanded={open} aria-controls={codeId} onClick={() => setOpen(!open)}>
          {open ? t().fold : t().showAll}
        </button>
      )}


      {(item.note || item.docsUrl) && (
        <footer className="snip__foot">
          {item.note && (
            <p className="snip__note">
              <Icon name="info" size={16} />
              <span><RichText text={item.note} /></span>
            </p>
          )}
          {item.docsUrl && (
            <a className="act act--primary snip__docs" href={item.docsUrl} target="_blank" rel="noreferrer">
              {t().docs}
              <span className="blind">{t().newWindow}</span>
            </a>
          )}
        </footer>
      )}
    </article>
  );
}
