import { getLang, t, type Lang } from "../lib/i18n";
import { isExtension } from "../lib/storage";

export function Header({ onHome, onLang }: { onHome: () => void; onLang: (l: Lang) => void }) {
  const other: Lang = getLang() === "ko" ? "en" : "ko";
  const path = getLang() === "ko" ? "ko/help/" : "help/";
  const popup = isExtension();
  return (
    <header className="header">
      <div className="header__inner">
        <a
          className="logo"
          href="./"
          aria-label={t().home}
          onClick={(e) => {
            e.preventDefault();
            onHome();
          }}
        >
          {/* favicon.svg, scripts/icons.mjs와 함께 수정 */}
          <svg className="logo__mark" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="8" fill="var(--primary-normal)" />
            <rect x="6" y="8" width="16" height="14" rx="4" fill="#fff" fillOpacity=".45" />
            <rect x="6" y="6" width="16" height="13.5" rx="4" fill="#fff" />
            <path d="M15.6 9.2 12.4 16.3" stroke="var(--primary-normal)" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <span className="logo__text">keydocs</span>
        </a>
        <nav className="header__nav">
          <button type="button" className="header__link" lang={other} onClick={() => onLang(other)}>
            {t().otherLang}
          </button>
          <a className="header__link" href={popup ? `https://keydocs.netlify.app/${path}` : path} {...(popup && { target: "_blank", rel: "noreferrer" })}>
            {t().help}
            {popup && <span className="blind"> {t().newWindow}</span>}
          </a>
        </nav>
      </div>
    </header>
  );
}
