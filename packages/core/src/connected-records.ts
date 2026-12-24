import { and, asc, desc, eq, sql } from "drizzle-orm";
import type {
  MatterRole,
  MatterStatus,
  MatterSummary,
  PracticeArea,
  Role,
  TaskSummary
} from "@veyra/contracts";
import { hasPermission } from "@veyra/auth";
import {
  auditEvents,
  clientAddresses,
  clientContacts,
  clients,
  matterMembers,
  matterParties,
  matters,
  matterWalls,
  memberships,
  tasks,
  users
} from "@veyra/database";
import {
  assertPermission,
  requireMatterAccess,
  type MatterAccessRow
} from "./access";
import { notFound } from "./errors";
import { listMatters, type MatterParty } from "./matters";
import type { Actor, DbExecutor } from "./types";

export interface MatterDetail {
  id: string;
  matterNumber: string;
  title: string;
  description: string | null;
  practiceArea: PracticeArea;
  matterType: string | null;
  status: MatterStatus;
  stage: string | null;
  restricted: boolean;
  responsibleUserId: string;
  openedAt: string;
  closedAt: string | null;
  updatedAt: string;
}

export interface MatterTeamMember {
  userId: string;
  name: string;
  email: string;
  role: string;
  matterRole: MatterRole;
}

export interface MatterAccessMember {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

export interface MatterWallSummary {
  id: string;
  userId: string;
  name: string;
  email: string;
  reason: string | null;
  createdAt: string;
}

export interface MatterActivityItem {
  id: number;
  action: string;
  actorName: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface MatterWorkspace {
  matter: MatterDetail;
  client: { id: string; displayName: string; type: string; riskRating: string };
  responsible: { userId: string; name: string; email: string };
  members: MatterTeamMember[];
  parties: MatterParty[];
  tasks: TaskSummary[];
  activity: MatterActivityItem[];
  permissions: {
    canUpdate: boolean;
    canClose: boolean;
    canReopen: boolean;
    canManageAccess: boolean;
    canReadFinancials: boolean;
    canViewTasks: boolean;
    canCreateTasks: boolean;
  };
}

export interface ClientContact {
  id: string;
  name: string;
  title: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
}

export interface ClientAddress {
  id: string;
  label: string;
  line1: string;
  line2: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  country: string;
}

export interface ClientWorkspace {
  client: {
    id: string;
    type: string;
    displayName: string;
    firstName: string | null;
    lastName: string | null;
    organisationName: string | null;
    email: string | null;
    phone: string | null;
    abn: string | null;
    status: string;
    riskRating: string;
    source: string | null;
    notes: string | null;
    createdAt: string;
  };
  matters: MatterSummary[];
  contacts: ClientContact[];
  addresses: ClientAddress[];
  activity: MatterActivityItem[];
}

export interface RecordActivityFilter {
  matterId?: string;
  entityType?: string;
  entityId?: string;
  limit?: number;
}

/**
 * Loads audit activity for one record. Every query is scoped to the actor's
 * firm, and callers pass either a matter id or an entity type and id.
 */
export async function loadRecordActivity(
  db: DbExecutor,
  actor: Actor,
  filter: RecordActivityFilter
): Promise<MatterActivityItem[]> {
  const conditions = [eq(auditEvents.organisationId, actor.organisationId)];
  if (filter.matterId) conditions.push(eq(auditEvents.matterId, filter.matterId));
  if (filter.entityType) conditions.push(eq(auditEvents.entityType, filter.entityType));
  if (filter.entityId) conditions.push(eq(auditEvents.entityId, filter.entityId));

  const rows = await db
    .select({
      id: auditEvents.id,
      action: auditEvents.action,
      actorName: users.name,
      metadata: auditEvents.metadata,
      createdAt: auditEvents.createdAt
    })
    .from(auditEvents)
    .leftJoin(users, eq(users.id, auditEvents.actorUserId))
    .where(and(...conditions))
    .orderBy(desc(auditEvents.createdAt))
    .limit(filter.limit ?? 20);

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString()
  }));
}

