// VS Code · Cursor · IntelliJ 사이드바 화면
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { CategoryId, Keymap, OptionItem, Os, SnippetItem, Tool } from "../types/item";
import { allItems } from "../data";
import { categories } from "../data/categories";
import { localizeItem } from "../lib/localize";
import { resolveForTool, targetOf, type Resolved } from "../lib/resolve";
import { detectOs, load, save } from "../lib/storage";
import { hostFocusEditor, hostInsert, hostReady, onHostMessage, type EditorContext } from "../lib/host";
import { getLang, catLabel, t } from "../lib/i18n";
import { shownVersion } from "../lib/version";
import { optionAvailability, presenceOf } from "../lib/versionDiff";
import { plainCode } from "../lib/snippet";
import { Hl } from "../components/Highlight";
import { RichText } from "../components/RichText";
import { Kbd } from "../components/Kbd";
import { OS_LABEL, OS_ORDER } from "../lib/keys";
import { Icon } from "../components/Icon";
import { RESULT_LIMIT, buildSections, startsCollapsed, type SbView, type Section } from "./sections";

// 숨은 레트로 모드 전환어
const RETRO_CODE = "386";
// 레트로 모드 힌트 검색어 (vscode/README.md와 짝)
const RETRO_HINT = /^(레트로|retro|도스|dos|이스터에그|easteregg|숨은|숨겨진|비밀|hidden|secret)/;
const isRetroHint = (q: string) => RETRO_HINT.test(q.toLowerCase().replace(/\s+/g, ""));

const CAT = new Map(categories.map((c) => [c.id, c]));
const nameOf = (id: CategoryId) => {
  const c = CAT.get(id);
  return c ? catLabel(c) : id;
};

/** 묶음 이름("a · b")은 삽입 불가 */
const insertable = (i: Resolved) => i.kind === "snippet" || (i.kind === "option" && !i.name.includes(" · "));

function hasDetail(i: Resolved): boolean {
  if (i.note || i.tip) return true;
  if (i.kind === "snippet") return true;
  if (i.kind === "option") return !!(i.docsUrl || i.default !== undefined || i.since || (i.type && i.type !== "method"));
  return !!(i.resolvedNote ?? i.note);
}

function scopeTitle(scope: string): string {
  const [lib, ...rest] = scope.split(".");
  return t().sbScope(nameOf(lib as CategoryId), rest.join(".") || undefined);
}

function sectionTitle(s: Section): string {
  if (s.kind === "at") return t().sbAtCursor;
  if (s.kind === "here") return scopeTitle(s.scope);
  if (s.kind === "fav") return t().fav;
  if (s.kind === "results") return t().found(s.items.length);
  if (s.cat === "editor" && !s.group) return t().sbEditorKeys;
  return s.group ?? nameOf(s.cat);
}

