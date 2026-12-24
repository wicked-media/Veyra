import type { CalendarData } from "@veyra/core";
import type { MatterChapterData } from "@/lib/matter-workspace";
import { CalendarSection } from "@/components/calendar/calendar-section";

export function CalendarChapter({
  matterId,
  calendar,
  eligibleMembers,
  canCreateCalendar,
  canUpdateCalendar
}: {
  matterId: string;
  calendar: CalendarData;
  eligibleMembers: MatterChapterData["eligibleMembers"];
  canCreateCalendar: boolean;
  canUpdateCalendar: boolean;
}) {
  return (
    <CalendarSection
      events={calendar.events}
      deadlines={calendar.deadlines}
      matters={[]}
      members={eligibleMembers}
      returnTo={`/matters/${matterId}?tab=calendar`}
      fixedMatterId={matterId}
      canCreate={canCreateCalendar}
      canUpdate={canUpdateCalendar}
    />
  );
}
