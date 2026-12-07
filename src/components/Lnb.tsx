import { categories } from "../data/categories";
import type { CategoryId, CategoryType, Tool } from "../types/item";
import { TOOLS, type Scope } from "./Chips";
import { Icon } from "./Icon";
import { catLabel, t } from "../lib/i18n";

type Props = {
  value: Scope;
  onChange: (v: Scope) => void;
  favCount: number;
  total: number;
  counts: Partial<Record<CategoryId, number>>;
  /** 검색 중이면 개수가 검색 결과 기준이고, 0개인 메뉴는 흐리게 */
  searching: boolean;
  tool: Tool;
  /** 2depth 툴을 누르면 에디터 카테고리로 가면서 툴도 바꿔요 */
  onToolChange: (t: Tool) => void;
};

const GROUPS: CategoryType[] = ["shortcut", "option", "snippet"];

// 데스크톱 전용 왼쪽 메뉴. 태블릿 이하에서는 CatMenu(바텀시트)가 대신해요
export function Lnb({ value, onChange, favCount, total, counts, searching, tool, onToolChange }: Props) {
  const s = t();
  const groups = GROUPS.map((type) => ({ type, title: s.groups[type], items: categories.filter((c) => c.type === type) }));

  const item = (id: Scope, label: string, count: number, icon?: "star" | "search") => (
    <li key={id}>
      <button
        type="button"
        className={`lnb__item${id === "fav" ? " lnb__item--fav" : ""}${searching && count === 0 ? " is-empty" : ""}`}
        aria-pressed={value === id}
        onClick={() => onChange(id)}
      >
        {icon && <Icon name={icon} size={18} />}
        <span className="lnb__label">{label}</span>
        {/* 개수는 검색할 때만. 평소엔 메뉴 이름만 깔끔하게 */}
        {searching && <span className="lnb__count">{count}</span>}
      </button>
      {id === "editor" && !searching && (
        <ul className="lnb__sub" aria-label={s.toolLabel}>
          {TOOLS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className="lnb__subitem"
                aria-pressed={value === "editor" && tool === t.id}
                onClick={() => onToolChange(t.id)}
              >
                <span className="lnb__label">{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );

  return (
    <nav className="lnb" aria-label={s.categoryNav}>
      <ul className="lnb__list">
        {item("all", s.all, total, "search")}
        {item("fav", s.fav, favCount, "star")}
      </ul>
      {groups.map((g) => (
        <div key={g.type} className="lnb__group">
          <p className="lnb__title" id={`lnb-${g.type}`}>{g.title}</p>
          <ul className="lnb__list" aria-labelledby={`lnb-${g.type}`}>
            {g.items.map((c) => item(c.id, catLabel(c), counts[c.id] ?? 0))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
