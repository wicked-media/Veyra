import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvents,
  matterMembers,
  matterWalls,
  memberships,
  type DatabaseHandle
} from "@veyra/database";
import {
  addMatterMember,
  applyMatterWall,
  getMatterAccessManagement,
  getMatterWorkspace,
  removeMatterMember,
  removeMatterWall
} from "@veyra/core";
import {
  createClientFixture,
  createFirm,
  createMatterFixture,
  createMember,
  createTestDatabase,
  type TestFirm,
  type TestUser
} from "../helpers";

let handle: DatabaseHandle;
let firm: TestFirm;
let otherFirm: TestFirm;
let owner: TestUser;
let admin: TestUser;
let principal: TestUser;
let solicitor: TestUser;
let paralegal: TestUser;
let inactive: TestUser;
let otherOwner: TestUser;
let restrictedMatter: { id: string; matterNumber: string };
let openMatter: { id: string; matterNumber: string };

async function auditFor(action: string): Promise<(typeof auditEvents.$inferSelect)[]> {
  return handle.db
    .select()
    .from(auditEvents)
    .where(and(eq(auditEvents.action, action), eq(auditEvents.matterId, restrictedMatter.id)));
}

async function countMatterAuditEvents(matterId: string): Promise<number> {
  const rows = await handle.db
    .select({ id: auditEvents.id })
    .from(auditEvents)
    .where(eq(auditEvents.matterId, matterId));
  return rows.length;
}

async function wallRowsFor(matterId: string, userId: string) {
  return handle.db
    .select()
    .from(matterWalls)
    .where(and(eq(matterWalls.matterId, matterId), eq(matterWalls.userId, userId)));
}

beforeAll(async () => {
  handle = await createTestDatabase();
  const db = handle.db;

  firm = await createFirm(db, { name: "Access Firm", slug: "access-firm", prefix: "ACC" });
  otherFirm = await createFirm(db, { name: "Other Access Firm", slug: "other-access-firm", prefix: "OAF" });

  owner = await createMember(db, firm, {
    email: "owner@access.test",
    name: "Olivia Owner",
    role: "owner"
  });
  admin = await createMember(db, firm, {
    email: "admin@access.test",
    name: "Avery Admin",
    role: "admin"
  });
  principal = await createMember(db, firm, {
    email: "principal@access.test",
    name: "Pia Principal",
    role: "principal"
  });
  solicitor = await createMember(db, firm, {
    email: "solicitor@access.test",
    name: "Sam Solicitor",
    role: "solicitor"
  });
  paralegal = await createMember(db, firm, {
    email: "paralegal@access.test",
    name: "Parker Paralegal",
    role: "paralegal"
  });
  inactive = await createMember(db, firm, {
    email: "inactive@access.test",
    name: "Ian Inactive",
    role: "solicitor"
  });
  otherOwner = await createMember(db, otherFirm, {
    email: "owner@other-access.test",
    name: "Blair Beta",
    role: "owner"
  });

  await db
    .update(memberships)
    .set({ status: "suspended" })
    .where(eq(memberships.id, inactive.membershipId));

  const client = await createClientFixture(db, firm, {
    displayName: "Access Client",
    email: "client@access.test"
  });
  const otherClient = await createClientFixture(db, otherFirm, {
    displayName: "Other Access Client"
  });

  restrictedMatter = await createMatterFixture(db, firm, {
    clientId: client.id,
    responsibleUserId: solicitor.id,
    matterNumber: "ACC-2026-0001",
    title: "Restricted access matter",
    restricted: true,
    teamUserIds: [admin.id, principal.id]
  });
  openMatter = await createMatterFixture(db, firm, {
    clientId: client.id,
    responsibleUserId: solicitor.id,
    matterNumber: "ACC-2026-0002",
    title: "Open access matter",
    teamUserIds: [principal.id]
  });
  await createMatterFixture(db, otherFirm, {
    clientId: otherClient.id,
    responsibleUserId: otherOwner.id,
    matterNumber: "OAF-2026-0001",
    title: "Other firm matter"
  });
});

