import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import type {
  MatterRole,
  MatterStatus,
  MatterSummary,
  PracticeArea
} from "@veyra/contracts";
import type { VeyraDb } from "@veyra/database";
import {
  clients,
  matterMembers,
  matterSequences,
  matters,
  matterParties,
  matterWalls,
  organisations,
  users
} from "@veyra/database";
import {
  assertPermission,
  requireActiveMember,
  requireMatterAccess,
  visibleMatterCondition
} from "./access";
import { recordAudit } from "./audit";
import { conflict, notFound, validation } from "./errors";
import { yearInTimeZone } from "./time";
import type { Actor, DbExecutor } from "./types";

export interface MatterListFilters {
  q?: string;
  status?: MatterStatus | "all";
  practiceArea?: PracticeArea;
  clientId?: string;
  limit?: number;
}

export interface MatterParty {
  id: string;
  name: string;
  role: string;
  organisation: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
}

export interface CreateMatterResult {
  id: string;
  matterNumber: string;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function listMatters(
  db: DbExecutor,
  actor: Actor,
  filters: MatterListFilters = {}
): Promise<MatterSummary[]> {
  assertPermission(actor, "matter:read");

  const conditions = [visibleMatterCondition(actor)];

  if (filters.status && filters.status !== "all") {
    conditions.push(eq(matters.status, filters.status));
  }
  if (filters.practiceArea) {
    conditions.push(eq(matters.practiceArea, filters.practiceArea));
  }
  if (filters.clientId) {
    conditions.push(eq(matters.clientId, filters.clientId));
  }
  if (filters.q) {
    const term = `%${escapeLike(filters.q)}%`;
    const search = or(
      ilike(matters.title, term),
      ilike(matters.matterNumber, term),
      ilike(clients.displayName, term)
    );
    if (search) conditions.push(search);
  }

  const rows = await db
    .select({
      id: matters.id,
      matterNumber: matters.matterNumber,
      title: matters.title,
      status: matters.status,
      practiceArea: matters.practiceArea,
      clientId: matters.clientId,
      clientName: clients.displayName,
      responsibleName: users.name,
      restricted: matters.restricted,
      openedAt: matters.openedAt,
      updatedAt: matters.updatedAt
    })
    .from(matters)
    .innerJoin(clients, eq(clients.id, matters.clientId))
    .innerJoin(users, eq(users.id, matters.responsibleUserId))
    .where(and(...conditions))
    .orderBy(desc(matters.updatedAt))
    .limit(filters.limit ?? 50);

  return rows.map((row) => ({
    ...row,
    status: row.status,
    practiceArea: row.practiceArea,
    openedAt: row.openedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }));
}

export async function createMatter(
  db: VeyraDb,
  actor: Actor,
  input: {
    clientId: string;
    title: string;
    description: string | null;
    practiceArea: PracticeArea;
    matterType: string | null;
    stage: string | null;
    responsibleUserId: string;
    restricted: boolean;
  }
): Promise<CreateMatterResult> {
  assertPermission(actor, "matter:create");

  const clientRows = await db
    .select({ id: clients.id })
    .from(clients)
    .where(and(eq(clients.id, input.clientId), eq(clients.organisationId, actor.organisationId)))
    .limit(1);
  if (!clientRows[0]) throw notFound("Client not found");

  await requireActiveMember(db, actor.organisationId, input.responsibleUserId);

  const organisationRows = await db
    .select({
      timezone: organisations.timezone,
      matterNumberPrefix: organisations.matterNumberPrefix
    })
    .from(organisations)
    .where(eq(organisations.id, actor.organisationId))
    .limit(1);
  const organisation = organisationRows[0];
  if (!organisation) throw notFound("Firm not found");

  const year = yearInTimeZone(new Date(), organisation.timezone);

  return db.transaction(async (tx) => {
    const sequenceRows = await tx
      .insert(matterSequences)
      .values({ organisationId: actor.organisationId, year, lastValue: 1 })
      .onConflictDoUpdate({
        target: [matterSequences.organisationId, matterSequences.year],
        set: { lastValue: sql`${matterSequences.lastValue} + 1`, updatedAt: new Date() }
      })
      .returning({ lastValue: matterSequences.lastValue });

    const sequence = sequenceRows[0];
    if (!sequence) throw conflict("Could not allocate a matter number");

    const matterNumber = `${organisation.matterNumberPrefix}-${year}-${String(sequence.lastValue).padStart(4, "0")}`;

    const inserted = await tx
      .insert(matters)
      .values({
        organisationId: actor.organisationId,
        clientId: input.clientId,
        matterNumber,
        title: input.title,
        description: input.description,
        practiceArea: input.practiceArea,
        matterType: input.matterType,
        stage: input.stage,
        responsibleUserId: input.responsibleUserId,
        restricted: input.restricted,
        createdBy: actor.userId
      })
      .returning({ id: matters.id, matterNumber: matters.matterNumber });

    const matter = inserted[0];
    if (!matter) throw conflict("Could not open the matter");

    await tx.insert(matterMembers).values({
      organisationId: actor.organisationId,
      matterId: matter.id,
      userId: input.responsibleUserId,
      role: "lead"
    });

    if (input.responsibleUserId !== actor.userId) {
      await tx.insert(matterMembers).values({
        organisationId: actor.organisationId,
        matterId: matter.id,
        userId: actor.userId,
        role: "member"
      });
    }

    await recordAudit(tx, actor, {
      action: "matter.created",
      entityType: "matter",
      entityId: matter.id,
      matterId: matter.id,
      metadata: {
        matterNumber: matter.matterNumber,
        title: input.title,
        practiceArea: input.practiceArea,
        restricted: input.restricted
      }
    });

    return { id: matter.id, matterNumber: matter.matterNumber };
  });
}

export interface UpdateMatterInput {
  title?: string | undefined;
  description?: string | null | undefined;
  stage?: string | null | undefined;
  status?: MatterStatus | undefined;
  restricted?: boolean | undefined;
  responsibleUserId?: string | undefined;
}

export async function updateMatter(
  db: VeyraDb,
  actor: Actor,
  matterId: string,
  patch: UpdateMatterInput
): Promise<void> {
  const existing = await requireMatterAccess(db, actor, matterId, "matter:update");

  if (patch.restricted !== undefined && patch.restricted !== existing.restricted) {
    assertPermission(actor, "matter:manage_access");
  }

  if (patch.responsibleUserId && patch.responsibleUserId !== existing.responsibleUserId) {
    assertPermission(actor, "matter:manage_access");
    await requireActiveMember(db, actor.organisationId, patch.responsibleUserId);
  }

  if (patch.status && patch.status !== existing.status) {
    const wasClosed = existing.status === "closed" || existing.status === "archived";
    const willClose = patch.status === "closed" || patch.status === "archived";
    if (!wasClosed && willClose) assertPermission(actor, "matter:close");
    if (wasClosed && !willClose) assertPermission(actor, "matter:reopen");
  }

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.description !== undefined) update.description = patch.description;
  if (patch.stage !== undefined) update.stage = patch.stage;
  if (patch.restricted !== undefined) update.restricted = patch.restricted;
  if (patch.responsibleUserId !== undefined) update.responsibleUserId = patch.responsibleUserId;
  if (patch.status !== undefined) {
    update.status = patch.status;
    update.closedAt =
      patch.status === "closed" || patch.status === "archived" ? new Date() : null;
  }