export default function SidebarApp() {
  const [ctx, setCtx] = useState<EditorContext>();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<SbView>("auto");
  const [favs, setFavs] = useState<string[]>(() => load<string[]>("keydocs:favs", []));
  // 기본값과 다른 섹션만 기록
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [showAll, setShowAll] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const statusTimer = useRef<number>(undefined);
  const [retro, setRetro] = useState(() => load<boolean>("keydocs:sbRetro", false));

  const flash = (msg: string) => {
    setStatus(msg);
    window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus(""), 2000);
  };

  useEffect(() => {
    document.documentElement.toggleAttribute("data-retro", retro);
  }, [retro]);

  const onQuery = (v: string) => {
    if (v.trim() === RETRO_CODE) {
      const next = !retro;
      setRetro(next);
      save("keydocs:sbRetro", next);
      setQuery("");
      flash(next ? t().sbRetroOn : t().sbRetroOff);
      return;
    }
    setQuery(v);
  };

  const [osPick, setOsPick] = useState<Os | null>(() => load<Os | null>("keydocs:sbOs", null));
  const os: Os = osPick ?? ctx?.os ?? detectOs();
  const pickOs = (o: Os) => {
    setOsPick(o);
    save("keydocs:sbOs", o);
  };
  const tool = ctx?.tool ?? load<Tool>("keydocs:tool", "vscode");
  // 데이터 없는 키맵(Eclipse 등)은 기본 키맵으로 표시
  const [keymapPick, setKeymapPick] = useState<Keymap | null>(() => load<Keymap | null>("keydocs:sbKeymap", null));
  const keymap: Keymap = keymapPick ?? (ctx?.keymap === "default" || ctx?.keymap === "other" ? "default" : "vscode");
  const pickKeymap = (k: Keymap) => {
    setKeymapPick(k);
    save("keydocs:sbKeymap", k);
  };

  useEffect(() => {
    const off = onHostMessage((msg) => {
      if (msg.type === "context") setCtx(msg.ctx);
      else if (msg.type === "inserted") {
        flash(msg.ok ? t().inserted : t().noEditor);
      }
    });
    hostReady();
    inputRef.current?.focus();
    return off;
  }, []);

  useEffect(() => setShowAll(false), [query, view]);

  const focusId = ctx?.focusId;
  useEffect(() => {
    if (focusId) setOpenId(focusId);
  }, [focusId]);

  // 이전 값 덮어쓰기 방지를 위해 클릭 시에만 저장
  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
    setFavs(next);
    save("keydocs:favs", next);
  };

  const resolved = useMemo(
    () => allItems.map((i) => resolveForTool(localizeItem(i, getLang()), targetOf(tool, keymap))).filter((i): i is Resolved => i !== null),
    [tool, keymap]
  );
  const sections = useMemo(() => buildSections({ resolved, ctx, view, favs, query, os }), [resolved, ctx, view, favs, query, os]);

  const isOpen = (s: Section) => toggled[s.key] ?? !startsCollapsed(s, sections);
  const limitOf = (s: Section) => (s.kind === "results" && !showAll ? RESULT_LIMIT : Infinity);
  const shortcuts = sections.filter(isOpen).flatMap((s) => s.items.slice(0, limitOf(s)).filter((i) => i.kind === "shortcut"));
  const showOs = shortcuts.length > 0;
  const showKeymap = tool === "intellij" && shortcuts.some((i) => i.category === "editor");
  const toggleSection = (s: Section) => setToggled((m) => ({ ...m, [s.key]: !isOpen(s) }));

  const insert = useCallback((i: Resolved) => {
    hostInsert(i.id, i.kind === "option" ? i.name : i.kind === "snippet" ? plainCode(i.code) : "");
  }, []);

  const onListKey = (e: KeyboardEvent) => {
    const nav = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-nav]") ?? [])];
    const at = nav.indexOf(document.activeElement as HTMLElement);
    const move = (n: number) => {
      e.preventDefault();
      nav[Math.max(0, Math.min(nav.length - 1, n))]?.focus();
    };
    if (e.key === "ArrowDown") move(at + 1);
    else if (e.key === "ArrowUp") {
      if (at <= 0) {
        e.preventDefault();
        inputRef.current?.focus();
      } else move(at - 1);
    } else if (e.key === "Home") move(0);
    else if (e.key === "End") move(nav.length - 1);
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const el = document.activeElement as HTMLElement | null;
      const want = e.key === "ArrowRight";
      if (el?.dataset.expanded !== undefined && (el.dataset.expanded === "true") !== want) {
        e.preventDefault();
        el.click();
      } else if (el?.dataset.row && want !== (openId === el.dataset.row)) {
        const id = el.dataset.row;
        const item = resolved.find((i) => i.id === id);
        if (item && hasDetail(item)) {
          e.preventDefault();
          setOpenId(want ? id : null);
        }
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && !(e.target instanceof HTMLSelectElement)) {
      e.preventDefault();
      if (query && e.target === inputRef.current) setQuery("");
      else hostFocusEditor();
    }
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      listRef.current?.querySelector<HTMLElement>("[data-nav]")?.focus();
    } else if (e.key === "Enter") {
      const first = sections[0]?.items.find(insertable);
      if (query.trim() && first) insert(first);
    }
  };

  const empty = sections.every((s) => s.items.length === 0);
  const hint = !query.trim() && view === "auto" ? (!ctx?.hasEditor ? t().sbNoEditor : !ctx.scope && ctx.cats.length === 0 ? t().sbNoFile : null) : null;

  return (
    <div className="sb" onKeyDown={onKeyDown}>
      <div className="sb__top">
        <label className="sb__search">
          <Icon name="search" size={14} />
          <span className="blind">{t().searchLabel}</span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder={t().sbSearch}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={onInputKey}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="sb__bar">
        <label className="sb__view">
          <span className="blind">{t().sbView}</span>
          <select value={view} onChange={(e) => setView(e.target.value as SbView)}>
            <option value="auto">{t().sbAuto}</option>
            <option value="fav">{t().fav}</option>
            {(["option", "snippet", "shortcut"] as const).map((type) => (
              <optgroup key={type} label={t().groups[type]}>
                {categories
                  .filter((c) => c.type === type)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {catLabel(c)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {showKeymap && (
          <div className="sb-os" role="group" aria-label={t().keymapLabel}>
            {(["vscode", "default"] as const).map((k) => (
              <button key={k} type="button" className="sb-os__btn" aria-pressed={keymap === k} aria-label={k === "vscode" ? t().keymapVscode : t().keymapDefault} onClick={() => pickKeymap(k)}>
                {k === "vscode" ? "VS Code" : t().sbKmDefault}
              </button>
            ))}
          </div>
        )}
        {showOs && (
          <div className="sb-os" role="group" aria-label={t().sbOs}>
            {OS_ORDER.map((o) => (
              // 좁은 사이드바라 "Win"으로 줄이고, 스크린리더는 "Windows"
              <button key={o} type="button" className="sb-os__btn" aria-pressed={os === o} aria-label={OS_LABEL[o]} onClick={() => pickOs(o)}>
                {o === "mac" ? "Mac" : "Win"}
              </button>
            ))}
          </div>
        )}
        </div>
      </div>

      <div className="sb__list" ref={listRef} onKeyDown={onListKey}>
        {hint && <p className="sb__hint">{hint}</p>}
        {showKeymap && ctx?.keymap === "other" && !keymapPick && <p className="sb__hint">{t().sbKeymapOther(ctx.keymapName ?? "?")}</p>}
        {isRetroHint(query) && <p className="sb__hint">{t().sbRetroHint}</p>}
        {empty && !isRetroHint(query) && (query.trim() || view !== "auto") && <p className="sb__hint">{view === "fav" && !query.trim() ? t().emptyFav : t().noResult}</p>}
        {sections.map((s) => {
          if (!s.items.length) return null;
          const open = isOpen(s);
          const bodyId = `sb-${s.key}`;
          const limit = limitOf(s);
          const lib = s.kind === "cat" || s.kind === "here" ? s.items.find((i): i is OptionItem | SnippetItem => "library" in i && !!i.library)?.library : undefined;
          const installed = lib && ctx?.versions[lib.name];
          return (
            <section key={s.key} className="sb-sec">
              <h2 className="sb-sec__title">
                <button
                  type="button"
                  className="sb-sec__head"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  data-nav=""
                  data-expanded={String(open)}
                  onClick={() => toggleSection(s)}
                >
                  <span className={`sb-chev${open ? " is-open" : ""}`} aria-hidden="true">
                    <Icon name="arrow" size={14} />
                  </span>
                  <span className="sb-sec__name">{sectionTitle(s)}</span>
                  {installed && <span className="sb-sec__meta">{t().sbVersion(shownVersion(installed))}</span>}
                </button>
              </h2>
              {open && (
                <ul className="sb-sec__body" id={bodyId}>
                  {s.items.slice(0, limit).map((i) => (
                    <SbRow
                      key={i.id}
                      item={i}
                      os={os}
                      q={query}
                      fav={favs.includes(i.id)}
                      onFav={() => toggleFav(i.id)}
                      onInsert={() => insert(i)}
                      open={openId === i.id}
                      onToggle={() => setOpenId(openId === i.id ? null : i.id)}
                      installed={"library" in i && i.library ? ctx?.versions[i.library.name] : undefined}
                      showCat={s.kind === "results" || s.kind === "fav"}
                    />
                  ))}
                  {s.items.length > limit && (
                    <li>
                      <button type="button" className="sb-more" data-nav="" onClick={() => setShowAll(true)}>
                        {t().sbMore(s.items.length - limit)}
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <div className="sb__status" role="status" aria-live="polite">
        {status}
      </div>
    </div>
  );
}

function SbRow(props: {
  item: Resolved;
  os: Os;
  q: string;
  fav: boolean;
  onFav: () => void;
  onInsert: () => void;
  open: boolean;
  onToggle: () => void;
  installed?: string;
  showCat: boolean;
}) {
  const { item: i, os, q, fav, onFav, onInsert, open, onToggle, installed, showCat } = props;
  const canInsert = insertable(i);
  const detail = hasDetail(i);
  const detailId = `sbd-${i.id}`;
  const missing = i.kind === "option" && optionAvailability(i, installed) === "missing";
  const from = missing ? presenceOf(i)?.from : undefined;
  const name = i.kind === "option" ? i.name : i.title;
  const desc = i.kind === "option" ? i.title : i.kind === "snippet" ? (i.prefix ?? "") : "";

  const label = (
    <>
      <span className={`sb-row__name${i.kind === "option" ? " is-code" : ""}`}>
        <Hl text={name} q={q} />
      </span>
      {desc && (
        <span className="sb-row__desc">
          <Hl text={desc} q={q} />
        </span>
      )}
      {from && (
        <span className="sb-badge">
          <span aria-hidden="true">v{from}+</span>
          <span className="blind">{t().missingOf(from)}</span>
        </span>
      )}
      {showCat && <span className="sb-row__cat">{nameOf(i.category)}</span>}
      {i.kind === "shortcut" && (
        <span className="sb-row__keys">
          {(i.resolvedKeys ?? i.keys)[os].length ? <Kbd tokens={(i.resolvedKeys ?? i.keys)[os]} os={os} size="sm" /> : <span aria-label={t().noKey}>—</span>}
        </span>
      )}
    </>
  );

  return (
    <li className={`sb-row${missing ? " is-missing" : ""}${open ? " is-open" : ""}`}>
      <div className="sb-row__line">
        <button type="button" className={`sb-fav${fav ? " is-on" : ""}`} aria-pressed={fav} aria-label={t().favOf(name)} onClick={onFav}>
          <Icon name="star" size={12} />
        </button>
        {canInsert ? (
          <button type="button" className="sb-row__main" data-nav="" data-row={i.id} aria-label={t().sbInsertOf(name)} onClick={onInsert}>
            {label}
            <span className="sb-row__ins" aria-hidden="true">
              <Icon name="insert" size={14} />
            </span>
          </button>
        ) : detail ? (
          <button type="button" className="sb-row__main" data-nav="" data-row={i.id} aria-expanded={open} aria-controls={detailId} onClick={onToggle}>
            {label}
          </button>
        ) : (
          <span className="sb-row__main is-static" tabIndex={0} data-nav="">
            {label}
          </span>
        )}
        {canInsert && detail && (
          <button type="button" className="sb-row__more" aria-expanded={open} aria-controls={detailId} aria-label={t().detail(name)} onClick={onToggle}>
            <span className={`sb-chev${open ? " is-open" : ""}`} aria-hidden="true">
              <Icon name="arrow" size={14} />
            </span>
          </button>
        )}
      </div>
      {open && (
        <div className="sb-detail" id={detailId}>
          {i.kind === "option" && (i.type || i.default !== undefined || i.since) && (
            <dl className="sb-spec">
              {i.type && i.type !== "method" && (
                <div>
                  <dt>{t().type}</dt>
                  <dd><code>{i.type}</code></dd>
                </div>
              )}
              {i.default !== undefined && (
                <div>
                  <dt>{t().default}</dt>
                  <dd><code>{i.default}</code></dd>
                </div>
              )}
              {i.since && (
                <div>
                  <dt>{t().since}</dt>
                  <dd>v{i.since}</dd>
                </div>
              )}
            </dl>
          )}
          {i.kind === "snippet" && <pre className="sb-code"><code>{i.preview ?? plainCode(i.code)}</code></pre>}
          {(i.kind === "shortcut" ? (i.resolvedNote ?? i.note) : i.note) && (
            <p className="sb-note">
              <RichText text={(i.kind === "shortcut" ? (i.resolvedNote ?? i.note) : i.note)!} />
            </p>
          )}
          {i.tip && (
            <p className="sb-note sb-note--tip">
              <span className="sb-note__label">{t().tip}</span> <RichText text={i.tip} />
            </p>
          )}
          {"docsUrl" in i && i.docsUrl && (
            <a className="sb-docs" href={i.docsUrl} target="_blank" rel="noreferrer">
              {t().docs}
              <span className="blind">{t().newWindow}</span>
            </a>
          )}
        </div>
      )}
    </li>
  );
}
