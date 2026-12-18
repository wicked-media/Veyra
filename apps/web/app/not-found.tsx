import { ArrowUpRight } from "lucide-react";
import { LinkButton } from "@/components/link-button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-6">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(67,201,174,0.14),transparent_68%)]"
        aria-hidden="true"
      />
      <div className="page-enter relative w-full max-w-lg rounded-[2rem] bg-ink/[0.035] p-2 ring-1 ring-ink/[0.05] dark:bg-white/[0.045] dark:ring-white/[0.07]">
        <div className="rounded-[calc(2rem-0.5rem)] border border-line/80 bg-surface p-9 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_28px_70px_-40px_rgba(20,40,48,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-500/20 bg-teal-500/[0.07] px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.22em] text-teal-600">
            404 · Not found
          </p>
          <h1 className="mt-4 font-display text-[38px] leading-[1.03] font-normal tracking-[-0.025em] text-ink">
            That record is not available
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            The page may have moved, or the matter may be subject to a restriction or ethical wall.
            If you believe you should have access, speak to your firm administrator.
          </p>
          <div className="mt-7">
            <LinkButton
              href="/dashboard"
              variant="primary"
              trailingIcon={<ArrowUpRight className="size-3.5" />}
            >
              Return to dashboard
            </LinkButton>
          </div>
        </div>
      </div>
    </main>
  );
}
