import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import {
  AiPolicyError,
  assertAiExecutionAllowed,
  createAiProvider,
  resolveAiConfiguration,
  type AiGenerationInput,
  type AiSource
} from "@veyra/ai";
import { checkRateLimit } from "@veyra/auth";
import type { VeyraDb } from "@veyra/database";
import {
  aiActionProposals,
  aiMessages,
  aiThreads,
  documentChunks,
  documents,
  documentVersions,
  matters,
  type AiCitation
} from "@veyra/database";
import { assertPermission, requireMatterAccess, visibleMatterCondition } from "./access";
import { recordAudit } from "./audit";
import { notFound, rateLimited, validation } from "./errors";
import type { Actor, DbExecutor } from "./types";

export interface AiThreadSummary {
  id: string;
  matterId: string;
  matterNumber: string;
  matterTitle: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AskMatterQuestionResult {
  threadId: string;
  messageId: string;
  proposalId: string | null;
}

export async function requireAiThread(
  db: DbExecutor,
  actor: Actor,
  threadId: string
): Promise<AiThreadSummary> {
  assertPermission(actor, "ai:use");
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
    .where(and(eq(aiThreads.id, threadId), eq(aiThreads.organisationId, actor.organisationId)))
    .limit(1);

  const thread = rows[0];
  if (!thread) throw notFound("AI thread not found");
  await requireMatterAccess(db, actor, thread.matterId, "ai:use");
  return {
    ...thread,
    createdAt: thread.createdAt.toISOString(),
    updatedAt: thread.updatedAt.toISOString()
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function termsFor(question: string): string[] {
  const stop = new Set([
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "from",
    "what",
    "when",
    "where",
    "which",
    "how",
    "are",
    "was",
    "were",
    "has",
    "have",
    "does",
    "did",
    "about",
    "into",
    "please",
    "could",
    "would",
    "should"
  ]);
  return [
    ...new Set(
      question
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((term) => term.length >= 3 && !stop.has(term))
    )
  ].slice(0, 8);
}

async function retrieveSources(
  db: DbExecutor,
  actor: Actor,
  matterId: string,
  question: string
): Promise<AiSource[]> {
  const terms = termsFor(question);
  const searchConditions: SQL[] = terms.flatMap((term) => {
    const match = `%${escapeLike(term)}%`;
    const clause = or(ilike(documentChunks.content, match), ilike(documents.title, match));
    return clause ? [clause] : [];
  });

  const conditions = [
    eq(documentChunks.organisationId, actor.organisationId),
    eq(documentChunks.matterId, matterId),
    eq(documents.status, "active"),
    eq(documentVersions.scanStatus, "clean"),
    visibleMatterCondition(actor),
    ...(searchConditions.length > 0 ? [or(...searchConditions) as SQL] : [])
  ];

  const rows = await db
    .select({
      documentId: documents.id,
      documentTitle: documents.title,
      versionNumber: documentVersions.versionNumber,
      ordinal: documentChunks.ordinal,
      content: documentChunks.content
    })
    .from(documentChunks)
    .innerJoin(documents, eq(documents.id, documentChunks.documentId))
    .innerJoin(documentVersions, eq(documentVersions.id, documentChunks.versionId))
    .innerJoin(matters, eq(matters.id, documentChunks.matterId))
    .where(and(...conditions))
    .orderBy(desc(documentChunks.createdAt))
    .limit(80);

  const scored = rows
    .map((row) => {
      const lower = row.content.toLowerCase();
      const title = row.documentTitle.toLowerCase();
      const score = terms.reduce(
        (sum, term) => sum + (lower.includes(term) ? 1 : 0) + (title.includes(term) ? 1 : 0),
        0
      );
      return { ...row, score };
    })
    .sort((a, b) => b.score - a.score);

  const selected = (scored.some((row) => row.score > 0)
    ? scored.filter((row) => row.score > 0)
    : scored
  ).slice(0, 6);

  return selected.map((row, index) => ({
    id: `D${index + 1}`,
    documentId: row.documentId,
    documentTitle: row.documentTitle,
    versionNumber: row.versionNumber,
    ordinal: row.ordinal,
    content: row.content
  }));
}

/** Accepts only citation ids that point at the exact sources supplied to the provider. */
export function resolveResearchCitations(
  sources: readonly AiSource[],
  citationIds: readonly string[]
): AiCitation[] {
  const citationMap = new Map(sources.map((source) => [source.id, source]));
  return citationIds.map((id) => {
    const source = citationMap.get(id);
    if (!source) throw validation("The AI answer contained an unknown citation and was withheld");
    return {
      id: source.id,
      documentId: source.documentId,
      documentTitle: source.documentTitle,
      versionNumber: source.versionNumber,
      ordinal: source.ordinal
    };
  });
}

async function recordResearchAudit(
  tx: DbExecutor,
  actor: Actor,
  input: {
    threadId: string;
    matterId: string;
    provider: string;
    model: string;
    status: string;
    sourceCount: number;
    citationCount: number;
    proposalId: string | null;
  }
): Promise<void> {
  await recordAudit(tx, actor, {
    action: "ai.question_answered",
    entityType: "ai_thread",
    entityId: input.threadId,
    matterId: input.matterId,
    metadata: {
      provider: input.provider,
      model: input.model,
      status: input.status,
      sourceCount: input.sourceCount,
      citationCount: input.citationCount,
      proposalCreated: input.proposalId !== null
    }
  });
}

export async function askMatterQuestion(
  db: VeyraDb,
  actor: Actor,
  input: { matterId: string; threadId?: string | undefined; question: string }
): Promise<AskMatterQuestionResult> {
  assertPermission(actor, "ai:use");
  const matter = await requireMatterAccess(db, actor, input.matterId, "ai:use");
  const matterId = matter.id;

  const configuration = resolveAiConfiguration();
  assertAiExecutionAllowed(
    {
      userId: actor.userId,
      organisationId: actor.organisationId,
      permissions: actor.permissions,
      matterAccess: matter,
      purpose: "matter document research"
    },
    configuration
  );

  const limit = checkRateLimit(`ai:${actor.userId}`, { limit: 20, windowMs: 60 * 60 * 1000 });
  if (!limit.allowed) throw rateLimited("AI requests are limited to 20 per hour. Try again later.");

  let threadId: string;
  if (input.threadId) {
    const thread = await requireAiThread(db, actor, input.threadId);
    if (thread.matterId !== matterId) throw notFound("AI thread not found");
    threadId = thread.id;
  } else {
    const inserted = await db
      .insert(aiThreads)
      .values({
        organisationId: actor.organisationId,
        matterId,
        title: input.question.replace(/\s+/g, " ").slice(0, 120),
        createdBy: actor.userId
      })
      .returning({ id: aiThreads.id });
    const created = inserted[0];
    if (!created) throw new Error("AI thread insert returned no row");
    threadId = created.id;
  }

  await db.insert(aiMessages).values({
    organisationId: actor.organisationId,
    threadId,
    role: "user",
    content: input.question
  });

  const sources = await retrieveSources(db, actor, matterId, input.question);
  const provider = createAiProvider(configuration);
  if (!provider) throw validation("AI is not configured");

  let generated;
  try {
    const generationInput: AiGenerationInput = {
      question: input.question,
      sources,
      capability: "document_qa"
    };
    generated = await provider.generate(generationInput);
  } catch (error) {
    if (error instanceof AiPolicyError) throw validation(error.message);
    console.error("[veyra] AI provider failure", error);
    throw validation("The AI request could not be completed or verified. No answer was saved.");
  }

  const citations = resolveResearchCitations(sources, generated.citationIds);

  return db.transaction(async (tx) => {
    const messageRows = await tx
      .insert(aiMessages)
      .values({
        organisationId: actor.organisationId,
        threadId,
        role: "assistant",
        content: generated.answer,
        citations,
        provider: provider.name,
        model: provider.model
      })
      .returning({ id: aiMessages.id });
    const messageId = messageRows[0]?.id;
    if (!messageId) throw new Error("AI message insert returned no row");

    let proposalId: string | null = null;
    if (generated.suggestedTask) {
      const proposalRows = await tx
        .insert(aiActionProposals)
        .values({
          organisationId: actor.organisationId,
          matterId,
          threadId,
          messageId,
          actionType: "create_task",
          payload: generated.suggestedTask,
          proposedBy: actor.userId
        })
        .returning({ id: aiActionProposals.id });
      proposalId = proposalRows[0]?.id ?? null;
    }

    await tx
      .update(aiThreads)
      .set({ updatedAt: new Date() })
      .where(and(eq(aiThreads.id, threadId), eq(aiThreads.organisationId, actor.organisationId)));

    await recordResearchAudit(tx, actor, {
      threadId,
      matterId,
      provider: provider.name,
      model: provider.model,
      status: generated.status,
      sourceCount: sources.length,
      citationCount: citations.length,
      proposalId
    });

    return { threadId, messageId, proposalId };
  });
}
