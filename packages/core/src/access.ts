import { and, eq, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { MatterStatus, Permission, PracticeArea } from "@veyra/contracts";
import { memberships, matters, matterMembers, matterWalls, users } from "@veyra/database";
import { hasPermission } from "@veyra/auth";
import { forbidden, notFound } from "./errors";
import type { Actor, DbExecutor } from "./types";

interface MatterVisibilityColumns {
  id: SQLWrapper;
  organisationId: SQLWrapper;
  restricted: SQLWrapper;
}

/**
 * The one matter-visibility rule: tenant scope, ethical walls (deny always
 * wins), and restricted-matter team membership.
 */
function matterVisibilityRules(actor: Actor, matter: MatterVisibilityColumns): SQL {
  return sql`(
    ${matter.organisationId} = ${actor.organisationId}
    and not exists (
      select 1 from ${matterWalls} mw
      where mw.matter_id = ${matter.id} and mw.user_id = ${actor.userId}
    )
    and (
      ${matter.restricted} = false
      or exists (
        select 1 from ${matterMembers} mm
        where mm.matter_id = ${matter.id} and mm.user_id = ${actor.userId}
      )
    )
  )`;
}

/**
 * Visibility for a query that reads `matters` directly. The rule runs on the
 * row already in scope, so straight matter lists avoid a correlated subquery.
 *
 * Callers must separately check the org-level permission for the operation.
 */
export function visibleMatterCondition(actor: Actor): SQL {
  return matterVisibilityRules(actor, {
    id: matters.id,
    organisationId: matters.organisationId,
    restricted: matters.restricted
  });
}

/**
 * Visibility for a matter-derived table (tasks, calendar events, deadlines).
 * `matterId` is that table's matter id column; the same shared rule is applied
 * through one subquery so derived tables cannot drift.
 */
export function visibleMatterIdCondition(actor: Actor, matterId: SQLWrapper): SQL {
  return sql`exists (
    select 1 from ${matters} visible_matter
    where visible_matter.id = ${matterId}
      and ${matterVisibilityRules(actor, {
        id: sql`visible_matter.id`,
        organisationId: sql`visible_matter.organisation_id`,
        restricted: sql`visible_matter.restricted`
      })}
  )`;
}

export function assertPermission(actor: Actor, permission: Permission): void {
  if (!hasPermission(actor.role, permission)) {
    throw forbidden();
  }
}

export interface MatterAccessRow {
  id: string;
  organisationId: string;
  clientId: string;
  matterNumber: string;
  title: string;
  description: string | null;
  practiceArea: PracticeArea;
  matterType: string | null;
  status: MatterStatus;
  stage: string | null;
  responsibleUserId: string;
  restricted: boolean;
  openedAt: Date;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
}

/**
 * Resolves a matter the actor is allowed to see, or throws NOT_FOUND.
 * Denied restricted/walled matters deliberately return 404 so their existence
 * is not disclosed.
 */
export async function requireMatterAccess(
  db: DbExecutor,
  actor: Actor,
  matterId: string,
  permission: Permission = "matter:read"
): Promise<MatterAccessRow> {
  assertPermission(actor, permission);

  const rows = await db
    .select({
      id: matters.id,
      organisationId: matters.organisationId,
      clientId: matters.clientId,
      matterNumber: matters.matterNumber,
      title: matters.title,
      description: matters.description,
      practiceArea: matters.practiceArea,
      matterType: matters.matterType,
      status: matters.status,
      stage: matters.stage,
      responsibleUserId: matters.responsibleUserId,
      restricted: matters.restricted,
      openedAt: matters.openedAt,
      closedAt: matters.closedAt,
      createdAt: matters.createdAt,
      updatedAt: matters.updatedAt,
      createdBy: matters.createdBy
    })
    .from(matters)
    .where(and(eq(matters.id, matterId), visibleMatterCondition(actor)))
    .limit(1);

  const matter = rows[0];
  if (!matter) throw notFound("Matter not found");

  return matter;
}

/** Ensures a user is an active member of the organisation before assignment. */
export async function requireActiveMember(
  db: DbExecutor,
  organisationId: string,
  userId: string
): Promise<{ userId: string; name: string; role: string }> {
  const rows = await db
    .select({ userId: users.id, name: users.name, role: memberships.role })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(
      and(
        eq(memberships.organisationId, organisationId),
        eq(memberships.userId, userId),
        eq(memberships.status, "active"),
        eq(users.isActive, true)
      )
    )
    .limit(1);

  const member = rows[0];
  if (!member) throw forbidden("That person is not an active member of this firm");
  return member;
}
