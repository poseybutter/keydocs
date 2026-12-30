import type { CategoryType } from "../types/item";
import { categories } from "../data/categories";
import type { Scope } from "./Chips";
import { Icon } from "./Icon";
import { catDesc, catLabel, t } from "../lib/i18n";

const GROUPS: CategoryType[] = ["shortcut", "option", "snippet"];

export function Home({
  favCount,
  popular,
  onPick,
  onSearch,
}: {
  favCount: number;
  popular: string[];
  onPick: (s: Scope) => void;
  onSearch: (q: string) => void;
}) {
  const s = t();
  return (
    <div className="home">
      <section className="home__block" aria-labelledby="home-popular">
        <h2 className="home__title" id="home-popular">{s.popularTitle}</h2>
        <div className="home__chips">
          {popular.map((p) => (
            <button key={p} type="button" className="chip" onClick={() => onSearch(p)}>
              {p}
            </button>
          ))}
          {favCount > 0 && (
            <button type="button" className="chip chip--fav" onClick={() => onPick("fav")}>
              <Icon name="star" size={14} />
              {s.fav} {favCount}
            </button>
          )}
        </div>
      </section>

      {GROUPS.map((g) => (
        <section key={g} className="home__block" aria-labelledby={`home-${g}`}>
          <h2 className="home__title" id={`home-${g}`}>{s.groups[g]}</h2>
          <ul className="cards">
            {categories
              .filter((c) => c.type === g)
              .map((c) => (
                <li key={c.id}>
                  <button type="button" className="card" onClick={() => onPick(c.id)}>
                    <span className="card__label">{catLabel(c)}</span>
                    <span className="card__desc">{catDesc(c)}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
