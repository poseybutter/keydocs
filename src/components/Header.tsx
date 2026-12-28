import { getLang, t } from "../lib/i18n";
import { isExtension } from "../lib/storage";

export function Header({ onHome }: { onHome: () => void }) {
  const path = getLang() === "ko" ? "ko/help/" : "help/";
  // 확장 프로그램 zip에는 도움말이 없어서 웹 주소를 새 탭으로
  const popup = isExtension();
  return (
    <header className="header">
      <div className="header__inner">
        <a
          className="logo"
          href="./"
          aria-label={t().home}
          onClick={(e) => {
            // 새로고침 없이 첫 화면으로 (검색어·카테고리 초기화)
            e.preventDefault();
            onHome();
          }}
        >
          {/* "/" 키캡: 누르면 검색 시작하는 그 키. public/favicon.svg랑 같이 바꿀 것 */}
          <svg className="logo__mark" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="8" fill="var(--primary-normal)" />
            <rect x="6" y="8" width="16" height="14" rx="4" fill="#fff" fillOpacity=".45" />
            <rect x="6" y="6" width="16" height="13.5" rx="4" fill="#fff" />
            <path d="M15.6 9.2 12.4 16.3" stroke="var(--primary-normal)" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <span className="logo__text">keydocs</span>
        </a>
        <a className="header__link" href={popup ? `https://keydocs.netlify.app/${path}` : path} {...(popup && { target: "_blank", rel: "noreferrer" })}>
          {t().help}
          {popup && <span className="blind"> {t().newWindow}</span>}
        </a>
      </div>
    </header>
  );
}
