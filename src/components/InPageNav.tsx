import type { CategoryId } from "../types/item";
import { categories } from "../data/categories";
import type { Scope } from "./Chips";
import { stickyOffset } from "../lib/scroll";
import { catLabel, t as i18n } from "../lib/i18n";
import { useHScroll } from "../lib/hscroll";

export function HitFilter({
  value,
  onChange,
  total,
  hits,
}: {
  value: Scope;
  onChange: (s: Scope) => void;
  total: number;
  hits: Partial<Record<CategoryId, number>>;
}) {
  const ref = useHScroll<HTMLDivElement>(value);
  const list = categories.filter((c) => (hits[c.id] ?? 0) > 0);
  return (
    <div ref={ref} className="hit-filter" role="group" aria-label={i18n().hitFilter}>
      <button type="button" className="hit-filter__btn" aria-pressed={value === "all"} onClick={() => onChange("all")}>
        {i18n().all} <span className="hit-filter__n">{total}</span>
      </button>
      {list.map((c) => (
        <button key={c.id} type="button" className="hit-filter__btn" aria-pressed={value === c.id} onClick={() => onChange(c.id)}>
          {catLabel(c)} <span className="hit-filter__n">{hits[c.id]}</span>
        </button>
      ))}
    </div>
  );
}

export type JumpTarget = { id: string; label: string };

export function JumpNav({ targets, active, onJump }: { targets: JumpTarget[]; active: string | null; onJump: (id: string) => void }) {
  const ref = useHScroll<HTMLElement>(active);
  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    onJump(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top + window.scrollY - stickyOffset();
    window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
    // 키보드 · 스크린리더의 읽기 위치 이동
    el.focus({ preventScroll: true });
  };
  return (
    <nav ref={ref} className="jump" aria-label={i18n().jumpNav}>
      {targets.map((t) => (
        <button
          key={t.id}
          type="button"
          className="jump__btn"
          aria-current={active === t.id ? "location" : undefined}
          onClick={() => go(t.id)}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}
