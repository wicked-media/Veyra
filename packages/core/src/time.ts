import { validation } from "./errors";

/**
 * The single firm-timezone module. Every date-only value is a calendar date
 * (no timezone); every timestamp is an instant formatted in the firm's
 * configured IANA time zone. Never hard-code a zone or use the server clock.
 */

export interface FirmMonthWindow {
  month: string;
  from: string;
  to: string;
  label: string;
  previous: string;
  next: string;
}

export interface DueLabel {
  label: string;
  tone: "overdue" | "today" | "soon" | "later" | "none";
}

export interface FirmClock {
  readonly timeZone: string;
  todayIsoDate(now?: Date): string;
  isoDate(date?: Date): string;
  year(date?: Date): number;
  formatDate(value: string | Date | null | undefined): string;
  formatDateTime(value: string | Date | null | undefined): string;
  formatLongDate(date?: Date): string;
  greeting(date?: Date): string;
  formatRelative(value: string | Date): string;
  dueLabel(dueOn: string | null, todayIso?: string): DueLabel;
  monthWindow(month?: string | null, now?: Date): FirmMonthWindow;
  zonedDateTimeToUtc(value: string): Date;
  startOfDayUtc(isoDate: string): Date;
  endOfDayUtc(isoDate: string): Date;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-AU", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function resolveTimeZone(timeZone: string): string {
  return isValidTimeZone(timeZone) ? timeZone : "UTC";
}

function formatDateOnly(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(date);
}

function formatDateInZone(value: string | Date | null | undefined, timeZone: string): string {
  if (!value) return "—";
  if (typeof value === "string" && DATE_ONLY.test(value)) return formatDateOnly(value);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone
  }).format(date);
}

function formatDateTimeInZone(value: string | Date | null | undefined, timeZone: string): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone
  }).format(date);
}

function formatLongDateInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone
  }).format(date);
}

function greetingInZone(date: Date, timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-AU", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone
    }).format(date)
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatRelativeInZone(value: string | Date, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDateInZone(date, timeZone);
}

function dueLabelInZone(
  dueOn: string | null,
  todayIso: string,
  timeZone: string
): DueLabel {
  if (!dueOn) return { label: "No due date", tone: "none" };

  const due = Date.parse(`${dueOn}T00:00:00Z`);
  const today = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(due) || Number.isNaN(today)) {
    return { label: formatDateInZone(dueOn, timeZone), tone: "later" };
  }

  const days = Math.round((due - today) / 86_400_000);
  if (days < 0) return { label: `Overdue · ${formatDateInZone(dueOn, timeZone)}`, tone: "overdue" };
  if (days === 0) return { label: "Due today", tone: "today" };
  if (days === 1) return { label: "Due tomorrow", tone: "soon" };
  if (days <= 7) return { label: `Due in ${days} days`, tone: "soon" };
  return { label: `Due ${formatDateInZone(dueOn, timeZone)}`, tone: "later" };
}

function datePartsInTimeZone(
  date: Date,
  timeZone: string
): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return { year: read("year"), month: read("month"), day: read("day") };
}

function monthKey(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function nextCalendarDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) throw validation("Enter a valid date");
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return date.toISOString().slice(0, 10);
}

/**
 * Converts a browser `datetime-local` value in a firm's IANA time zone into a
 * UTC instant. `new Date("2026-11-06T09:00")` would use the server's time zone,
 * which is wrong for an Australian firm running in a container.
 */
export function zonedDateTimeToUtc(value: string, timeZone: string): Date {
  const zone = resolveTimeZone(timeZone);
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw validation("Enter a valid date and time");
  const [, year, month, day, hour, minute] = match;
  const components = {
    year: Number(year),
    month: Number(month),
    day: Number(day),
    hour: Number(hour),
    minute: Number(minute)
  };

  const wallClockAsUtc = Date.UTC(
    components.year,
    components.month - 1,
    components.day,
    components.hour,
    components.minute
  );

  let candidate = new Date(wallClockAsUtc);
  for (let pass = 0; pass < 2; pass += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(candidate);
    const read = (type: Intl.DateTimeFormatPartTypes): number =>
      Number(parts.find((part) => part.type === type)?.value ?? "0");
    const representedAsUtc = Date.UTC(
      read("year"),
      read("month") - 1,
      read("day"),
      read("hour") === 24 ? 0 : read("hour"),
      read("minute")
    );
    const offset = representedAsUtc - candidate.getTime();
    candidate = new Date(wallClockAsUtc - offset);
  }

  const check = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(candidate);
  const readCheck = (type: Intl.DateTimeFormatPartTypes): string =>
    check.find((part) => part.type === type)?.value ?? "";
  const expected = {
    year: String(components.year).padStart(4, "0"),
    month: String(components.month).padStart(2, "0"),
    day: String(components.day).padStart(2, "0"),
    hour: String(components.hour).padStart(2, "0"),
    minute: String(components.minute).padStart(2, "0")
  };
  const actual = {
    year: readCheck("year"),
    month: readCheck("month"),
    day: readCheck("day"),
    hour: readCheck("hour") === "24" ? "00" : readCheck("hour"),
    minute: readCheck("minute")
  };
  if (
    expected.year !== actual.year ||
    expected.month !== actual.month ||
    expected.day !== actual.day ||
    expected.hour !== actual.hour ||
    expected.minute !== actual.minute
  ) {
    throw validation("That local time does not exist in the firm's time zone");
  }

  return candidate;
}

