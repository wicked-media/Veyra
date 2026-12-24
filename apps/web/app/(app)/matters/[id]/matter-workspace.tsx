import { PRACTICE_AREA_LABELS } from "@veyra/contracts";
import { Badge, PageHeader } from "@veyra/ui";
import type { MatterWorkspacePage } from "@/lib/matter-workspace";
import { getFirmClock } from "@/lib/firm-clock";
import { LinkButton } from "@/components/link-button";
import { MatterStatusBadge } from "@/components/status-badge";
import { MatterTabs } from "@/components/matter-tabs";
import { OverviewChapter } from "./chapters/overview-chapter";
import { PartiesChapter } from "./chapters/parties-chapter";
import { TasksChapter } from "./chapters/tasks-chapter";
import { DocumentsChapter } from "./chapters/documents-chapter";
import { CalendarChapter } from "./chapters/calendar-chapter";
import { ActivityChapter } from "./chapters/activity-chapter";
import { BillingChapter } from "./chapters/billing-chapter";
import { AiChapter } from "./chapters/ai-chapter";

export async function MatterWorkspaceView({
  state,
  currentUserId,
  error
}: {
  state: MatterWorkspacePage;
  currentUserId: string;
  error?: string | undefined;
}) {
  const clock = await getFirmClock();
  const { workspace, access, tabs, tab, chapter } = state;
  const { matter, client, responsible } = workspace;

  return (
    <div className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}

      <PageHeader
        eyebrow={`${matter.matterNumber} · ${PRACTICE_AREA_LABELS[matter.practiceArea]}${matter.matterType ? ` · ${matter.matterType}` : ""}`}
        title={matter.title}
        description={`Client: ${client.displayName} · Responsible: ${responsible.name}`}
        actions={
          <>
            {matter.restricted ? (
              <Badge tone="amber" dot>
                Restricted matter
              </Badge>
            ) : null}
            <MatterStatusBadge status={matter.status} />
            <LinkButton href="/matters" size="sm">
              Back to matters
            </LinkButton>
          </>
        }
      />

      <MatterTabs matterId={matter.id} tabs={tabs} activeTab={tab} />

      {tab === "overview" ? (
        <OverviewChapter
          workspace={workspace}
          clock={clock}
          currentUserId={currentUserId}
          accessManagement={chapter.accessManagement}
        />
      ) : null}

      {tab === "parties" ? <PartiesChapter parties={workspace.parties} /> : null}

      {tab === "tasks" ? (
        <TasksChapter
          matterId={matter.id}
          tasks={workspace.tasks}
          canCreateTasks={access.canCreateTasks}
          eligibleMembers={chapter.eligibleMembers}
          clock={clock}
        />
      ) : null}

      {tab === "documents" ? (
        <DocumentsChapter
          matterId={matter.id}
          documents={chapter.documents}
          canManageDocuments={access.canManageDocuments}
          canUploadDocuments={access.canUploadDocuments}
        />
      ) : null}

      {tab === "calendar" && chapter.calendar ? (
        <CalendarChapter
          matterId={matter.id}
          calendar={chapter.calendar}
          eligibleMembers={chapter.eligibleMembers}
          canCreateCalendar={access.canCreateCalendar}
          canUpdateCalendar={access.canUpdateCalendar}
        />
      ) : null}

      {tab === "activity" ? <ActivityChapter activity={workspace.activity} clock={clock} /> : null}

      {tab === "billing" ? <BillingChapter /> : null}

      {tab === "ai" ? (
        <AiChapter
          matterId={matter.id}
          threads={chapter.aiThreads}
          proposals={chapter.aiProposals}
          canApproveAi={access.canApproveAi}
          currentUserId={currentUserId}
          clock={clock}
        />
      ) : null}
    </div>
  );
}
