import type { Permission } from "@veyra/contracts";
import {
  getMatterAccessManagement,
  getMatterCalendar,
  getMatterWorkspace,
  listAiThreads,
  listMatterDocuments,
  listMembers,
  listPendingAiProposals,
  type Actor,
  type AiProposalView,
  type AiThreadSummary,
  type CalendarData,
  type DbExecutor,
  type DocumentSummary,
  type MatterAccessManagement,
  type MatterWorkspace
} from "@veyra/core";

export const MATTER_TAB_KEYS = [
  "overview",
  "parties",
  "tasks",
  "documents",
  "calendar",
  "activity",
  "billing",
  "ai"
] as const;

export type MatterTabKey = (typeof MATTER_TAB_KEYS)[number];

export interface MatterTab {
  key: MatterTabKey;
  label: string;
}

export interface MatterWorkspaceAccess {
  canViewTasks: boolean;
  canCreateTasks: boolean;
  canViewDocuments: boolean;
  canUploadDocuments: boolean;
  canManageDocuments: boolean;
  canViewCalendar: boolean;
  canCreateCalendar: boolean;
  canUpdateCalendar: boolean;
  canUseAi: boolean;
  canApproveAi: boolean;
  canReadFinancials: boolean;
}

export interface MatterChapterData {
  documents: DocumentSummary[];
  calendar: CalendarData | null;
  aiThreads: AiThreadSummary[];
  aiProposals: AiProposalView[];
  eligibleMembers: { userId: string; name: string }[];
  accessManagement: MatterAccessManagement | null;
}

export interface MatterWorkspacePage {
  workspace: MatterWorkspace;
  access: MatterWorkspaceAccess;
  tabs: MatterTab[];
  tab: MatterTabKey;
  chapter: MatterChapterData;
}

export function matterWorkspaceAccess(actor: Actor): MatterWorkspaceAccess {
  const can = (permission: Permission) => actor.permissions.includes(permission);
  return {
    canViewTasks: can("task:read"),
    canCreateTasks: can("task:create"),
    canViewDocuments: can("document:read"),
    canUploadDocuments: can("document:upload"),
    canManageDocuments: can("document:manage"),
    canViewCalendar: can("calendar:read"),
    canCreateCalendar: can("calendar:create"),
    canUpdateCalendar: can("calendar:update"),
    canUseAi: can("ai:use"),
    canApproveAi: can("task:create"),
    canReadFinancials: can("matter:read_financials")
  };
}

export function matterTabs(workspace: MatterWorkspace, access: MatterWorkspaceAccess): MatterTab[] {
  return [
    { key: "overview", label: "Overview" },
    { key: "parties", label: `Parties (${workspace.parties.length})` },
    ...(access.canViewTasks
      ? [{ key: "tasks" as const, label: `Tasks (${workspace.tasks.length})` }]
      : []),
    ...(access.canViewDocuments ? [{ key: "documents" as const, label: "Documents" }] : []),
    ...(access.canViewCalendar ? [{ key: "calendar" as const, label: "Calendar" }] : []),
    { key: "activity", label: "Activity" },
    ...(access.canReadFinancials ? [{ key: "billing" as const, label: "Billing" }] : []),
    ...(access.canUseAi ? [{ key: "ai" as const, label: "AI assistant" }] : [])
  ];
}

/** Requests for a hidden or unknown tab fall back to Overview. */
export function resolveMatterTab(
  requested: string | undefined,
  tabs: readonly MatterTab[]
): MatterTabKey {
  const match = tabs.find((entry) => entry.key === requested);
  return match ? match.key : "overview";
}

export async function loadMatterWorkspacePage(
  db: DbExecutor,
  actor: Actor,
  matterId: string,
  requestedTab?: string
): Promise<MatterWorkspacePage> {
  const workspace = await getMatterWorkspace(db, actor, matterId);
  const access = matterWorkspaceAccess(actor);
  const tabs = matterTabs(workspace, access);
  const tab = resolveMatterTab(requestedTab, tabs);
  const chapter: MatterChapterData = {
    documents: [],
    calendar: null,
    aiThreads: [],
    aiProposals: [],
    eligibleMembers: [],
    accessManagement: null
  };

  // resolveMatterTab only returns a tab from `tabs`, so the active tab is permitted.
  if (tab === "documents") {
    chapter.documents = await listMatterDocuments(db, actor, workspace.matter.id);
  } else if (tab === "calendar") {
    chapter.calendar = await getMatterCalendar(db, actor, workspace.matter.id);
  } else if (tab === "ai") {
    [chapter.aiThreads, chapter.aiProposals] = await Promise.all([
      listAiThreads(db, actor, { matterId: workspace.matter.id, limit: 10 }),
      listPendingAiProposals(db, actor, { matterId: workspace.matter.id, limit: 10 })
    ]);
  } else if (tab === "overview" && workspace.permissions.canManageAccess) {
    chapter.accessManagement = await getMatterAccessManagement(db, actor, workspace.matter.id);
  }

  const needsMemberPicker =
    (tab === "tasks" && access.canCreateTasks) ||
    (tab === "calendar" && access.canCreateCalendar);
  if (needsMemberPicker && actor.permissions.includes("user:read")) {
    const members = await listMembers(db, actor);
    chapter.eligibleMembers = members
      .filter((member) => member.status === "active")
      .map((member) => ({ userId: member.userId, name: member.name }));
  }

  return { workspace, access, tabs, tab, chapter };
}
