import { and, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { AI_DISCLAIMER, resolveAiConfiguration } from "@veyra/ai";
import type { VeyraDb } from "@veyra/database";
import {
  aiActionProposals,
  aiMessages,
  aiThreads,
  matters,
  tasks,
  users,
  type AiCitation,
  type AiProposedTask
} from "@veyra/database";
import { assertPermission, requireMatterAccess, visibleMatterCondition } from "./access";
import { requireAiThread, type AiThreadSummary } from "./ai-research";
import { recordAudit } from "./audit";
import { conflict, forbidden, notFound, validation } from "./errors";
import type { Actor, DbExecutor } from "./types";

const proposerUsers = alias(users, "ai_proposer");
const reviewerUsers = alias(users, "ai_reviewer");

export interface AiMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: AiCitation[];
  provider: string | null;
  model: string | null;
  createdAt: string;
}

export interface AiProposalView {
  id: string;
  matterId: string;
  matterNumber: string;
  matterTitle: string;
  threadId: string | null;
  messageId: string | null;
  actionType: "create_task";
  status: "pending" | "approved" | "rejected";
  payload: AiProposedTask;
  proposedBy: string | null;
  proposedByName: string | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface AiWorkspace {
  thread: AiThreadSummary;
  messages: AiMessageView[];
  proposals: AiProposalView[];
  configuration: {
    mode: "openai" | "local_extractive" | "disabled";
    model: string;
    disclaimer: string;
  };
}

export async function listAiThreads(
  db: DbExecutor,
  actor: Actor,
  options: { matterId?: string; limit?: number } = {}
): Promise<AiThreadSummary[]> {
  assertPermission(actor, "ai:use");
  if (options.matterId) {
    await requireMatterAccess(db, actor, options.matterId, "ai:use");
  }

  const conditions = [eq(aiThreads.organisationId, actor.organisationId), visibleMatterCondition(actor)];
  if (options.matterId) conditions.push(eq(aiThreads.matterId, options.matterId));

  const rows = await db
    .select({
      id: aiThreads.id,
      matterId: aiThreads.matterId,
      matterNumber: matters.matterNumber,
      matterTitle: matters.title,
      title: aiThreads.title,
      createdAt: aiThreads.createdAt,
      updatedAt: aiThreads.updatedAt
    })
    .from(aiThreads)
    .innerJoin(matters, eq(matters.id, aiThreads.matterId))
    .where(and(...conditions))
    .orderBy(desc(aiThreads.updatedAt))
    .limit(options.limit ?? 20);

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }));
}

function proposalView(row: {
  id: string;
  matterId: string;
  matterNumber: string;
  matterTitle: string;
  threadId: string | null;
  messageId: string | null;
  actionType: "create_task";
  status: "pending" | "approved" | "rejected";
  payload: AiProposedTask;
  proposedBy: string | null;
  proposedByName: string | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  createdAt: Date;
}): AiProposalView {
  return {
    ...row,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString()
  };
}