afterAll(async () => {
  await handle.close();
});

describe("matter access management", () => {
  it("adds and removes restricted matter team members with audit events", async () => {
    const db = handle.db;

    await addMatterMember(db, principal.actor, restrictedMatter.id, {
      userId: paralegal.id,
      role: "viewer"
    });

    const addedRows = await db
      .select({ role: matterMembers.role })
      .from(matterMembers)
      .where(
        and(
          eq(matterMembers.matterId, restrictedMatter.id),
          eq(matterMembers.userId, paralegal.id)
        )
      );
    expect(addedRows).toEqual([{ role: "viewer" }]);

    const addedAudit = await auditFor("matter.member_added");
    expect(addedAudit).toHaveLength(1);
    expect(addedAudit[0]).toMatchObject({
      actorUserId: principal.id,
      entityType: "matter",
      entityId: restrictedMatter.id,
      matterId: restrictedMatter.id,
      metadata: { userId: paralegal.id, name: "Parker Paralegal", role: "viewer" }
    });

    const workspace = await getMatterWorkspace(db, paralegal.actor, restrictedMatter.id);
    expect(workspace.matter.id).toBe(restrictedMatter.id);

    await expect(
      addMatterMember(db, principal.actor, restrictedMatter.id, {
        userId: paralegal.id,
        role: "member"
      })
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
    expect(await auditFor("matter.member_added")).toHaveLength(1);

    await removeMatterMember(db, principal.actor, restrictedMatter.id, paralegal.id);

    const remainingRows = await db
      .select({ id: matterMembers.id })
      .from(matterMembers)
      .where(
        and(
          eq(matterMembers.matterId, restrictedMatter.id),
          eq(matterMembers.userId, paralegal.id)
        )
      );
    expect(remainingRows).toHaveLength(0);

    const removedAudit = await auditFor("matter.member_removed");
    expect(removedAudit).toHaveLength(1);
    expect(removedAudit[0]).toMatchObject({
      actorUserId: principal.id,
      entityType: "matter",
      entityId: restrictedMatter.id,
      matterId: restrictedMatter.id,
      metadata: { userId: paralegal.id, name: "Parker Paralegal", role: "viewer" }
    });

    await expect(
      getMatterWorkspace(db, paralegal.actor, restrictedMatter.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(
      removeMatterMember(db, principal.actor, restrictedMatter.id, paralegal.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("guards the responsible practitioner and self removal", async () => {
    const db = handle.db;
    const auditBefore = await countMatterAuditEvents(restrictedMatter.id);

    await expect(
      removeMatterMember(db, principal.actor, restrictedMatter.id, solicitor.id)
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
    await expect(
      removeMatterMember(db, principal.actor, restrictedMatter.id, principal.id)
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const rows = await db
      .select({ userId: matterMembers.userId })
      .from(matterMembers)
      .where(eq(matterMembers.matterId, restrictedMatter.id));
    expect(rows.map((row) => row.userId)).toEqual(
      expect.arrayContaining([solicitor.id, principal.id, admin.id])
    );
    expect(await countMatterAuditEvents(restrictedMatter.id)).toBe(auditBefore);
  });

  it("denies access changes without permission, matter visibility or a firm match", async () => {
    const db = handle.db;
    const auditBefore = await countMatterAuditEvents(restrictedMatter.id);
    const missingId = "00000000-0000-4000-8000-000000000000";

    await expect(
      addMatterMember(db, solicitor.actor, restrictedMatter.id, {
        userId: paralegal.id,
        role: "member"
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      removeMatterMember(db, solicitor.actor, restrictedMatter.id, admin.id)
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      applyMatterWall(db, solicitor.actor, restrictedMatter.id, {
        userId: admin.id,
        reason: "No permission"
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      removeMatterWall(db, solicitor.actor, restrictedMatter.id, missingId)
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    await expect(
      addMatterMember(db, otherOwner.actor, restrictedMatter.id, {
        userId: otherOwner.id,
        role: "member"
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(
      removeMatterMember(db, otherOwner.actor, restrictedMatter.id, admin.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(
      applyMatterWall(db, otherOwner.actor, restrictedMatter.id, {
        userId: admin.id,
        reason: "Cross-tenant wall"
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(
      removeMatterWall(db, otherOwner.actor, restrictedMatter.id, missingId)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    await expect(
      addMatterMember(db, principal.actor, restrictedMatter.id, {
        userId: otherOwner.id,
        role: "member"
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      applyMatterWall(db, principal.actor, restrictedMatter.id, {
        userId: otherOwner.id,
        reason: "Cross-tenant target"
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      addMatterMember(db, principal.actor, restrictedMatter.id, {
        userId: inactive.id,
        role: "member"
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const rows = await db
      .select({ id: matterMembers.id })
      .from(matterMembers)
      .where(
        and(
          eq(matterMembers.matterId, restrictedMatter.id),
          eq(matterMembers.userId, paralegal.id)
        )
      );
    expect(rows).toHaveLength(0);
    expect(await wallRowsFor(restrictedMatter.id, admin.id)).toHaveLength(0);
    expect(await countMatterAuditEvents(restrictedMatter.id)).toBe(auditBefore);
  });

  it("applies and removes ethical walls with a required reason", async () => {
    const db = handle.db;
    const auditBefore = await countMatterAuditEvents(restrictedMatter.id);

    await expect(
      applyMatterWall(db, principal.actor, restrictedMatter.id, {
        userId: admin.id,
        reason: "   "
      })
    ).rejects.toMatchObject({ code: "VALIDATION", status: 422 });
    await expect(
      applyMatterWall(db, principal.actor, restrictedMatter.id, {
        userId: admin.id,
        reason: "x".repeat(501)
      })
    ).rejects.toMatchObject({ code: "VALIDATION", status: 422 });
    await expect(
      applyMatterWall(db, principal.actor, restrictedMatter.id, {
        userId: principal.id,
        reason: "Self wall"
      })
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
    expect(await wallRowsFor(restrictedMatter.id, admin.id)).toHaveLength(0);
    expect(await countMatterAuditEvents(restrictedMatter.id)).toBe(auditBefore);

    await applyMatterWall(db, principal.actor, restrictedMatter.id, {
      userId: admin.id,
      reason: "  Conflict screen — family connection  "
    });

    const wallRows = await wallRowsFor(restrictedMatter.id, admin.id);
    expect(wallRows).toHaveLength(1);
    expect(wallRows[0]).toMatchObject({
      organisationId: firm.id,
      matterId: restrictedMatter.id,
      userId: admin.id,
      reason: "Conflict screen — family connection",
      createdBy: principal.id
    });
    const wall = wallRows[0];
    if (!wall) throw new Error("Expected a wall row");

    const appliedAudit = await auditFor("matter.wall_applied");
    expect(appliedAudit).toHaveLength(1);
    expect(appliedAudit[0]).toMatchObject({
      actorUserId: principal.id,
      entityType: "matter",
      entityId: restrictedMatter.id,
      matterId: restrictedMatter.id,
      metadata: {
        wallId: wall.id,
        userId: admin.id,
        name: "Avery Admin",
        reason: "Conflict screen — family connection"
      }
    });

    await expect(
      getMatterWorkspace(db, admin.actor, restrictedMatter.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(
      addMatterMember(db, admin.actor, restrictedMatter.id, {
        userId: paralegal.id,
        role: "member"
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    await expect(
      removeMatterWall(db, admin.actor, restrictedMatter.id, wall.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    expect(await wallRowsFor(restrictedMatter.id, admin.id)).toHaveLength(1);

    await expect(
      applyMatterWall(db, principal.actor, restrictedMatter.id, {
        userId: admin.id,
        reason: "Second wall"
      })
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });
    expect(await auditFor("matter.wall_applied")).toHaveLength(1);

    await removeMatterWall(db, principal.actor, restrictedMatter.id, wall.id);
    expect(await wallRowsFor(restrictedMatter.id, admin.id)).toHaveLength(0);

    const removedAudit = await auditFor("matter.wall_removed");
    expect(removedAudit).toHaveLength(1);
    expect(removedAudit[0]).toMatchObject({
      actorUserId: principal.id,
      entityType: "matter",
      entityId: restrictedMatter.id,
      matterId: restrictedMatter.id,
      metadata: {
        wallId: wall.id,
        userId: admin.id,
        name: "Avery Admin",
        reason: "Conflict screen — family connection"
      }
    });

    const restored = await getMatterWorkspace(db, admin.actor, restrictedMatter.id);
    expect(restored.matter.id).toBe(restrictedMatter.id);
    await expect(
      removeMatterWall(db, principal.actor, restrictedMatter.id, wall.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });

  it("keeps access changes scoped to the selected matter", async () => {
    const db = handle.db;

    await addMatterMember(db, principal.actor, restrictedMatter.id, {
      userId: paralegal.id,
      role: "member"
    });
    await expect(
      removeMatterMember(db, principal.actor, openMatter.id, paralegal.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    const stillMember = await db
      .select({ id: matterMembers.id })
      .from(matterMembers)
      .where(
        and(
          eq(matterMembers.matterId, restrictedMatter.id),
          eq(matterMembers.userId, paralegal.id)
        )
      );
    expect(stillMember).toHaveLength(1);
    await removeMatterMember(db, principal.actor, restrictedMatter.id, paralegal.id);

    await applyMatterWall(db, principal.actor, restrictedMatter.id, {
      userId: admin.id,
      reason: "Matter-scoped wall"
    });
    const wallRows = await wallRowsFor(restrictedMatter.id, admin.id);
    const wall = wallRows[0];
    if (!wall) throw new Error("Expected a wall row");

    await expect(
      removeMatterWall(db, principal.actor, openMatter.id, wall.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    expect(await wallRowsFor(restrictedMatter.id, admin.id)).toHaveLength(1);
    await removeMatterWall(db, principal.actor, restrictedMatter.id, wall.id);
  });

  it("loads wall details and firm members only for access managers", async () => {
    const db = handle.db;

    await applyMatterWall(db, principal.actor, restrictedMatter.id, {
      userId: admin.id,
      reason: "Manager-only wall detail"
    });

    const managerWorkspace = await getMatterWorkspace(db, principal.actor, restrictedMatter.id);
    expect(managerWorkspace.permissions.canManageAccess).toBe(true);

    const managerAccess = await getMatterAccessManagement(
      db,
      principal.actor,
      restrictedMatter.id
    );
    expect(managerAccess.walls).toHaveLength(1);
    expect(managerAccess.walls[0]).toMatchObject({
      userId: admin.id,
      name: "Avery Admin",
      email: "admin@access.test",
      reason: "Manager-only wall detail"
    });
    expect(managerAccess.walls[0]?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const firmMemberIds = managerAccess.firmMembers.map((member) => member.userId);
    expect(firmMemberIds).toEqual(
      expect.arrayContaining([owner.id, admin.id, principal.id, solicitor.id, paralegal.id])
    );
    expect(firmMemberIds).not.toContain(otherOwner.id);
    expect(firmMemberIds).not.toContain(inactive.id);

    const teamMemberWorkspace = await getMatterWorkspace(db, solicitor.actor, restrictedMatter.id);
    expect(teamMemberWorkspace.permissions.canManageAccess).toBe(false);
    await expect(
      getMatterAccessManagement(db, solicitor.actor, restrictedMatter.id)
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      getMatterAccessManagement(db, admin.actor, restrictedMatter.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });

    const wall = managerAccess.walls[0];
    if (!wall) throw new Error("Expected a wall in the access data");
    await removeMatterWall(db, principal.actor, restrictedMatter.id, wall.id);
  });
});
