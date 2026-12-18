import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { VeyraDb } from "@veyra/database";
import type { ClientSummary } from "@veyra/contracts";
import { clients, matters } from "@veyra/database";
import { assertPermission, visibleMatterCondition } from "./access";
import { recordAudit } from "./audit";
import { notFound } from "./errors";
import type { Actor, DbExecutor } from "./types";

export interface ClientListFilters {
  q?: string;
  status?: "active" | "archived" | "all";
  limit?: number;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function listClients(
  db: DbExecutor,
  actor: Actor,
  filters: ClientListFilters = {}
): Promise<ClientSummary[]> {
  assertPermission(actor, "client:read");

  const conditions = [eq(clients.organisationId, actor.organisationId)];
  if (filters.status && filters.status !== "all") {
    conditions.push(eq(clients.status, filters.status));
  }
  if (filters.q) {
    const term = `%${escapeLike(filters.q)}%`;
    const search = or(
      ilike(clients.displayName, term),
      ilike(clients.email, term),
      ilike(clients.organisationName, term)
    );
    if (search) conditions.push(search);
  }

  const rows = await db
    .select({
      id: clients.id,
      displayName: clients.displayName,
      type: clients.type,
      status: clients.status,
      riskRating: clients.riskRating,
      email: clients.email,
      phone: clients.phone
    })
    .from(clients)
    .where(and(...conditions))
    .orderBy(desc(clients.updatedAt))
    .limit(filters.limit ?? 50);

  if (rows.length === 0) return [];

  const countRows = await db
    .select({
      clientId: matters.clientId,
      openMatters: sql<number>`count(*)::int`
    })
    .from(matters)
    .where(
      and(
        eq(matters.organisationId, actor.organisationId),
        eq(matters.status, "open"),
        inArray(
          matters.clientId,
          rows.map((row) => row.id)
        ),
        visibleMatterCondition(actor)
      )
    )
    .groupBy(matters.clientId);
  const counts = new Map(countRows.map((row) => [row.clientId, row.openMatters]));

  return rows.map((row) => ({ ...row, openMatters: counts.get(row.id) ?? 0 }));
}

export interface CreateClientInput {
  type: "individual" | "organisation";
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  organisationName: string | null;
  email: string | null;
  phone: string | null;
  abn: string | null;
  riskRating: "low" | "medium" | "high";
  source: string | null;
  notes: string | null;
}

export async function createClient(
  db: VeyraDb,
  actor: Actor,
  input: CreateClientInput
): Promise<{ id: string }> {
  assertPermission(actor, "client:create");

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(clients)
      .values({
        organisationId: actor.organisationId,
        type: input.type,
        displayName: input.displayName,
        firstName: input.firstName,
        lastName: input.lastName,
        organisationName: input.organisationName,
        email: input.email,
        phone: input.phone,
        abn: input.abn,
        riskRating: input.riskRating,
        source: input.source,
        notes: input.notes,
        createdBy: actor.userId
      })
      .returning({ id: clients.id });

    const client = inserted[0];
    if (!client) throw new Error("Client insert returned no row");

    await recordAudit(tx, actor, {
      action: "client.created",
      entityType: "client",
      entityId: client.id,
      metadata: { displayName: input.displayName, type: input.type }
    });

    return client;
  });
}

export interface UpdateClientInput {
  displayName?: string | undefined;
  email?: string | null | undefined;
  phone?: string | null | undefined;
  riskRating?: "low" | "medium" | "high" | undefined;
  notes?: string | null | undefined;
  status?: "active" | "archived" | undefined;
}

export async function updateClient(
  db: VeyraDb,
  actor: Actor,
  clientId: string,
  patch: UpdateClientInput
): Promise<void> {
  assertPermission(actor, "client:update");
  if (patch.status === "archived") assertPermission(actor, "client:archive");

  const existing = await db
    .select({ id: clients.id, status: clients.status })
    .from(clients)
    .where(and(eq(clients.id, clientId), eq(clients.organisationId, actor.organisationId)))
    .limit(1);
  if (!existing[0]) throw notFound("Client not found");

  const values: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.displayName !== undefined) values.displayName = patch.displayName;
  if (patch.email !== undefined) values.email = patch.email;
  if (patch.phone !== undefined) values.phone = patch.phone;
  if (patch.riskRating !== undefined) values.riskRating = patch.riskRating;
  if (patch.notes !== undefined) values.notes = patch.notes;
  if (patch.status !== undefined) {
    values.status = patch.status;
    values.archivedAt = patch.status === "archived" ? new Date() : null;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(clients)
      .set(values)
      .where(and(eq(clients.id, clientId), eq(clients.organisationId, actor.organisationId)));

    await recordAudit(tx, actor, {
      action: patch.status === "archived" ? "client.archived" : "client.updated",
      entityType: "client",
      entityId: clientId,
      metadata: {
        fields: Object.keys(patch).filter((key) => patch[key as keyof UpdateClientInput] !== undefined)
      }
    });
  });
}
