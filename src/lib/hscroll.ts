import { useEffect, useRef } from "react";

/**
 * 가로로 넘치는 칩 줄(모바일 검색 결과 거르기 · 목차)용 훅.
 * - 스크롤바를 숨겨서 마우스로는 못 움직이니까 세로 휠을 가로 스크롤로 바꿔요. 끝에 닿으면 페이지 스크롤로 넘겨요
 * - 마우스로 끌어서도 넘길 수 있어요
 * - 선택된 칩(aria-pressed / aria-current)이 화면 밖이면 가운데로 데려와요
 */
export function useHScroll<T extends HTMLElement>(active: unknown) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const max = el.scrollWidth - el.clientWidth;
      // 안 넘치거나 트랙패드 가로 스크롤이면 브라우저 기본 동작
      if (max <= 0 || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    // 마우스로 끌어서 넘기기 (터치는 브라우저가 알아서 해요)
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
      // 살짝 흔들린 건 클릭으로 봐요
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
    // 끌고 나서 손을 떼면 칩 클릭으로 처리되지 않게 한 번 막아요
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
    // scrollIntoView는 페이지 세로 스크롤까지 움직여서 직접 계산해요
    const box = el.getBoundingClientRect();
    const r = on.getBoundingClientRect();
    if (r.left >= box.left && r.right <= box.right) return;
    el.scrollLeft += r.left - box.left - (box.width - r.width) / 2;
  }, [active]);

  return ref;
}