export async function getAiWorkspace(
  db: DbExecutor,
  actor: Actor,
  threadId: string
): Promise<AiWorkspace> {
  const thread = await requireAiThread(db, actor, threadId);
  const messages = await db
    .select({
      id: aiMessages.id,
      role: aiMessages.role,
      content: aiMessages.content,
      citations: aiMessages.citations,
      provider: aiMessages.provider,
      model: aiMessages.model,
      createdAt: aiMessages.createdAt
    })
    .from(aiMessages)
    .where(
      and(eq(aiMessages.threadId, thread.id), eq(aiMessages.organisationId, actor.organisationId))
    )
    .orderBy(aiMessages.createdAt);

  const proposalRows = await db
    .select({
      id: aiActionProposals.id,
      matterId: aiActionProposals.matterId,
      matterNumber: matters.matterNumber,
      matterTitle: matters.title,
      threadId: aiActionProposals.threadId,
      messageId: aiActionProposals.messageId,
      actionType: aiActionProposals.actionType,
      status: aiActionProposals.status,
      payload: aiActionProposals.payload,
      proposedBy: aiActionProposals.proposedBy,
      proposedByName: proposerUsers.name,
      reviewedBy: aiActionProposals.reviewedBy,
      reviewedByName: reviewerUsers.name,
      reviewedAt: aiActionProposals.reviewedAt,
      reviewNote: aiActionProposals.reviewNote,
      createdAt: aiActionProposals.createdAt
    })
    .from(aiActionProposals)
    .innerJoin(matters, eq(matters.id, aiActionProposals.matterId))
    .leftJoin(proposerUsers, eq(proposerUsers.id, aiActionProposals.proposedBy))
    .leftJoin(reviewerUsers, eq(reviewerUsers.id, aiActionProposals.reviewedBy))
    .where(
      and(
        eq(aiActionProposals.organisationId, actor.organisationId),
        eq(aiActionProposals.threadId, thread.id),
        visibleMatterCondition(actor)
      )
    )
    .orderBy(desc(aiActionProposals.createdAt));

  const configuration = resolveAiConfiguration();
  return {
    thread,
    messages: messages.map((message) => ({
      ...message,
      createdAt: message.createdAt.toISOString()
    })),
    proposals: proposalRows.map(proposalView),
    configuration: {
      mode: configuration.mode,
      model: configuration.model,
      disclaimer: AI_DISCLAIMER
    }
  };
}

export async function listPendingAiProposals(
  db: DbExecutor,
  actor: Actor,
  options: { matterId?: string; limit?: number } = {}
): Promise<AiProposalView[]> {
  assertPermission(actor, "ai:use");
  if (options.matterId) await requireMatterAccess(db, actor, options.matterId, "ai:use");

  const conditions = [
    eq(aiActionProposals.organisationId, actor.organisationId),
    eq(aiActionProposals.status, "pending"),
    visibleMatterCondition(actor)
  ];
  if (options.matterId) conditions.push(eq(aiActionProposals.matterId, options.matterId));

  const rows = await db
    .select({
      id: aiActionProposals.id,
      matterId: aiActionProposals.matterId,
      matterNumber: matters.matterNumber,
      matterTitle: matters.title,
      threadId: aiActionProposals.threadId,
      messageId: aiActionProposals.messageId,
      actionType: aiActionProposals.actionType,
      status: aiActionProposals.status,
      payload: aiActionProposals.payload,
      proposedBy: aiActionProposals.proposedBy,
      proposedByName: proposerUsers.name,
      reviewedBy: aiActionProposals.reviewedBy,
      reviewedByName: reviewerUsers.name,
      reviewedAt: aiActionProposals.reviewedAt,
      reviewNote: aiActionProposals.reviewNote,
      createdAt: aiActionProposals.createdAt
    })
    .from(aiActionProposals)
    .innerJoin(matters, eq(matters.id, aiActionProposals.matterId))
    .leftJoin(proposerUsers, eq(proposerUsers.id, aiActionProposals.proposedBy))
    .leftJoin(reviewerUsers, eq(reviewerUsers.id, aiActionProposals.reviewedBy))
    .where(and(...conditions))
    .orderBy(desc(aiActionProposals.createdAt))
    .limit(options.limit ?? 30);

  return rows.map(proposalView);
}

async function loadProposalForDecision(
  db: DbExecutor,
  actor: Actor,
  proposalId: string
): Promise<{
  id: string;
  matterId: string;
  status: "pending" | "approved" | "rejected";
  payload: AiProposedTask;
  proposedBy: string | null;
}> {
  assertPermission(actor, "ai:use");
  const rows = await db
    .select({
      id: aiActionProposals.id,
      matterId: aiActionProposals.matterId,
      status: aiActionProposals.status,
      payload: aiActionProposals.payload,
      proposedBy: aiActionProposals.proposedBy
    })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.id, proposalId),
        eq(aiActionProposals.organisationId, actor.organisationId)
      )
    )
    .limit(1);
  const proposal = rows[0];
  if (!proposal) throw notFound("AI proposal not found");
  await requireMatterAccess(db, actor, proposal.matterId, "ai:use");
  if (proposal.status !== "pending") throw conflict("This proposal has already been reviewed");
  return proposal;
}

