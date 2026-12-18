import type { ReactNode } from "react";
import { cn } from "./cn";

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-end justify-between gap-5 pt-1 sm:gap-8",
        className
      )}
    >
      <div className="min-w-0 max-w-3xl space-y-2.5">
        {eyebrow ? (
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-500/20 bg-teal-500/[0.07] px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.22em] text-teal-600">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inline-flex size-full rounded-full bg-teal-500 opacity-60 animate-pulse-soft" />
              <span className="relative inline-flex size-1.5 rounded-full bg-teal-500" />
            </span>
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-[34px] leading-[1.04] font-normal tracking-[-0.025em] text-ink sm:text-[46px]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-[13.5px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
