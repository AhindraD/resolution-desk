"use client";

import { type ReactNode, useEffect, useRef } from "react";

import styles from "./settlement-comparator.module.css";

export function ScrollSteps({ children }: { children: ReactNode }) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const panels = [...list.querySelectorAll("details")];
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let activeIndex = 0;
    let manualScrollPosition: number | undefined;
    let frame = 0;

    // Measure from the list start so opening a panel never moves a scroll trigger.
    function update() {
      frame = 0;
      if (!list || !motion.matches) return;
      const bounds = list.getBoundingClientRect();
      const trigger = window.innerHeight * 0.68;
      if (bounds.top > trigger || bounds.bottom < 0) return;
      if (manualScrollPosition !== undefined && Math.abs(window.scrollY - manualScrollPosition) < 120) return;

      const stride = Math.min(180, window.innerHeight * 0.22);
      const index = Math.min(panels.length - 1, Math.floor((trigger - bounds.top) / stride));
      if (index === activeIndex && manualScrollPosition === undefined) return;
      activeIndex = index;
      manualScrollPosition = undefined;
      panels.forEach((panel, panelIndex) => { panel.open = panelIndex === index; });
    }

    function schedule() {
      if (!frame && motion.matches) frame = window.requestAnimationFrame(update);
    }

    function preserveManualToggle(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("summary")) {
        manualScrollPosition = window.scrollY;
      }
    }

    list.addEventListener("click", preserveManualToggle);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      list.removeEventListener("click", preserveManualToggle);
      window.removeEventListener("scroll", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return <ol className={styles.steps} ref={listRef}>{children}</ol>;
}
