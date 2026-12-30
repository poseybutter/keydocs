import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { CategoryType } from "../types/item";
import { categories } from "../data/categories";
import type { Scope } from "./Chips";
import { Icon } from "./Icon";
import { catLabel, t } from "../lib/i18n";

const GROUPS: CategoryType[] = ["shortcut", "option", "snippet"];

export function CatMenu({ value, onChange }: { value: Scope; onChange: (v: Scope) => void }) {
  const s = t();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const cat = categories.find((c) => c.id === value);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      // showModal이 없는 환경(jsdom) 대응
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
      d.querySelector<HTMLElement>('.sheet__item[aria-pressed="true"]')?.focus();
    } else if (!open && d.open) {
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
    }
  }, [open]);

  const head = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; dy: number; id: number } | null>(null);
  const justDragged = useRef(false); // 끌기 직후 발생하는 클릭 무시
  const onGrabDown = (e: PointerEvent<HTMLDialogElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const bottom = head.current?.getBoundingClientRect().bottom ?? 0;
    if (e.clientY > bottom) return;
    drag.current = { y: e.clientY, dy: 0, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    ref.current?.classList.remove("is-settling");
  };
  const onGrabMove = (e: PointerEvent<HTMLDialogElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId || !ref.current) return;
    g.dy = Math.max(0, e.clientY - g.y);
    ref.current.style.transform = g.dy ? `translateY(${g.dy}px)` : "";
  };
  const onGrabUp = () => {
    const g = drag.current;
    const d = ref.current;
    drag.current = null;
    if (!g || !d) return;
    justDragged.current = g.dy > 0;
    if (g.dy > 80) {
      d.style.transform = "";
      setOpen(false);
      return;
    }
    d.classList.add("is-settling");
    d.style.transform = "";
  };

  const pick = (id: Scope) => {
    setOpen(false);
    onChange(id);
  };

  const item = (id: Scope, label: string, icon?: "star" | "search") => (
    <li key={id}>
      <button type="button" className={`sheet__item${id === "fav" ? " sheet__item--fav" : ""}`} aria-pressed={value === id} onClick={() => pick(id)}>
        {icon && <Icon name={icon} size={16} />}
        {label}
      </button>
    </li>
  );

  return (
    <>
      <button type="button" className="cat-menu" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="cat-menu__icon">
          <Icon name="menu" size={20} />
        </span>
        {cat && (
          <>
            <span className="cat-menu__group">{s.groups[cat.type]}</span>
            <Icon name="arrow" size={14} />
          </>
        )}
        <span className="cat-menu__current">{cat ? catLabel(cat) : value === "fav" ? s.fav : s.all}</span>
        <span className="cat-menu__caret">
          <Icon name="arrow" size={16} />
        </span>
      </button>

      <dialog
        ref={ref}
        className="sheet"
        aria-labelledby="sheet-title"
        onClose={() => setOpen(false)}
        onPointerDown={onGrabDown}
        onPointerMove={onGrabMove}
        onPointerUp={onGrabUp}
        onPointerCancel={onGrabUp}
        // 시트 안 빈 곳도 target이 dialog라 좌표로 구분
        onClick={(e) => {
          if (justDragged.current) {
            justDragged.current = false;
            return;
          }
          const r = e.currentTarget.getBoundingClientRect();
          if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) setOpen(false);
        }}
      >
        <div className="sheet__body">
          <div ref={head} className="sheet__head">
            <span className="sheet__handle" aria-hidden="true" />
            <h2 className="sheet__title" id="sheet-title">{s.categoryNav}</h2>
            <button type="button" className="icon-btn" aria-label={s.close} onClick={() => setOpen(false)}>
              <Icon name="close" size={20} />
            </button>
          </div>
          <ul className="sheet__list">
            {item("all", s.all, "search")}
            {item("fav", s.fav, "star")}
          </ul>
          {GROUPS.map((type) => (
            <div key={type} className="sheet__group">
              <p className="sheet__group-title" id={`sheet-${type}`}>{s.groups[type]}</p>
              <ul className="sheet__list" aria-labelledby={`sheet-${type}`}>
                {categories.filter((c) => c.type === type).map((c) => item(c.id, catLabel(c)))}
              </ul>
            </div>
          ))}
        </div>
      </dialog>
    </>
  );
}
