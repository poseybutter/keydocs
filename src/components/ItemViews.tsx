import { Children, useState } from "react";
import type { OptionItem, Os, SnippetItem, Target, Tool } from "../types/item";
import type { Resolved } from "../lib/resolve";
import { Icon } from "./Icon";
import { KeyCols } from "./Kbd";
import { Hl } from "./Highlight";
import { RichText } from "./RichText";
import { t } from "../lib/i18n";
import { isRecent, versionLabel } from "../lib/version";
import { optionAvailability, presenceOf } from "../lib/versionDiff";
import { plainCode } from "../lib/snippet";

const TOOL_LABEL: Record<Tool, string> = { vscode: "VS Code", cursor: "Cursor", intellij: "IntelliJ" };

/** 한 툴 전용이면 그 툴 이름 (IntelliJ 두 키맵은 같은 툴로 봐요) */
function onlyTool(tools?: Target[]): Tool | undefined {
  if (!tools) return undefined;
  const set = new Set(tools.map((t): Tool => (t === "intellij-default" ? "intellij" : t)));
  return set.size === 1 ? [...set][0] : undefined;
}
const LIB_LABEL = { swiper: "Swiper", gsap: "GSAP", lenis: "Lenis", jquery: "jQuery", sass: "Sass", react: "React", tailwind: "Tailwind CSS" } as const;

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

// 팁: 제목을 달아서 메모(동작 설명)와 구분해요
function Tip({ text }: { text: string }) {
  return (
    <div className="tip">
      <p className="tip__title">
        <span aria-hidden="true">💡</span> {t().tip}
      </p>
      <p className="tip__text">
        <RichText text={text} />
      </p>
    </div>
  );
}

function Note({ text }: { text: string }) {
  return (
    <p className="row__note">
      <RichText text={text} />
    </p>
  );
}

type Common = { os: Os; fav: boolean; onToggleFav: () => void; /** 검색어. 제목에서 겹치는 부분을 칠해요 */ q?: string };

/**
 * 한 줄 = 앞쪽 별(즐겨찾기) + 이름·설명(·키). 메모·팁 같은 상세 설명은 눌러서 펼쳐요.
 * 처음 보는 화면에 정보가 너무 많으면 오히려 못 찾아서요. 펼칠 게 없으면 누를 수도 없게 둬요.
 * 펼치기 버튼은 줄 전체를 덮는 투명 버튼이에요. 버튼 안에 버튼(이름 복사)을 넣을 수 없어서요
 */
function Row({ id, head, children, fav, onToggleFav, title, variant, muted }: { id: string; head: React.ReactNode; children: React.ReactNode; fav: boolean; onToggleFav: () => void; title: string; variant?: "key" | "opt"; /** 고른 버전에 없는 옵션 */ muted?: boolean }) {
  const [open, setOpen] = useState(false);
  const bodyId = `row-${id}`;
  const hasBody = Children.toArray(children).length > 0;
  return (
    <li className={`row${variant ? ` row--${variant}` : ""}${open ? " is-open" : ""}${muted ? " is-missing" : ""}`}>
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
      {item.tip && <Tip text={item.tip} />}
    </Row>
  );
}

export function OptionRow({ item, fav, onToggleFav, onCopy, q, version }: Omit<Common, "os"> & { item: OptionItem; onCopy: (text: string) => void; /** 고른 "내 버전". 없으면 최신 */ version?: string }) {
  // "a · b"처럼 여러 개를 묶은 건 그대로 붙여 넣을 수 없어서 복사 버튼을 빼요
  const copyable = !item.name.includes(" · ");
  const type = item.type && item.type !== "method" ? item.type : undefined;
  const avail = optionAvailability(item, version);
  const presence = presenceOf(item);
  // 배지 글자: since가 없으면 있는 버전의 시작 (Swiper 공식 타입 표)
  const from = item.since ?? presence?.from;
  // 버전을 골랐으면 그 버전 기준(없음 · 중간부터)만, 안 골랐으면 최근에 들어온 것만 배지
  const showRecent = !version && item.since && item.library && isRecent(item.library.name, item.since);
  return (
    <Row
      id={item.id}
      variant="opt"
      muted={avail === "missing"}
      fav={fav}
      onToggleFav={onToggleFav}
      title={item.name}
      head={
        <span className="row__text">
          <span className="opt__label">
            <code className="opt__name"><Hl text={item.name} q={q} /></code>
            {copyable && (
              <button type="button" className="icon-btn opt__copy" aria-label={t().copyNameOf(item.name)} data-tip={t().copyName} onClick={() => onCopy(item.name)}>
                <Icon name="copy" size={16} />
              </button>
            )}
            {(showRecent || avail !== "ok") && (
              <span className={`badge ${avail === "missing" ? "badge--missing" : "badge--since"}`}>
                <span aria-hidden="true">v{from}+</span>
                <span className="blind">{avail === "missing" ? t().missingOf(from!) : t().sinceOf(from!)}</span>
              </span>
            )}
          </span>
          <span className="opt__desc"><Hl text={item.title} q={q} /></span>
        </span>
      }
    >
      {(type || item.default !== undefined || presence) && (
        <dl className="spec">
          {type && (
            <div className="spec__item">
              <dt>{t().type}</dt>
              <dd><code>{type}</code></dd>
            </div>
          )}
          {item.default !== undefined && (
            <div className="spec__item">
              <dt>{t().default}</dt>
              <dd><code>{item.default}</code></dd>
            </div>
          )}
          {presence && (
            <div className="spec__item">
              <dt>{t().presence}</dt>
              <dd>{t().presenceText(presence)}</dd>
            </div>
          )}
        </dl>
      )}
      {item.note && <Note text={item.note} />}
      {item.tip && <Tip text={item.tip} />}
      {item.docsUrl && (
        <a className="act act--primary" href={item.docsUrl} target="_blank" rel="noreferrer">
          {t().docs}
          <span className="blind">{t().newWindow}</span>
        </a>
      )}
    </Row>
  );
}

const LONG = 12;

export function SnippetCard({ item, fav, onToggleFav, onCopy, q }: Common & { item: SnippetItem; onCopy: (text: string) => void }) {
  // 에디터 자리 표시자(${1:.box})는 빼고 보여주고 복사해요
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
              {LIB_LABEL[item.library.name]} v{versionLabel(item.library.versionRange)}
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
                <span className="emmet__arrow" aria-label={t().expandsTo}>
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

      {item.tip && <Tip text={item.tip} />}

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
