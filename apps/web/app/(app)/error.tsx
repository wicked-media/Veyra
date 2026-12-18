"use client";

import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "@veyra/ui";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto mt-16 max-w-lg rounded-[2rem] bg-ink/[0.035] p-2 ring-1 ring-ink/[0.05] dark:bg-white/[0.045] dark:ring-white/[0.07]">
      <div className="rounded-[calc(2rem-0.5rem)] border border-line/80 bg-surface p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_24px_60px_-40px_rgba(20,40,48,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="grid size-12 place-items-center rounded-2xl bg-danger/10 text-danger ring-1 ring-danger/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
          <CircleAlert className="size-5" aria-hidden />
        </div>
        <h1 className="mt-5 font-display text-[32px] leading-tight font-normal tracking-[-0.02em] text-ink">
          Something went wrong
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The request could not be completed. The error has been logged with a request reference.
          No changes were saved unless the page confirms otherwise.
        </p>
        <Button
          type="button"
          className="mt-6"
          onClick={() => reset()}
          trailingIcon={<RefreshCw className="size-3.5" />}
        >
          Try again
        </Button>
      </div>
    </div>
  );
}
