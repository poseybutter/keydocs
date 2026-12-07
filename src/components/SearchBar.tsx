import { useEffect, useRef, useState, type RefObject } from "react";
import type { Os } from "../types/item";
import { comboFromEvent } from "../lib/keys";
import { Icon } from "./Icon";
import { Kbd } from "./Kbd";
import { t } from "../lib/i18n";

type Props = {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (q: string) => void;
  capture: boolean;
  onCaptureChange: (on: boolean) => void;
  captured: string[] | null;
  onCaptured: (combo: string[] | null) => void;
  captureDisabled: boolean;
  os: Os;
  /** 자동완성 후보. 고르면 그 말로 검색해요 */
  suggestions: string[];
  placeholder: string;
};

export function SearchBar(p: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = p.suggestions;
  const showList = open && !p.capture && list.length > 0;

  const pick = (s: string) => {
    p.onQueryChange(s);
    setOpen(false);
    setActive(-1);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && list.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % list.length);
    } else if (e.key === "ArrowUp" && showList) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? list.length - 1 : a - 1));
    } else if (e.key === "Enter" && showList && active >= 0) {
      e.preventDefault();
      pick(list[active]);
    } else if (e.key === "Escape") {
      // 목록이 열려 있으면 목록만 닫고, 한 번 더 누르면 검색어를 지워요
      if (showList) {
        e.preventDefault();
        setOpen(false);
      } else if (p.query) {
        e.preventDefault();
        p.onQueryChange("");
      }
    }
  };

  useEffect(() => {
    if (p.capture) boxRef.current?.focus();
  }, [p.capture]);

  const exitCapture = () => {
    p.onCaptureChange(false);
    p.onCaptured(null);
    requestAnimationFrame(() => p.inputRef.current?.focus());
  };

  const onCaptureKey = (e: React.KeyboardEvent) => {
    // Tab / Shift+Tab은 포커스 이동용으로 남겨 둬요 (키보드 사용자 갇힘 방지)
    if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) return;
    if (e.key === "Escape") {
      e.preventDefault();
      exitCapture();
      return;
    }
    e.preventDefault();
    const combo = comboFromEvent(e.nativeEvent);
    if (combo) p.onCaptured(combo);
  };

  return (
    <div className={`search${p.capture ? " is-capture" : ""}`}>
      {p.capture ? (
        <div
          ref={boxRef}
          className="search__field search__capture"
          tabIndex={0}
          role="textbox"
          aria-label={t().captureLabel}
          aria-describedby="capture-hint"
          onKeyDown={onCaptureKey}
        >
          <Icon name="keyboard" />
          {p.captured ? (
            <Kbd tokens={p.captured} os={p.os} size="lg" />
          ) : (
            <span className="search__placeholder">{t().capturePlaceholder}</span>
          )}
        </div>
      ) : (
        <label className="search__field">
          <Icon name="search" />
          <span className="blind">{t().searchLabel}</span>
          <input
            ref={p.inputRef}
            type="search"
            className="search__input"
            placeholder={p.placeholder}
            value={p.query}
            onChange={(e) => {
              p.onQueryChange(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onKeyDown={onInputKey}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls="suggest-list"
            aria-activedescendant={showList && active >= 0 ? `suggest-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {p.query && (
            <button type="button" className="search__clear" aria-label={t().clear} onClick={() => p.onQueryChange("")}>
              <Icon name="close" size={16} />
            </button>
          )}
        </label>
      )}

      <button
        type="button"
        className="search__mode"
        aria-pressed={p.capture}
        disabled={p.captureDisabled && !p.capture}
        onClick={() => (p.capture ? exitCapture() : p.onCaptureChange(true))}
        title={p.captureDisabled ? t().captureNone : undefined}
      >
        <Icon name={p.capture ? "close" : "keyboard"} size={18} />
        <span>{p.capture ? t().captureOff : t().capture}</span>
      </button>

      {showList && (
        <ul className="suggest" id="suggest-list" role="listbox" aria-label={t().suggestions}>
          {list.map((s, i) => (
            // 포커스는 입력창에 두고 방향키로 고르는 콤보박스 패턴이라 li를 써요
            <li
              key={s}
              id={`suggest-${i}`}
              role="option"
              aria-selected={i === active}
              className="suggest__item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
            >
              <Icon name="search" size={16} />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      )}

      {p.capture && (
        <p id="capture-hint" className="search__hint">
          {t().captureHint}
        </p>
      )}
    </div>
  );
}
