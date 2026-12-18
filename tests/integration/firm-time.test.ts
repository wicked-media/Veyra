import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createCalendarEvent,
  createDeadline,
  firmClock,
  listCalendar,
  updateOrganisationSettings,
  zonedDateTimeToUtc
} from "@veyra/core";
import type { DatabaseHandle } from "@veyra/database";
import {
  createClientFixture,
  createFirm,
  createMatterFixture,
  createMember,
  createTestDatabase,
  type TestFirm,
  type TestUser
} from "../helpers";

const PERTH = "Australia/Perth";
const BRISBANE = "Australia/Brisbane";
const DARWIN = "Australia/Darwin";
const ADELAIDE = "Australia/Adelaide";

describe("firm clock date edges", () => {
  const edgeInstant = new Date("2026-12-31T15:00:00.000Z");

  it("uses the firm time zone for today, month windows and greeting", () => {
    const perth = firmClock(PERTH);
    const brisbane = firmClock(BRISBANE);
    const darwin = firmClock(DARWIN);
    const adelaide = firmClock(ADELAIDE);

    expect(perth.todayIsoDate(edgeInstant)).toBe("2026-12-31");
    expect(brisbane.todayIsoDate(edgeInstant)).toBe("2027-01-01");
    expect(darwin.todayIsoDate(edgeInstant)).toBe("2027-01-01");
    expect(adelaide.todayIsoDate(edgeInstant)).toBe("2027-01-01");

    expect(perth.monthWindow(undefined, edgeInstant)).toEqual({
      month: "2026-12",
      from: "2026-12-01",
      to: "2026-12-31",
      label: "December 2026",
      previous: "2026-11",
      next: "2027-01"
    });
    expect(brisbane.monthWindow(undefined, edgeInstant)).toEqual({
      month: "2027-01",
      from: "2027-01-01",
      to: "2027-01-31",
      label: "January 2027",
      previous: "2026-12",
      next: "2027-02"
    });
    expect(darwin.monthWindow(undefined, edgeInstant).month).toBe("2027-01");
    expect(adelaide.monthWindow(undefined, edgeInstant).month).toBe("2027-01");

    // 14:30 UTC is midnight in Darwin and Adelaide, but still 31 December in Perth.
    const halfPastEdge = new Date("2026-12-31T14:30:00.000Z");
    expect(perth.todayIsoDate(halfPastEdge)).toBe("2026-12-31");
    expect(darwin.todayIsoDate(halfPastEdge)).toBe("2027-01-01");
    expect(adelaide.todayIsoDate(halfPastEdge)).toBe("2027-01-01");
    expect(brisbane.todayIsoDate(halfPastEdge)).toBe("2027-01-01");

    expect(perth.greeting(edgeInstant)).toBe("Good evening");
    expect(brisbane.greeting(edgeInstant)).toBe("Good morning");
  });

  it("formats instants in the firm time zone and keeps date-only values stable", () => {
    expect(firmClock(PERTH).formatDate(edgeInstant)).toBe("31 Dec 2026");
    expect(firmClock(BRISBANE).formatDate(edgeInstant)).toBe("1 Jan 2027");
    expect(firmClock(DARWIN).formatDate(edgeInstant)).toBe("1 Jan 2027");
    expect(firmClock(ADELAIDE).formatDate(edgeInstant)).toBe("1 Jan 2027");

    for (const zone of [PERTH, BRISBANE, DARWIN, ADELAIDE]) {
      expect(firmClock(zone).formatDate("2026-12-31")).toBe("31 Dec 2026");
    }
  });

  it("converts wall-clock times for WA, SA, NT and Queensland", () => {
    expect(zonedDateTimeToUtc("2026-12-31T23:30", PERTH).toISOString()).toBe(
      "2026-12-31T15:30:00.000Z"
    );
    expect(zonedDateTimeToUtc("2026-12-31T23:30", BRISBANE).toISOString()).toBe(
      "2026-12-31T13:30:00.000Z"
    );
    expect(zonedDateTimeToUtc("2026-12-31T23:30", DARWIN).toISOString()).toBe(
      "2026-12-31T14:00:00.000Z"
    );
    expect(zonedDateTimeToUtc("2026-12-31T23:30", ADELAIDE).toISOString()).toBe(
      "2026-12-31T13:00:00.000Z"
    );
  });

  it("handles SA daylight-saving days and states without daylight saving", () => {
    const adelaide = firmClock(ADELAIDE);
    // Daylight saving starts at 02:00 on 2026-10-04, so the day is 23 hours long.
    expect(adelaide.startOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-03T14:30:00.000Z");
    expect(adelaide.endOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-04T13:29:59.999Z");
    expect(zonedDateTimeToUtc("2026-10-04T01:30", ADELAIDE).toISOString()).toBe(
      "2026-10-03T16:00:00.000Z"
    );
    expect(zonedDateTimeToUtc("2026-10-04T03:30", ADELAIDE).toISOString()).toBe(
      "2026-10-03T17:00:00.000Z"
    );
    expect(() => zonedDateTimeToUtc("2026-10-04T02:30", ADELAIDE)).toThrow(
      /does not exist/i
    );
    // Daylight saving ends at 03:00 on 2026-04-05, so the day is 25 hours long.
    expect(adelaide.startOfDayUtc("2026-04-05").toISOString()).toBe("2026-04-04T13:30:00.000Z");
    expect(adelaide.endOfDayUtc("2026-04-05").toISOString()).toBe("2026-04-05T14:29:59.999Z");

    const perth = firmClock(PERTH);
    expect(perth.startOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-03T16:00:00.000Z");
    expect(perth.endOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-04T15:59:59.999Z");

    const brisbane = firmClock(BRISBANE);
    expect(brisbane.startOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-03T14:00:00.000Z");
    expect(brisbane.endOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-04T13:59:59.999Z");

    const darwin = firmClock(DARWIN);
    expect(darwin.startOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-03T14:30:00.000Z");
    expect(darwin.endOfDayUtc("2026-10-04").toISOString()).toBe("2026-10-04T14:29:59.999Z");
  });

  it("labels due dates from the firm's today", () => {
    const clock = firmClock(BRISBANE);
    expect(clock.dueLabel("2027-01-01", "2026-12-31")).toEqual({
      label: "Due tomorrow",
      tone: "soon"
    });
    expect(clock.dueLabel("2026-12-31", "2027-01-01")).toEqual({
      label: "Overdue · 31 Dec 2026",
      tone: "overdue"
    });
    expect(clock.dueLabel("2027-01-01", "2027-01-01")).toEqual({
      label: "Due today",
      tone: "today"
    });
  });
});

describe("calendar month window in the firm time zone", () => {
  let handle: DatabaseHandle;
  let firm: TestFirm;
  let owner: TestUser;

  beforeAll(async () => {
    handle = await createTestDatabase();
    firm = await createFirm(handle.db, { name: "Perth Firm", slug: "perth-firm", prefix: "WAF" });
    owner = await createMember(handle.db, firm, {
      email: "owner@perth.test",
      name: "Olivia Owner",
      role: "owner"
    });
    await updateOrganisationSettings(handle.db, owner.actor, {
      name: "Perth Firm",
      matterNumberPrefix: "WAF",
      timezone: PERTH,
      financialYearStartMonth: 7
    });
    const client = await createClientFixture(handle.db, firm, { displayName: "Perth Client" });
    const matter = await createMatterFixture(handle.db, firm, {
      clientId: client.id,
      responsibleUserId: owner.id,
      matterNumber: "WAF-2026-0001",
      title: "Perth matter"
    });

    await createCalendarEvent(handle.db, owner.actor, {
      matterId: matter.id,
      title: "New Year in Perth",
      description: null,
      eventType: "hearing",
      startsAt: new Date("2026-12-31T16:00:00.000Z"),
      endsAt: null,
      allDay: false,
      location: null,
      assignedUserId: null
    });
    await createCalendarEvent(handle.db, owner.actor, {
      matterId: matter.id,
      title: "Still December in Perth",
      description: null,
      eventType: "hearing",
      startsAt: new Date("2026-12-31T15:00:00.000Z"),
      endsAt: null,
      allDay: false,
      location: null,
      assignedUserId: null
    });
    await createDeadline(handle.db, owner.actor, {
      matterId: matter.id,
      title: "January deadline",
      category: "filing",
      dueOn: "2027-01-01",
      notes: null
    });
    await createDeadline(handle.db, owner.actor, {
      matterId: matter.id,
      title: "December deadline",
      category: "filing",
      dueOn: "2026-12-31",
      notes: null
    });
  });

  afterAll(async () => {
    await handle.close();
  });

  it("filters events and deadlines by the firm-local month window", async () => {
    const window = firmClock(PERTH).monthWindow("2027-01");
    const calendar = await listCalendar(handle.db, owner.actor, {
      from: window.from,
      to: window.to
    });
    expect(calendar.events.map((event) => event.title)).toEqual(["New Year in Perth"]);
    expect(calendar.deadlines.map((deadline) => deadline.title)).toEqual(["January deadline"]);
  });
});
