"use client";

import { useEffect, useRef, useState } from "react";

export function FilterTabs({ children, active }: { children: React.ReactNode; active: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft < el.scrollWidth - el.clientWidth - 1;
      setEdges((old) => (old.left === left && old.right === right ? old : { left, right }));
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
      const max = el.scrollWidth - el.clientWidth;
      const next = Math.max(0, Math.min(max, el.scrollLeft + e.deltaY * unit));
      if (Math.abs(next - el.scrollLeft) < 0.5) return;
      e.preventDefault();
      el.scrollLeft = next;
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    el.addEventListener("scroll", update, { passive: true });
    el.addEventListener("wheel", wheel, { passive: false });
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reveal = () => {
      const tab = el.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!tab) return;
      const box = el.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      const padding = 16;
      if (rect.left < box.left + padding) {
        el.scrollLeft = Math.max(0, el.scrollLeft - (box.left + padding - rect.left));
      } else if (rect.right > box.right - padding) {
        el.scrollLeft += rect.right - (box.right - padding);
      }
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active]);

  function scrollByPage(direction: number) {
    const el = ref.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.7, behavior: "smooth" });
  }

  function endDrag() {
    const el = ref.current;
    const d = drag.current;
    if (d?.moved) suppressClick.current = true;
    if (el && d && el.hasPointerCapture(d.id)) el.releasePointerCapture(d.id);
    el?.classList.remove("dragging");
    drag.current = null;
  }

  return (
    <div className="tabs-scroll-wrap">
      <div
        ref={ref}
        className="tabs-scroll"
        role="tablist"
        onPointerDown={(e) => {
          suppressClick.current = false;
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (e.buttons !== 1) {
            endDrag();
            return;
          }
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) > 5) {
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.classList.add("dragging");
          }
          if (d.moved) e.currentTarget.scrollLeft = d.left - dx;
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => {
          if (drag.current && !drag.current.moved) drag.current = null;
        }}
        onClickCapture={(e) => {
          if (suppressClick.current && e.detail !== 0) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        {children}
      </div>
      {edges.left ? (
        <button type="button" className="tabs-scroll-arrow tabs-scroll-arrow-left" aria-label="Предыдущие вкладки" onClick={() => scrollByPage(-1)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
      ) : null}
      {edges.right ? (
        <button type="button" className="tabs-scroll-arrow tabs-scroll-arrow-right" aria-label="Следующие вкладки" onClick={() => scrollByPage(1)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
      ) : null}
    </div>
  );
}
