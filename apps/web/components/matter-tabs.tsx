"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { cn } from "@veyra/ui";

interface MatterTab {
  key: string;
  label: string;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function MatterTabs({
  matterId,
  tabs,
  activeTab
}: {
  matterId: string;
  tabs: MatterTab[];
  activeTab: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const previousRef = useRef<Rect | null>(null);

  const place = useCallback(
    (animate: boolean) => {
      const container = containerRef.current;
      const indicator = indicatorRef.current;
      const active = linkRefs.current[activeTab];
      if (!container || !indicator || !active) return;

      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const next: Rect = {
        x: activeRect.left - containerRect.left - container.clientLeft,
        y: activeRect.top - containerRect.top - container.clientTop,
        width: activeRect.width,
        height: activeRect.height
      };

      indicator.style.width = `${next.width}px`;
      indicator.style.height = `${next.height}px`;

      const previous = previousRef.current;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (
        animate &&
        previous &&
        !reducedMotion &&
        typeof indicator.animate === "function" &&
        (previous.x !== next.x || previous.y !== next.y || previous.width !== next.width)
      ) {
        indicator.animate(
          [
            {
              transform: `translate3d(${previous.x}px, ${previous.y}px, 0) scaleX(${
                previous.width / next.width
              })`,
              opacity: 0.65
            },
            { transform: `translate3d(${next.x}px, ${next.y}px, 0) scaleX(1)`, opacity: 1 }
          ],
          { duration: 560, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
        );
      }

      indicator.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
      indicator.style.opacity = "1";
      previousRef.current = next;
    },
    [activeTab]
  );

  useEffect(() => {
    place(previousRef.current !== null);
  }, [place]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onResize = () => place(false);
    window.addEventListener("resize", onResize);

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(onResize);
      observer.observe(container);
    }

    if (typeof document.fonts !== "undefined" && document.fonts.ready) {
      void document.fonts.ready.then(onResize);
    }

    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [place]);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-wrap items-center gap-1 rounded-[1.6rem] border border-line/70 bg-ink/[0.035] p-1.5 ring-1 ring-ink/[0.03] dark:bg-white/[0.04] dark:ring-white/[0.05]"
      role="navigation"
      aria-label="Matter tabs"
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-0 origin-left rounded-full bg-surface opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_12px_26px_-16px_rgba(10,30,40,0.5)] ring-1 ring-line/70 dark:bg-surface-raised dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
      />
      {tabs.map((entry) => {
        const active = activeTab === entry.key;
        return (
          <Link
            key={entry.key}
            ref={(node) => {
              linkRefs.current[entry.key] = node;
            }}
            href={`/matters/${matterId}?tab=${entry.key}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative z-10 whitespace-nowrap rounded-full px-4 py-2 text-[12.5px] font-medium transition-[color,transform] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5",
              active ? "text-ink" : "text-muted hover:text-ink"
            )}
          >
            {entry.label}
          </Link>
        );
      })}
    </div>
  );
}
