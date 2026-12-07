import type { CategoryId } from "../types/item";
import { categories } from "../data/categories";
import type { Scope } from "./Chips";
import { stickyOffset } from "../lib/scroll";
import { catLabel, t as i18n } from "../lib/i18n";
import { useHScroll } from "../lib/hscroll";

/**
 * 검색 중일 때: 어느 카테고리에 몇 개 걸렸는지 보여주고 바로 거르기.
 * 지금 카테고리에 없어도 다른 데 있다는 걸 바로 알 수 있어요
 */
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

/**
 * 카테고리 안 소제목으로 바로 가기. 스크롤 위치에 맞춰 지금 보는 곳을 칠해요.
 * 누르면 onJump로 App에 먼저 알려서, 스크롤이 끝날 때까지 누른 곳을 그대로 칠해 둬요
 */
export function JumpNav({ targets, active, onJump }: { targets: JumpTarget[]; active: string | null; onJump: (id: string) => void }) {
  const ref = useHScroll<HTMLElement>(active);
  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    onJump(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 검색 영역(sticky) 바로 아래에 오게. "지금 보는 곳" 계산과 같은 기준선이에요
    const top = el.getBoundingClientRect().top + window.scrollY - stickyOffset();
    window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
    // 키보드 사용자도 그 섹션에서 이어서 읽게 포커스를 옮겨요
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
