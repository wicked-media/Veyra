"use client";

import { useActionState } from "react";
import { MATTER_ROLES, ROLE_LABELS, type MatterRole, type Role } from "@veyra/contracts";
import { Badge, Button, Field, Select, Textarea } from "@veyra/ui";
import {
  addMatterMemberAction,
  applyMatterWallAction,
  removeMatterMemberAction,
  removeMatterWallAction
} from "@/lib/actions/matters";
import { emptyActionState } from "@/lib/action-state";

export interface MatterTeamMemberView {
  userId: string;
  name: string;
  email: string;
  matterRole: MatterRole;
}

export interface FirmMemberChoice {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

export interface EthicalWallView {
  id: string;
  name: string;
  email: string;
  reason: string | null;
  appliedOn: string;
}

const MATTER_ROLE_LABELS: Record<MatterRole, string> = {
  lead: "Matter lead",
  member: "Member",
  viewer: "Viewer"
};

function memberOptionLabel(member: FirmMemberChoice): string {
  return `${member.name} — ${ROLE_LABELS[member.role]}`;
}

function RemoveMemberForm({
  matterId,
  userId,
  name
}: {
  matterId: string;
  userId: string;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(removeMatterMemberAction, emptyActionState);

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="matterId" value={matterId} />
      <input type="hidden" name="userId" value={userId} />
      <Button
        type="submit"
        size="sm"
        variant="ghost"
        className="text-danger hover:bg-danger/10 hover:text-danger"
        disabled={pending}
        aria-label={`Remove ${name} from the matter team`}
      >
        {pending ? "Removing…" : "Remove"}
      </Button>
      {state.error ? (
        <p role="alert" className="max-w-48 text-right text-[10.5px] leading-snug text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function MatterTeamManager({
  matterId,
  members,
  firmMembers,
  currentUserId,
  responsibleUserId,
  walledUserIds,
  restricted,
  canManage
}: {
  matterId: string;
  members: MatterTeamMemberView[];
  firmMembers: FirmMemberChoice[];
  currentUserId: string;
  responsibleUserId: string;
  walledUserIds: string[];
  restricted: boolean;
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(addMatterMemberAction, emptyActionState);
  const teamIds = new Set(members.map((member) => member.userId));
  const walled = new Set(walledUserIds);
  const addableMembers = canManage
    ? firmMembers.filter((member) => !teamIds.has(member.userId))
    : [];

  return (
    <div className="space-y-3">
      {members.length === 0 ? (
        <p className="text-sm text-muted">No one is recorded on this matter team.</p>
      ) : (
        <ul aria-label="Matter team members" className="space-y-2.5">
          {members.map((member) => {
            const locked = member.userId === responsibleUserId || member.userId === currentUserId;
            return (
              <li
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 bg-canvas/30 px-3.5 py-2.5 transition-[transform,border-color,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface"
              >
                <div className="min-w-0 flex-1 basis-44">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-ink">
                    <span className="truncate">{member.name}</span>
                    {member.userId === currentUserId ? (
                      <span className="text-[9.5px] uppercase tracking-wider text-faint">You</span>
                    ) : null}
                  </p>
                  <p className="truncate text-[11px] text-faint">{member.email}</p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {canManage && walled.has(member.userId) ? <Badge tone="red">Walled</Badge> : null}
                  <Badge tone={member.matterRole === "lead" ? "teal" : "neutral"}>
                    {MATTER_ROLE_LABELS[member.matterRole]}
                  </Badge>
                  {canManage && !locked ? (
                    <RemoveMemberForm
                      matterId={matterId}
                      userId={member.userId}
                      name={member.name}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canManage ? (
        <div className="space-y-3 border-t border-line pt-4">
          <p className="text-[10.5px] leading-relaxed text-faint">
            {restricted
              ? "Restricted matter: removing a member removes their access. The responsible practitioner and you cannot be removed here."
              : "Firm-wide matter: removing a member removes them from the team, but all firm members can still see the matter. The responsible practitioner and you cannot be removed here."}
          </p>
          {addableMembers.length > 0 ? (
            <form action={formAction} className="space-y-3">
              <input type="hidden" name="matterId" value={matterId} />
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                Add to team
              </p>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
                <Field
                  label="Team member"
                  htmlFor={`add-team-member-${matterId}`}
                  error={state.fieldErrors?.userId?.[0]}
                >
                  <Select
                    id={`add-team-member-${matterId}`}
                    name="userId"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Choose a firm member
                    </option>
                    {addableMembers.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {memberOptionLabel(member)}
                        {walled.has(member.userId) ? " (ethically walled)" : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Matter role"
                  htmlFor={`add-team-role-${matterId}`}
                  error={state.fieldErrors?.role?.[0]}
                >
                  <Select
                    id={`add-team-role-${matterId}`}
                    name="role"
                    defaultValue="member"
                  >
                    {MATTER_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {MATTER_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              {state.error ? (
                <p role="alert" className="text-xs font-medium text-danger">
                  {state.error}
                </p>
              ) : null}
              {state.success ? (
                <p role="status" className="text-xs font-medium text-positive">
                  {state.success}
                </p>
              ) : null}
              <Button type="submit" size="sm" variant="secondary" disabled={pending}>
                {pending ? "Adding…" : "Add to team"}
              </Button>
            </form>
          ) : (
            <p className="text-xs text-muted">All active firm members are already on this matter team.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function RemoveWallForm({
  matterId,
  wallId,
  name
}: {
  matterId: string;
  wallId: string;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(removeMatterWallAction, emptyActionState);

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="matterId" value={matterId} />
      <input type="hidden" name="wallId" value={wallId} />
      <Button
        type="submit"
        size="sm"
        variant="ghost"
        className="text-danger hover:bg-danger/10 hover:text-danger"
        disabled={pending}
        aria-label={`Remove ethical wall for ${name}`}
      >
        {pending ? "Removing…" : "Remove wall"}
      </Button>
      {state.error ? (
        <p role="alert" className="max-w-48 text-right text-[10.5px] leading-snug text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function EthicalWallsManager({
  matterId,
  walls,
  candidates,
  canManage
}: {
  matterId: string;
  walls: EthicalWallView[];
  candidates: FirmMemberChoice[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(applyMatterWallAction, emptyActionState);

  if (!canManage) {
    return (
      <p className="text-xs leading-relaxed text-muted">
        Only owners, administrators and principals can view or change ethical walls.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {walls.length === 0 ? (
        <p className="text-sm text-muted">No ethical walls are active on this matter.</p>
      ) : (
        <ul aria-label="Active ethical walls" className="space-y-2.5">
          {walls.map((wall) => (
            <li
              key={wall.id}
              className="rounded-2xl border border-danger/20 bg-danger/[0.04] px-3.5 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate text-[12.5px] font-medium text-ink">{wall.name}</p>
                  <p className="truncate text-[11px] text-faint">{wall.email}</p>
                  <p className="mt-1.5 break-words text-[11.5px] leading-relaxed text-muted">
                    {wall.reason ?? "No reason recorded."}
                  </p>
                  <p className="mt-1 text-[10.5px] text-faint">Applied {wall.appliedOn}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <Badge tone="red">Denies access</Badge>
                  <RemoveWallForm matterId={matterId} wallId={wall.id} name={wall.name} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-line pt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
          Apply an ethical wall
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          A wall denies all access, including for owners and administrators. It overrides team
          membership until removed. You cannot wall yourself.
        </p>
        {candidates.length > 0 ? (
          <form action={formAction} className="mt-3 space-y-3">
            <input type="hidden" name="matterId" value={matterId} />
            <Field
              label="Person to wall"
              htmlFor={`wall-member-${matterId}`}
              error={state.fieldErrors?.userId?.[0]}
            >
              <Select id={`wall-member-${matterId}`} name="userId" required defaultValue="">
                <option value="" disabled>
                  Choose a firm member
                </option>
                {candidates.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {memberOptionLabel(member)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Reason for wall"
              htmlFor={`wall-reason-${matterId}`}
              error={state.fieldErrors?.reason?.[0]}
              hint="Required. Record the conflict or confidentiality basis."
            >
              <Textarea
                id={`wall-reason-${matterId}`}
                name="reason"
                required
                maxLength={500}
                placeholder="e.g. Conflict screen — family connection to the opposing party"
              />
            </Field>
            {state.error ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {state.error}
              </p>
            ) : null}
            {state.success ? (
              <p role="status" className="text-xs font-medium text-positive">
                {state.success}
              </p>
            ) : null}
            <Button type="submit" size="sm" variant="danger" disabled={pending}>
              {pending ? "Applying…" : "Apply ethical wall"}
            </Button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-muted">No other firm members are available to wall.</p>
        )}
      </div>
    </div>
  );
}
