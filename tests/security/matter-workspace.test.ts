import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  createCalendarEvent,
  createDeadline,
  createLocalValidationScanner,
  LocalDocumentStorage,
  uploadDocument
} from "@veyra/core";
import type { Actor } from "@veyra/core";
import type { DatabaseHandle } from "@veyra/database";
import { loadMatterWorkspacePage } from "../../apps/web/lib/matter-workspace";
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
let owner: TestUser;
let solicitor: TestUser;
let accounts: TestUser;
let matterId: string;
let storageRoot: string;
let storage: LocalDocumentStorage;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("VEYRA_AI_LOCAL", "true");

  handle = await createTestDatabase();
  firm = await createFirm(handle.db, {
    name: "Workspace Firm",
    slug: "workspace-firm",
    prefix: "WSF"
  });
  owner = await createMember(handle.db, firm, {
    email: "owner@workspace.test",
    name: "Olivia Owner",
    role: "owner"
  });
  solicitor = await createMember(handle.db, firm, {
    email: "solicitor@workspace.test",
    name: "Sam Solicitor",
    role: "solicitor"
  });
  accounts = await createMember(handle.db, firm, {
    email: "accounts@workspace.test",
    name: "Avery Accounts",
    role: "accounts"
  });

  const client = await createClientFixture(handle.db, firm, {
    displayName: "Workspace Client",
    type: "organisation"
  });
  const matter = await createMatterFixture(handle.db, firm, {
    clientId: client.id,
    responsibleUserId: solicitor.id,
    matterNumber: "WSF-2026-0001",
    title: "Workspace matter",
    teamUserIds: [owner.id]
  });
  matterId = matter.id;

  storageRoot = await mkdtemp(path.join(os.tmpdir(), "veyra-workspace-"));
  storage = new LocalDocumentStorage(storageRoot);

  await uploadDocument(
    handle.db,
    owner.actor,
    {
      matterId,
      title: "Executed lease",
      description: "Synthetic document for workspace tests.",
      category: "contract",
      bytes: Buffer.from("Synthetic lease text for the matter workspace test.", "utf8"),
      filename: "lease.txt",
      mimeType: "text/plain"
    },
    storage,
    createLocalValidationScanner()
  );

  await createCalendarEvent(handle.db, owner.actor, {
    matterId,
    title: "Directions hearing",
    description: null,
    eventType: "hearing",
    startsAt: new Date("2026-12-20T01:00:00.000Z"),
    endsAt: null,
    allDay: false,
    location: null,
    assignedUserId: owner.id
  });
  await createDeadline(handle.db, owner.actor, {
    matterId,
    title: "File evidence",
    category: "court",
    dueOn: "2026-12-24",
    notes: null
  });
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await handle.close();
  await rm(storageRoot, { recursive: true, force: true });
});

describe("matter workspace module", () => {
  it("builds tabs from permissions and falls back for hidden tabs", async () => {
    const ownerState = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "overview");
    const ownerTabs = ownerState.tabs.map((tab) => tab.key);
    expect(ownerTabs).toEqual(
      expect.arrayContaining(["overview", "parties", "tasks", "documents", "calendar", "activity", "billing", "ai"])
    );

    const accountsState = await loadMatterWorkspacePage(
      handle.db,
      accounts.actor,
      matterId,
      "tasks"
    );
    expect(accountsState.tabs.map((tab) => tab.key)).toEqual([
      "overview",
      "parties",
      "calendar",
      "activity",
      "billing"
    ]);
    expect(accountsState.tab).toBe("overview");

    const hiddenDocuments = await loadMatterWorkspacePage(
      handle.db,
      accounts.actor,
      matterId,
      "documents"
    );
    expect(hiddenDocuments.tab).toBe("overview");
    expect(hiddenDocuments.chapter.documents).toEqual([]);
    expect(hiddenDocuments.chapter.calendar).toBeNull();

    const unknown = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "not-a-tab");
    expect(unknown.tab).toBe("overview");
  });

  it("loads chapter data only for the active tab", async () => {
    const overview = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "overview");
    expect(overview.chapter.documents).toEqual([]);
    expect(overview.chapter.calendar).toBeNull();
    expect(overview.chapter.aiThreads).toEqual([]);
    expect(overview.chapter.eligibleMembers).toEqual([]);

    const documents = await loadMatterWorkspacePage(
      handle.db,
      owner.actor,
      matterId,
      "documents"
    );
    expect(documents.chapter.documents.map((document) => document.title)).toEqual(["Executed lease"]);
    expect(documents.chapter.calendar).toBeNull();
    expect(documents.chapter.eligibleMembers).toEqual([]);

    const calendar = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "calendar");
    expect(calendar.chapter.calendar?.events.map((event) => event.title)).toEqual([
      "Directions hearing"
    ]);
    expect(calendar.chapter.calendar?.deadlines.map((deadline) => deadline.title)).toEqual([
      "File evidence"
    ]);
    expect(calendar.chapter.eligibleMembers.map((member) => member.userId)).toEqual(
      expect.arrayContaining([owner.id, solicitor.id])
    );
    expect(calendar.chapter.documents).toEqual([]);

    const tasks = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "tasks");
    expect(tasks.chapter.eligibleMembers.map((member) => member.userId)).toEqual(
      expect.arrayContaining([owner.id, solicitor.id])
    );
    expect(tasks.chapter.documents).toEqual([]);
  });

  it("loads calendar assignees without task permission", async () => {
    const calendarOnlyActor: Actor = {
      ...solicitor.actor,
      permissions: ["matter:read", "calendar:read", "calendar:create", "user:read"]
    };

    const state = await loadMatterWorkspacePage(
      handle.db,
      calendarOnlyActor,
      matterId,
      "calendar"
    );
    const keys = state.tabs.map((tab) => tab.key);
    expect(keys).toContain("calendar");
    expect(keys).not.toContain("tasks");
    expect(state.tab).toBe("calendar");
    expect(state.chapter.calendar?.events.map((event) => event.title)).toContain(
      "Directions hearing"
    );
    expect(state.chapter.eligibleMembers.map((member) => member.userId)).toEqual(
      expect.arrayContaining([owner.id, solicitor.id])
    );

    const readOnlyCalendarActor: Actor = {
      ...solicitor.actor,
      permissions: ["matter:read", "calendar:read", "user:read"]
    };
    const readOnlyState = await loadMatterWorkspacePage(
      handle.db,
      readOnlyCalendarActor,
      matterId,
      "calendar"
    );
    expect(readOnlyState.tab).toBe("calendar");
    expect(readOnlyState.chapter.eligibleMembers).toEqual([]);
  });

  it("loads access management only on the overview tab for access managers", async () => {
    const overview = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "overview");
    expect(overview.chapter.accessManagement?.firmMembers.map((member) => member.userId)).toEqual(
      expect.arrayContaining([owner.id, solicitor.id, accounts.id])
    );
    expect(overview.chapter.accessManagement?.walls).toEqual([]);

    const documents = await loadMatterWorkspacePage(handle.db, owner.actor, matterId, "documents");
    expect(documents.chapter.accessManagement).toBeNull();

    const solicitorOverview = await loadMatterWorkspacePage(
      handle.db,
      solicitor.actor,
      matterId,
      "overview"
    );
    expect(solicitorOverview.chapter.accessManagement).toBeNull();
  });
});
