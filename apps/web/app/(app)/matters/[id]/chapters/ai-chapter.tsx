import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { AiProposalView, AiThreadSummary, FirmClock } from "@veyra/core";
import { Card, CardContent, CardHeader, CardTitle, EmptyState } from "@veyra/ui";
import { LinkButton } from "@/components/link-button";
import { AiProposalList } from "@/components/ai/proposal-list";

export function AiChapter({
  matterId,
  threads,
  proposals,
  canApproveAi,
  currentUserId,
  clock
}: {
  matterId: string;
  threads: AiThreadSummary[];
  proposals: AiProposalView[];
  canApproveAi: boolean;
  currentUserId: string;
  clock: FirmClock;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Matter AI threads</CardTitle>
          <Sparkles className="size-4 text-teal-600" aria-hidden />
        </CardHeader>
        <CardContent className="space-y-3">
          {threads.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="size-5" aria-hidden />}
              title="No questions asked yet"
              description="Ask a question from the AI workspace. Retrieval is restricted to this matter and to documents your account may read."
            />
          ) : (
            threads.map((thread) => (
              <Link
                key={thread.id}
                href={`/ai?thread=${thread.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 hover:border-teal-500/40 hover:bg-canvas/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">{thread.title}</p>
                  <p className="mt-0.5 text-[11px] text-faint">
                    Updated {clock.formatRelative(thread.updatedAt)}
                  </p>
                </div>
                <span className="text-xs font-medium text-teal-600">Open</span>
              </Link>
            ))
          )}
          <LinkButton href={`/ai?matter=${matterId}`} size="sm">
            Ask this matter
          </LinkButton>
        </CardContent>
      </Card>

      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Approval queue</h2>
          <span className="text-[11px] text-faint">AI cannot write directly</span>
        </div>
        <AiProposalList
          proposals={proposals}
          currentUserId={currentUserId}
          canApprove={canApproveAi}
          returnTo={`/matters/${matterId}?tab=ai`}
        />
      </div>
    </div>
  );
}