  const changedFields = Object.keys(patch).filter((key) => patch[key as keyof UpdateMatterInput] !== undefined);

  await db.transaction(async (tx) => {
    await tx
      .update(matters)
      .set(update)
      .where(and(eq(matters.id, matterId), eq(matters.organisationId, actor.organisationId)));

    if (patch.responsibleUserId && patch.responsibleUserId !== existing.responsibleUserId) {
      await tx
        .insert(matterMembers)
        .values({
          organisationId: actor.organisationId,
          matterId,
          userId: patch.responsibleUserId,
          role: "lead"
        })
        .onConflictDoUpdate({
          target: [matterMembers.matterId, matterMembers.userId],
          set: { role: "lead", updatedAt: new Date() }
        });
    }

    await recordAudit(tx, actor, {
      action: patch.status && patch.status !== existing.status ? "matter.status_changed" : "matter.updated",
      entityType: "matter",
      entityId: matterId,
      matterId,
      metadata: {
        fields: changedFields,
        ...(patch.status ? { fromStatus: existing.status, toStatus: patch.status } : {})
      }
    });
  });
}

export async function addMatterMember(
  db: VeyraDb,
  actor: Actor,
  matterId: string,
  input: { userId: string; role: MatterRole }
): Promise<void> {
  await requireMatterAccess(db, actor, matterId, "matter:manage_access");
  const target = await requireActiveMember(db, actor.organisationId, input.userId);

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(matterMembers)
      .values({
        organisationId: actor.organisationId,
        matterId,
        userId: target.userId,
        role: input.role
      })
      .onConflictDoNothing({ target: [matterMembers.matterId, matterMembers.userId] })
      .returning({ id: matterMembers.id });
    if (!inserted[0]) throw conflict("That person is already on the matter team");

    await recordAudit(tx, actor, {
      action: "matter.member_added",
      entityType: "matter",
      entityId: matterId,
      matterId,
      metadata: { userId: target.userId, name: target.name, role: input.role }
    });
  });
}

