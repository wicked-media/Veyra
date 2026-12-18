import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  auditEvents,
  clientAddresses,
  clientContacts,
  matterParties,
  type DatabaseHandle
} from "@veyra/database";
import {
  createClient,
  createMatter,
  createTask,
  getClientWorkspace,
  getMatterWorkspace,
  loadRecordActivity
} from "@veyra/core";
import {
  addEthicalWall,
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
let owner: TestUser;
let solicitor: TestUser;
let clientId: string;
let matterId: string;
let restrictedMatterId: string;
let walledMatterId: string;

beforeAll(async () => {
  handle = await createTestDatabase();
  firm = await createFirm(handle.db, {
    name: "Connected Records Firm",
    slug: "connected-records-firm",
    prefix: "CRF"
  });
  owner = await createMember(handle.db, firm, {
    email: "owner@connected.test",
    name: "Olivia Owner",
    role: "owner"
  });
  solicitor = await createMember(handle.db, firm, {
    email: "solicitor@connected.test",
    name: "Sam Solicitor",
    role: "solicitor"
  });

  const client = await createClient(handle.db, owner.actor, {
    type: "organisation",
    displayName: "Connected Client Pty Ltd",
    firstName: null,
    lastName: null,
    organisationName: "Connected Client Pty Ltd",
    email: "contact@connected-client.test",
    phone: null,
    abn: null,
    riskRating: "low",
    source: null,
    notes: null
  });
  clientId = client.id;

  const matter = await createMatter(handle.db, owner.actor, {
    clientId,
    title: "Connected matter",
    description: null,
    practiceArea: "commercial",
    matterType: null,
    stage: null,
    responsibleUserId: solicitor.id,
    restricted: false
  });
  matterId = matter.id;

  await handle.db.insert(matterParties).values({
    organisationId: firm.id,
    matterId,
    name: "Opposing Party",
    role: "opposing",
    organisation: "Opposing Pty Ltd"
  });
  await handle.db.insert(clientContacts).values({
    organisationId: firm.id,
    clientId,
    name: "Primary Contact",
    email: "primary@connected-client.test",
    isPrimary: true
  });
  await handle.db.insert(clientAddresses).values({
    organisationId: firm.id,
    clientId,
    label: "Principal",
    line1: "1 Test Street",
    suburb: "Sydney",
    state: "NSW",
    postcode: "2000"
  });
  await createTask(handle.db, owner.actor, {
    title: "Connected task",
    description: null,
    matterId,
    assigneeUserId: solicitor.id,
    priority: "medium",
    dueOn: "2026-12-24"
  });

  const restricted = await createMatterFixture(handle.db, firm, {
    clientId,
    responsibleUserId: solicitor.id,
    matterNumber: "CRF-2026-0002",
    title: "Restricted connected matter",
    restricted: true,
    teamUserIds: [solicitor.id]
  });
  restrictedMatterId = restricted.id;

  const walled = await createMatterFixture(handle.db, firm, {
    clientId,
    responsibleUserId: solicitor.id,
    matterNumber: "CRF-2026-0003",
    title: "Walled connected matter",
    teamUserIds: [owner.id]
  });
  walledMatterId = walled.id;
  await addEthicalWall(handle.db, firm, walledMatterId, owner.id);
});

afterAll(async () => {
  await handle.close();
});

describe("connected-record lookup", () => {
  it("loads matter connected records and matter-scoped activity", async () => {
    const workspace = await getMatterWorkspace(handle.db, owner.actor, matterId);

    expect(workspace.client.id).toBe(clientId);
    expect(workspace.responsible.userId).toBe(solicitor.id);
    expect(workspace.members.map((member) => member.userId)).toEqual(
      expect.arrayContaining([owner.id, solicitor.id])
    );
    expect(workspace.parties.map((party) => party.name)).toEqual(["Opposing Party"]);
    expect(workspace.tasks.map((task) => task.title)).toEqual(["Connected task"]);

    const actions = workspace.activity.map((event) => event.action);
    expect(actions).toEqual(expect.arrayContaining(["matter.created", "task.created"]));
    expect(actions).not.toContain("client.created");
  });

  it("loads client connected records and hides restricted or walled matters", async () => {
    const workspace = await getClientWorkspace(handle.db, owner.actor, clientId);

    expect(workspace.client.displayName).toBe("Connected Client Pty Ltd");
    expect(workspace.matters.map((matter) => matter.id)).toEqual([matterId]);
    expect(workspace.matters.map((matter) => matter.id)).not.toContain(restrictedMatterId);
    expect(workspace.matters.map((matter) => matter.id)).not.toContain(walledMatterId);
    expect(workspace.contacts.map((contact) => contact.name)).toEqual(["Primary Contact"]);
    expect(workspace.addresses.map((address) => address.line1)).toEqual(["1 Test Street"]);

    const actions = workspace.activity.map((event) => event.action);
    expect(actions).toContain("client.created");
    expect(actions).not.toContain("matter.created");
  });

  it("scopes record activity to the actor's firm", async () => {
    const otherFirm = await createFirm(handle.db, {
      name: "Other Connected Firm",
      slug: "other-connected-firm",
      prefix: "OCF"
    });
    const otherOwner = await createMember(handle.db, otherFirm, {
      email: "owner@other-connected.test",
      name: "Other Owner",
      role: "owner"
    });
    const otherClient = await createClientFixture(handle.db, otherFirm, {
      displayName: "Other Client"
    });
    await handle.db.insert(auditEvents).values({
      organisationId: otherFirm.id,
      actorUserId: otherOwner.id,
      action: "client.created",
      entityType: "client",
      entityId: otherClient.id
    });

    const rows = await loadRecordActivity(handle.db, owner.actor, {
      entityType: "client",
      entityId: otherClient.id
    });
    expect(rows).toEqual([]);
  });
});
