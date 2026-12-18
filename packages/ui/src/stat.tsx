import type { ReactNode } from "react";
import { cn } from "./cn";

export interface StatCardProps {
  label: string;
  value: ReactNode;
  detail?: string;
  icon?: ReactNode;
  className?: string;
}

export function StatCard({ label, value, detail, icon, className }: StatCardProps) {
  return (
    <div
      className={cn(
        "group rounded-[1.85rem] bg-ink/[0.035] p-1.5 ring-1 ring-ink/[0.05]",
        "transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-1",
        "dark:bg-white/[0.045] dark:ring-white/[0.07]",
        className
      )}
    >
      <div className="reveal relative overflow-hidden rounded-[calc(1.85rem-0.375rem)] border border-line/80 bg-surface p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_18px_40px_-30px_rgba(20,40,48,0.35)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div
          className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full bg-[radial-gradient(circle_at_center,rgba(67,201,174,0.22),transparent_68%)] opacity-70 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-125"
          aria-hidden="true"
        />
        <div className="relative flex items-start justify-between gap-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">{label}</p>
          {icon ? (
            <span className="grid size-8 place-items-center rounded-full bg-teal-500/10 text-teal-600 ring-1 ring-teal-500/15 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-rotate-6 group-hover:scale-110">
              {icon}
            </span>
          ) : null}
        </div>
        <p className="relative mt-4 font-display text-[44px] leading-none font-normal tracking-[-0.03em] text-ink tabular-nums">
          {value}
        </p>
        {detail ? <p className="relative mt-2 text-xs text-muted">{detail}</p> : null}
      </div>
    </div>
  );
}