export async function removeMatterMember(
  db: VeyraDb,
  actor: Actor,
  matterId: string,
  userId: string
): Promise<void> {
  const matter = await requireMatterAccess(db, actor, matterId, "matter:manage_access");

  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: matterMembers.id, role: matterMembers.role, name: users.name })
      .from(matterMembers)
      .innerJoin(users, eq(users.id, matterMembers.userId))
      .where(
        and(
          eq(matterMembers.matterId, matterId),
          eq(matterMembers.organisationId, actor.organisationId),
          eq(matterMembers.userId, userId)
        )
      )
      .limit(1);
    const target = rows[0];
    if (!target) throw notFound("Team member not found");
    if (userId === matter.responsibleUserId) {
      throw conflict("Reassign the responsible practitioner before removing them from the team");
    }
    if (userId === actor.userId) {
      throw conflict("You cannot remove yourself from the matter team");
    }

    const deleted = await tx
      .delete(matterMembers)
      .where(
        and(
          eq(matterMembers.id, target.id),
          eq(matterMembers.organisationId, actor.organisationId)
        )
      )
      .returning({ id: matterMembers.id });
    if (!deleted[0]) throw notFound("Team member not found");

    await recordAudit(tx, actor, {
      action: "matter.member_removed",
      entityType: "matter",
      entityId: matterId,
      matterId,
      metadata: { userId, name: target.name, role: target.role }
    });
  });
}

export async function applyMatterWall(
  db: VeyraDb,
  actor: Actor,
  matterId: string,
  input: { userId: string; reason: string }
): Promise<void> {
  await requireMatterAccess(db, actor, matterId, "matter:manage_access");
  const reason = input.reason.trim();
  if (!reason) throw validation("Enter a reason for the ethical wall");
  if (reason.length > 500) throw validation("Keep the reason under 500 characters");
  if (input.userId === actor.userId) {
    throw conflict("You cannot apply an ethical wall to yourself");
  }
  const target = await requireActiveMember(db, actor.organisationId, input.userId);

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(matterWalls)
      .values({
        organisationId: actor.organisationId,
        matterId,
        userId: target.userId,
        reason,
        createdBy: actor.userId
      })
      .onConflictDoNothing({ target: [matterWalls.matterId, matterWalls.userId] })
      .returning({ id: matterWalls.id });
    const wall = inserted[0];
    if (!wall) throw conflict("That person already has an ethical wall on this matter");

    await recordAudit(tx, actor, {
      action: "matter.wall_applied",
      entityType: "matter",
      entityId: matterId,
      matterId,
      metadata: { wallId: wall.id, userId: target.userId, name: target.name, reason }
    });
  });
}

export async function removeMatterWall(
  db: VeyraDb,
  actor: Actor,
  matterId: string,
  wallId: string
): Promise<void> {
  await requireMatterAccess(db, actor, matterId, "matter:manage_access");

  await db.transaction(async (tx) => {
    const rows = await tx
      .select({
        id: matterWalls.id,
        userId: matterWalls.userId,
        reason: matterWalls.reason,
        name: users.name
      })
      .from(matterWalls)
      .innerJoin(users, eq(users.id, matterWalls.userId))
      .where(
        and(
          eq(matterWalls.id, wallId),
          eq(matterWalls.matterId, matterId),
          eq(matterWalls.organisationId, actor.organisationId)
        )
      )
      .limit(1);
    const wall = rows[0];
    if (!wall) throw notFound("Ethical wall not found");

    const deleted = await tx
      .delete(matterWalls)
      .where(
        and(
          eq(matterWalls.id, wall.id),
          eq(matterWalls.matterId, matterId),
          eq(matterWalls.organisationId, actor.organisationId)
        )
      )
      .returning({ id: matterWalls.id });
    if (!deleted[0]) throw notFound("Ethical wall not found");

    await recordAudit(tx, actor, {
      action: "matter.wall_removed",
      entityType: "matter",
      entityId: matterId,
      matterId,
      metadata: { wallId: wall.id, userId: wall.userId, name: wall.name, reason: wall.reason }
    });
  });
}

/** Loads a matter's parties without exposing a matter the actor cannot see. */
export async function listMatterParties(
  db: DbExecutor,
  actor: Actor,
  matterId: string
): Promise<MatterParty[]> {
  await requireMatterAccess(db, actor, matterId, "matter:read");
  return db
    .select({
      id: matterParties.id,
      name: matterParties.name,
      role: matterParties.role,
      organisation: matterParties.organisation,
      email: matterParties.email,
      phone: matterParties.phone,
      notes: matterParties.notes
    })
    .from(matterParties)
    .where(eq(matterParties.matterId, matterId))
    .orderBy(asc(matterParties.createdAt));
}
