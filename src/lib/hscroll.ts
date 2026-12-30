import { useEffect, useRef } from "react";

/** 가로로 넘치는 칩 줄: 세로 휠 · 마우스 드래그 → 가로 스크롤 */
export function useHScroll<T extends HTMLElement>(active: unknown) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const max = el.scrollWidth - el.clientWidth;
      // 넘치지 않거나 트랙패드 가로 스크롤이면 기본 동작
      if (max <= 0 || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    let startX = 0;
    let startLeft = 0;
    let down = false;
    let dragged = false;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || el.scrollWidth <= el.clientWidth) return;
      down = true;
      dragged = false;
      startX = e.clientX;
      startLeft = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      // 작은 흔들림은 클릭으로 처리
      if (!dragged && Math.abs(dx) < 5) return;
      if (!dragged) {
        dragged = true;
        el.setPointerCapture(e.pointerId);
        el.classList.add("is-dragging");
      }
      el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      down = false;
      el.classList.remove("is-dragging");
    };
    // 드래그 직후 클릭 방지
    const onClick = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick, true);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    // scrollIntoView는 페이지까지 스크롤하므로 직접 계산
    const box = el.getBoundingClientRect();
    const r = on.getBoundingClientRect();
    if (r.left >= box.left && r.right <= box.right) return;
    el.scrollLeft += r.left - box.left - (box.width - r.width) / 2;
  }, [active]);

  return ref;
}
