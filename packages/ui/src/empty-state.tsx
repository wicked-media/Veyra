import type { ReactNode } from "react";
import { cn } from "./cn";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  stage?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, stage, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-[1.85rem] bg-ink/[0.025] p-1.5 ring-1 ring-line-strong/50 dark:bg-white/[0.03]",
        className
      )}
    >
      <div className="reveal relative flex flex-col items-start gap-4 overflow-hidden rounded-[calc(1.85rem-0.375rem)] border border-dashed border-line-strong/70 bg-surface/80 px-6 py-10">
        <div
          className="pointer-events-none absolute -left-16 -top-20 size-56 rounded-full bg-[radial-gradient(circle_at_center,rgba(67,201,174,0.16),transparent_68%)]"
          aria-hidden="true"
        />
        <div className="relative flex size-12 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 ring-1 ring-teal-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">
          {icon}
        </div>
        <div className="relative space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-[22px] leading-tight font-normal tracking-[-0.02em] text-ink">
              {title}
            </h3>
            {stage ? (
              <span className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-faint">
                {stage}
              </span>
            ) : null}
          </div>
          <p className="max-w-xl text-[13px] leading-relaxed text-muted">{description}</p>
        </div>
        {action ? <div className="relative">{action}</div> : null}
      </div>
    </div>
  );
}
