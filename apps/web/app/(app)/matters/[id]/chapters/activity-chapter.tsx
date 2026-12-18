import type { FirmClock, MatterActivityItem } from "@veyra/core";
import { Card, CardContent, CardHeader, CardTitle } from "@veyra/ui";
import { humaniseAction } from "@/lib/format";

export function ActivityChapter({
  activity,
  clock
}: {
  activity: MatterActivityItem[];
  clock: FirmClock;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity timeline</CardTitle>
        <span className="text-[11px] text-faint">Append-only audit history</span>
      </CardHeader>
      <CardContent>
        {activity.length === 0 ? (
          <p className="text-sm text-muted">No activity has been recorded for this matter yet.</p>
        ) : (
          <ol className="space-y-4">
            {activity.map((event) => (
              <li key={event.id} className="flex gap-3">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-teal-500" aria-hidden />
                <div>
                  <p className="text-[12.5px] font-medium text-ink">{humaniseAction(event.action)}</p>
                  <p className="text-[11px] text-faint">
                    {event.actorName ?? "System"} · {clock.formatDateTime(event.createdAt)} ·{" "}
                    {clock.formatRelative(event.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