export interface MatterConnectedRecords {
  client: { id: string; displayName: string; type: string; riskRating: string };
  responsible: { userId: string; name: string; email: string };
  members: MatterTeamMember[];
  parties: MatterParty[];
  tasks: TaskSummary[];
  activity: MatterActivityItem[];
  canViewTasks: boolean;
}

/**
 * Loads the records connected to a matter the actor has already passed
 * through `requireMatterAccess`. Queries run in parallel after that check.
 */
export async function loadMatterConnectedRecords(
  db: DbExecutor,
  actor: Actor,
  matter: MatterAccessRow
): Promise<MatterConnectedRecords> {
  const canViewTasks = hasPermission(actor.role, "task:read");

  const [clientRows, responsibleRows, teamRows, partyRows, taskRows, activity] = await Promise.all([
    db
      .select({
        id: clients.id,
        displayName: clients.displayName,
        type: clients.type,
        riskRating: clients.riskRating
      })
      .from(clients)
      .where(and(eq(clients.id, matter.clientId), eq(clients.organisationId, actor.organisationId)))
      .limit(1),
    db
      .select({ userId: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, matter.responsibleUserId))
      .limit(1),
    db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        role: matterMembers.role,
        membershipRole: sql<string>`(select role from memberships where memberships.user_id = ${users.id} and memberships.organisation_id = ${actor.organisationId} limit 1)`
      })
      .from(matterMembers)
      .innerJoin(users, eq(users.id, matterMembers.userId))
      .where(eq(matterMembers.matterId, matter.id))
      .orderBy(asc(matterMembers.createdAt)),
    db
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
      .where(eq(matterParties.matterId, matter.id))
      .orderBy(asc(matterParties.createdAt)),
    canViewTasks
      ? db
          .select({
            id: tasks.id,
            title: tasks.title,
            status: tasks.status,
            priority: tasks.priority,
            dueOn: tasks.dueOn,
            matterId: tasks.matterId,
            matterNumber: matters.matterNumber,
            matterTitle: matters.title,
            assigneeName: users.name,
            assigneeUserId: tasks.assigneeUserId
          })
          .from(tasks)
          .leftJoin(matters, eq(matters.id, tasks.matterId))
          .leftJoin(users, eq(users.id, tasks.assigneeUserId))
          .where(and(eq(tasks.matterId, matter.id), eq(tasks.organisationId, actor.organisationId)))
          .orderBy(asc(tasks.status), asc(tasks.dueOn), desc(tasks.createdAt))
      : Promise.resolve<TaskSummary[]>([]),
    loadRecordActivity(db, actor, { matterId: matter.id, limit: 30 })
  ]);

  const client = clientRows[0];
  if (!client) throw notFound("Client not found");
  const responsible = responsibleRows[0];
  if (!responsible) throw notFound("Responsible solicitor not found");

  return {
    client,
    responsible,
    members: teamRows.map((row) => ({
      userId: row.userId,
      name: row.name,
      email: row.email,
      role: row.membershipRole,
      matterRole: row.role
    })),
    parties: partyRows,
    tasks: taskRows,
    activity,
    canViewTasks
  };
}

export interface MatterAccessManagement {
  walls: MatterWallSummary[];
  firmMembers: MatterAccessMember[];
}

export async function getMatterAccessManagement(
  db: DbExecutor,
  actor: Actor,
  matterId: string
): Promise<MatterAccessManagement> {
  await requireMatterAccess(db, actor, matterId, "matter:manage_access");
  const [wallRows, memberRows] = await Promise.all([
    db
      .select({
        id: matterWalls.id,
        userId: matterWalls.userId,
        name: users.name,
        email: users.email,
        reason: matterWalls.reason,
        createdAt: matterWalls.createdAt
      })
      .from(matterWalls)
      .innerJoin(users, eq(users.id, matterWalls.userId))
      .where(
        and(
          eq(matterWalls.matterId, matterId),
          eq(matterWalls.organisationId, actor.organisationId)
        )
      )
      .orderBy(desc(matterWalls.createdAt)),
    db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        role: memberships.role
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(
          eq(memberships.organisationId, actor.organisationId),
          eq(memberships.status, "active"),
          eq(users.isActive, true)
        )
      )
      .orderBy(asc(users.name))
  ]);

  return {
    walls: wallRows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    firmMembers: memberRows
  };
}

