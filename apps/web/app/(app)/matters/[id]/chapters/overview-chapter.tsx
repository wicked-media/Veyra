import Link from "next/link";
import { Landmark, Users } from "lucide-react";
import type { MatterStatus } from "@veyra/contracts";
import type { FirmClock, MatterWorkspace } from "@veyra/core";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Select } from "@veyra/ui";
import { MatterStatusBadge } from "@/components/status-badge";
import { updateMatterStatusAction } from "@/lib/actions/matters";

export function OverviewChapter({
  workspace,
  clock
}: {
  workspace: MatterWorkspace;
  clock: FirmClock;
}) {
  const { matter, client, members, parties, permissions } = workspace;

  return (
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Matter overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm leading-relaxed text-muted">
              {matter.description ?? "No description has been recorded for this matter."}
            </p>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Stage</dt>
                <dd className="mt-1 text-[13px] text-ink">{matter.stage ?? "Not set"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Opened</dt>
                <dd className="mt-1 text-[13px] text-ink">{clock.formatDate(matter.openedAt)}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Client</dt>
                <dd className="mt-1 text-[13px]">
                  <Link href={`/clients/${client.id}`} className="text-teal-600 hover:text-teal-500">
                    {client.displayName}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Client risk</dt>
                <dd className="mt-1 text-[13px] capitalize text-ink">{client.riskRating}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Matter team</CardTitle>
            <span className="text-[11px] text-faint">{members.length} members</span>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {members.map((member) => (
              <div key={member.userId} className="flex items-center justify-between gap-3 rounded-2xl border border-line/70 bg-canvas/30 px-3.5 py-2.5 transition-[transform,border-color,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-ink">{member.name}</p>
                  <p className="truncate text-[11px] text-faint">{member.email}</p>
                </div>
                <Badge tone={member.matterRole === "lead" ? "teal" : "neutral"}>
                  {member.matterRole === "lead" ? "Matter lead" : member.matterRole}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Parties</CardTitle>
            <Link href={`/matters/${matter.id}?tab=parties`} className="text-xs font-medium text-teal-600 hover:text-teal-500">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {parties.length === 0 ? (
              <p className="text-sm text-muted">No parties recorded yet.</p>
            ) : (
              parties.slice(0, 4).map((party) => (
                <div key={party.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] text-ink">{party.name}</p>
                    {party.organisation ? (
                      <p className="truncate text-[11px] text-faint">{party.organisation}</p>
                    ) : null}
                  </div>
                  <Badge tone="neutral">{party.role.replace(/_/g, " ")}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
            <MatterStatusBadge status={matter.status} />
          </CardHeader>
          <CardContent>
            {permissions.canUpdate ? (
              <form action={updateMatterStatusAction} className="space-y-3">
                <input type="hidden" name="matterId" value={matter.id} />
                <label htmlFor="matter-status-update" className="sr-only">
                  Matter status
                </label>
                <Select
                  id="matter-status-update"
                  name="matterStatus"
                  defaultValue={matter.status}
                  className="h-9 text-xs"
                >
                  {(["open", "on_hold", "closed", "archived"] as MatterStatus[]).map((status) => (
                    <option key={status} value={status}>
                      {status === "on_hold" ? "On hold" : status.replace(/^\w/, (c) => c.toUpperCase())}
                    </option>
                  ))}
                </Select>
                <Button type="submit" variant="secondary" size="sm" className="w-full">
                  Update status
                </Button>
              </form>
            ) : (
              <p className="text-xs text-muted">Your role cannot change matter status.</p>
            )}
            <p className="mt-3 text-[10.5px] leading-relaxed text-faint">
              Closing a matter records the date and writes an audit event. Reopening requires the
              reopen permission.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Access &amp; confidentiality</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-muted">
            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 size-3.5 shrink-0 text-teal-600" aria-hidden />
              <p>
                {matter.restricted
                  ? "Restricted: only members of this matter team can see it."
                  : "Firm-wide visibility, subject to role permissions."}
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <Landmark className="mt-0.5 size-3.5 shrink-0 text-teal-600" aria-hidden />
              <p>Ethical walls override team membership and are enforced on every read and write.</p>
            </div>
            {permissions.canManageAccess ? (
              <p className="rounded-md border border-dashed border-line px-2.5 py-2 text-[10.5px] text-faint">
                Team and wall management UI arrives in Stage 2; the controls are already enforced
                server-side.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Key dates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Opened</span>
              <span className="font-medium text-ink">{clock.formatDate(matter.openedAt)}</span>
            </div>
            {matter.closedAt ? (
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-muted">Closed</span>
                <span className="font-medium text-ink">{clock.formatDate(matter.closedAt)}</span>
              </div>
            ) : null}
            <div className="mt-3 rounded-lg border border-dashed border-line px-3 py-2.5 text-[10.5px] leading-relaxed text-faint">
              Court and limitation dates are recorded in the matter calendar. They remain
              unverified until a qualified person confirms the source date.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