export async function approveAiProposal(
  db: VeyraDb,
  actor: Actor,
  proposalId: string,
  note: string | null
): Promise<{ taskId: string }> {
  assertPermission(actor, "task:create");
  const proposal = await loadProposalForDecision(db, actor, proposalId);
  await requireMatterAccess(db, actor, proposal.matterId, "task:create");

  if (proposal.proposedBy === actor.userId) {
    throw forbidden("A different authorised person must approve an AI-proposed action");
  }
  if (proposal.payload.title.trim().length < 2) {
    throw validation("The proposal does not contain a valid task title");
  }

  return db.transaction(async (tx) => {
    const taskRows = await tx
      .insert(tasks)
      .values({
        organisationId: actor.organisationId,
        matterId: proposal.matterId,
        assigneeUserId: actor.userId,
        title: proposal.payload.title.slice(0, 240),
        description: proposal.payload.description.slice(0, 2000),
        priority: "medium",
        createdBy: actor.userId
      })
      .returning({ id: tasks.id });
    const task = taskRows[0];
    if (!task) throw new Error("Task insert returned no row");

    const updated = await tx
      .update(aiActionProposals)
      .set({
        status: "approved",
        reviewedBy: actor.userId,
        reviewedAt: new Date(),
        reviewNote: note,
        updatedAt: new Date()
      })
      .where(
        and(
          eq(aiActionProposals.id, proposalId),
          eq(aiActionProposals.organisationId, actor.organisationId),
          eq(aiActionProposals.status, "pending")
        )
      )
      .returning({ id: aiActionProposals.id });
    if (!updated[0]) throw conflict("This proposal has already been reviewed");

    await recordAudit(tx, actor, {
      action: "task.created",
      entityType: "task",
      entityId: task.id,
      matterId: proposal.matterId,
      metadata: { title: proposal.payload.title, source: "ai_approved_proposal" }
    });
    await recordAudit(tx, actor, {
      action: "ai.proposal_approved",
      entityType: "ai_proposal",
      entityId: proposalId,
      matterId: proposal.matterId,
      metadata: { taskId: task.id, reviewNote: note }
    });

    return { taskId: task.id };
  });
}

export async function rejectAiProposal(
  db: VeyraDb,
  actor: Actor,
  proposalId: string,
  note: string | null
): Promise<void> {
  const proposal = await loadProposalForDecision(db, actor, proposalId);
  await requireMatterAccess(db, actor, proposal.matterId, "ai:use");

  await db.transaction(async (tx) => {
    const updated = await tx
      .update(aiActionProposals)
      .set({
        status: "rejected",
        reviewedBy: actor.userId,
        reviewedAt: new Date(),
        reviewNote: note,
        updatedAt: new Date()
      })
      .where(
        and(
          eq(aiActionProposals.id, proposalId),
          eq(aiActionProposals.organisationId, actor.organisationId),
          eq(aiActionProposals.status, "pending")
        )
      )
      .returning({ id: aiActionProposals.id });
    if (!updated[0]) throw conflict("This proposal has already been reviewed");

    await recordAudit(tx, actor, {
      action: "ai.proposal_rejected",
      entityType: "ai_proposal",
      entityId: proposalId,
      matterId: proposal.matterId,
      metadata: { reviewNote: note }
    });
  });
}

/** Summaries used by the AI landing page. */
export async function getAiOverview(
  db: DbExecutor,
  actor: Actor
): Promise<{
  threads: AiThreadSummary[];
  proposals: AiProposalView[];
  configuration: ReturnType<typeof resolveAiConfiguration>;
}> {
  assertPermission(actor, "ai:use");
  return {
    threads: await listAiThreads(db, actor, { limit: 20 }),
    proposals: await listPendingAiProposals(db, actor, { limit: 20 }),
    configuration: resolveAiConfiguration()
  };
}

export const AI_APPROVAL_POLICY = {
  allowSelfApproval: false,
  allowedActionTypes: ["create_task"] as const,
  disclaimer: AI_DISCLAIMER
};

export { forbidden };