export async function getMatterWorkspace(
  db: DbExecutor,
  actor: Actor,
  matterId: string
): Promise<MatterWorkspace> {
  const matter = await requireMatterAccess(db, actor, matterId, "matter:read");
  const connected = await loadMatterConnectedRecords(db, actor, matter);

  return {
    matter: {
      id: matter.id,
      matterNumber: matter.matterNumber,
      title: matter.title,
      description: matter.description,
      practiceArea: matter.practiceArea,
      matterType: matter.matterType,
      status: matter.status,
      stage: matter.stage,
      restricted: matter.restricted,
      responsibleUserId: matter.responsibleUserId,
      openedAt: matter.openedAt.toISOString(),
      closedAt: matter.closedAt?.toISOString() ?? null,
      updatedAt: matter.updatedAt.toISOString()
    },
    client: connected.client,
    responsible: connected.responsible,
    members: connected.members,
    parties: connected.parties,
    tasks: connected.tasks,
    activity: connected.activity,
    permissions: {
      canUpdate: hasPermission(actor.role, "matter:update"),
      canClose: hasPermission(actor.role, "matter:close"),
      canReopen: hasPermission(actor.role, "matter:reopen"),
      canManageAccess: hasPermission(actor.role, "matter:manage_access"),
      canReadFinancials: hasPermission(actor.role, "matter:read_financials"),
      canViewTasks: connected.canViewTasks,
      canCreateTasks: hasPermission(actor.role, "task:create")
    }
  };
}

export interface ClientConnectedRecords {
  contacts: ClientContact[];
  addresses: ClientAddress[];
  activity: MatterActivityItem[];
}

export async function loadClientConnectedRecords(
  db: DbExecutor,
  actor: Actor,
  clientId: string
): Promise<ClientConnectedRecords> {
  const [contacts, addresses, activity] = await Promise.all([
    db
      .select({
        id: clientContacts.id,
        name: clientContacts.name,
        title: clientContacts.title,
        email: clientContacts.email,
        phone: clientContacts.phone,
        isPrimary: clientContacts.isPrimary
      })
      .from(clientContacts)
      .where(
        and(
          eq(clientContacts.clientId, clientId),
          eq(clientContacts.organisationId, actor.organisationId)
        )
      )
      .orderBy(desc(clientContacts.isPrimary)),
    db
      .select({
        id: clientAddresses.id,
        label: clientAddresses.label,
        line1: clientAddresses.line1,
        line2: clientAddresses.line2,
        suburb: clientAddresses.suburb,
        state: clientAddresses.state,
        postcode: clientAddresses.postcode,
        country: clientAddresses.country
      })
      .from(clientAddresses)
      .where(
        and(
          eq(clientAddresses.clientId, clientId),
          eq(clientAddresses.organisationId, actor.organisationId)
        )
      ),
    loadRecordActivity(db, actor, { entityType: "client", entityId: clientId, limit: 20 })
  ]);

  return { contacts, addresses, activity };
}

export async function getClientWorkspace(
  db: DbExecutor,
  actor: Actor,
  clientId: string
): Promise<ClientWorkspace> {
  assertPermission(actor, "client:read");

  const clientRows = await db
    .select()
    .from(clients)
    .where(and(eq(clients.id, clientId), eq(clients.organisationId, actor.organisationId)))
    .limit(1);
  const client = clientRows[0];
  if (!client) throw notFound("Client not found");

  const [matterList, connected] = await Promise.all([
    listMatters(db, actor, { clientId, status: "all", limit: 100 }),
    loadClientConnectedRecords(db, actor, clientId)
  ]);

  return {
    client: {
      id: client.id,
      type: client.type,
      displayName: client.displayName,
      firstName: client.firstName,
      lastName: client.lastName,
      organisationName: client.organisationName,
      email: client.email,
      phone: client.phone,
      abn: client.abn,
      status: client.status,
      riskRating: client.riskRating,
      source: client.source,
      notes: client.notes,
      createdAt: client.createdAt.toISOString()
    },
    matters: matterList,
    contacts: connected.contacts,
    addresses: connected.addresses,
    activity: connected.activity
  };
}