export function isoDateInTimeZone(date: Date, timeZone: string): string {
  const zone = resolveTimeZone(timeZone);
  const { year, month, day } = datePartsInTimeZone(date, zone);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function yearInTimeZone(date: Date, timeZone: string): number {
  return datePartsInTimeZone(date, resolveTimeZone(timeZone)).year;
}

/** First instant of a firm-local calendar day. */
export function startOfDayUtc(isoDate: string, timeZone: string): Date {
  if (!DATE_ONLY.test(isoDate)) throw validation("Enter a valid date");
  return zonedDateTimeToUtc(`${isoDate}T00:00`, timeZone);
}

/** Last instant of a firm-local calendar day. Handles 23 and 25 hour DST days. */
export function endOfDayUtc(isoDate: string, timeZone: string): Date {
  if (!DATE_ONLY.test(isoDate)) throw validation("Enter a valid date");
  const nextStart = startOfDayUtc(nextCalendarDate(isoDate), timeZone);
  return new Date(nextStart.getTime() - 1);
}

/** Month window in the firm's time zone, with firm-local date boundaries. */
export function firmMonthWindow(
  month: string | undefined | null,
  timeZone: string,
  now: Date = new Date()
): FirmMonthWindow {
  const zone = resolveTimeZone(timeZone);
  const current = datePartsInTimeZone(now, zone);
  const selected =
    typeof month === "string" && MONTH_KEY.test(month) ? month : monthKey(current.year, current.month);
  const [selectedYear, selectedMonth] = selected.split("-").map(Number);
  const year = selectedYear ?? current.year;
  const monthNumber = selectedMonth ?? current.month;

  const from = `${monthKey(year, monthNumber)}-01`;
  const to = `${monthKey(year, monthNumber)}-${String(lastDayOfMonth(year, monthNumber)).padStart(2, "0")}`;
  const previous = shiftMonth(year, monthNumber, -1);
  const next = shiftMonth(year, monthNumber, 1);
  const label = new Intl.DateTimeFormat("en-AU", {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));

  return {
    month: monthKey(year, monthNumber),
    from,
    to,
    label,
    previous: monthKey(previous.year, previous.month),
    next: monthKey(next.year, next.month)
  };
}

export function firmClock(timeZone: string): FirmClock {
  const zone = resolveTimeZone(timeZone);
  return {
    timeZone: zone,
    todayIsoDate: (now = new Date()) => isoDateInTimeZone(now, zone),
    isoDate: (date = new Date()) => isoDateInTimeZone(date, zone),
    year: (date = new Date()) => yearInTimeZone(date, zone),
    formatDate: (value) => formatDateInZone(value, zone),
    formatDateTime: (value) => formatDateTimeInZone(value, zone),
    formatLongDate: (date = new Date()) => formatLongDateInZone(date, zone),
    greeting: (date = new Date()) => greetingInZone(date, zone),
    formatRelative: (value) => formatRelativeInZone(value, zone),
    dueLabel: (dueOn, todayIso) =>
      dueLabelInZone(dueOn, todayIso ?? isoDateInTimeZone(new Date(), zone), zone),
    monthWindow: (month, now = new Date()) => firmMonthWindow(month, zone, now),
    zonedDateTimeToUtc: (value) => zonedDateTimeToUtc(value, zone),
    startOfDayUtc: (value) => startOfDayUtc(value, zone),
    endOfDayUtc: (value) => endOfDayUtc(value, zone)
  };
}
