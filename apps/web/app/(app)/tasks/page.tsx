import type { Metadata } from "next";
import Link from "next/link";
import { CheckSquare } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  Select
} from "@veyra/ui";
import { listMatters, listMembers, listTasks } from "@veyra/core";
import { getDb } from "@/lib/db";
import { getFirmClock } from "@/lib/firm-clock";
import { requireAppSession } from "@/lib/session";
import { AccessDenied } from "@/components/access-denied";
import { TaskForm } from "@/components/forms/task-form";
import { TaskCompleteForm } from "@/components/task-complete-form";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/status-badge";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; mine?: string; error?: string }>;
}) {
  const session = await requireAppSession();
  if (!session.actor.permissions.includes("task:read")) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Workspace" title="Tasks" />
        <AccessDenied description="Task lists are not part of your role. Matter leads can still assign you work; ask an administrator if you need access." />
      </div>
    );
  }

  const query = await searchParams;
  const db = await getDb();
  const clock = await getFirmClock();
  const statusOptions = ["open", "todo", "in_progress", "done", "all"] as const;
  const status = statusOptions.includes((query.status ?? "open") as (typeof statusOptions)[number])
    ? ((query.status ?? "open") as (typeof statusOptions)[number])
    : "open";
  const mine = query.mine === "true";

  const [tasks, members, matters] = await Promise.all([
    listTasks(db, session.actor, { status, mine, limit: 100 }),
    listMembers(db, session.actor),
    listMatters(db, session.actor, { status: "open", limit: 100 })
  ]);

  const canCreate = session.actor.permissions.includes("task:create");
  const today = clock.todayIsoDate();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Tasks"
        description="Deadlines and work items across every matter you are allowed to see."
      />

      {query.error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
        >
          {query.error}
        </div>
      ) : null}

      <div className="space-y-5">
        <Card className="p-4">
          <form method="get" action="/tasks" className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <label htmlFor="task-status-filter" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                Status
              </label>
              <Select id="task-status-filter" name="status" defaultValue={status}>
                <option value="open">Open (to do + in progress)</option>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
                <option value="all">All</option>
              </Select>
            </div>
            <div className="pb-1">
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  name="mine"
                  value="true"
                  defaultChecked={mine}
                  className="size-4 rounded border-line accent-teal-500"
                />
                Assigned to me
              </label>
            </div>
            <Button type="submit" variant="secondary">
              Filter
            </Button>
            <Link href="/tasks" className="pb-2.5 text-xs text-muted hover:text-ink">
              Clear
            </Link>
          </form>
        </Card>

        {tasks.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="size-5" aria-hidden />}
            title="No tasks match"
            description="Tasks carry the same access rules as their matter. A task on a restricted or walled matter will never appear outside that matter's team."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th className="hidden xl:table-cell">Matter</th>
                    <th className="hidden 2xl:table-cell">Assigned</th>
                    <th className="hidden sm:table-cell">Due</th>
                    <th className="hidden xl:table-cell">Priority</th>
                    <th className="hidden sm:table-cell">Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => {
                    const due = clock.dueLabel(task.dueOn, today);
                    const dueClass =
                      due.tone === "overdue"
                        ? "font-medium text-danger"
                        : due.tone === "today"
                          ? "font-medium text-warning"
                          : "text-muted";
                    const matterLink = task.matterId ? (
                      <Link
                        href={`/matters/${task.matterId}?tab=tasks`}
                        className="block truncate text-[11.5px] text-teal-600 hover:text-teal-500"
                      >
                        {task.matterNumber} · {task.matterTitle}
                      </Link>
                    ) : (
                      <span className="text-[11.5px] text-faint">Firm-level</span>
                    );
                    return (
                      <tr key={task.id}>
                        <td className="w-full max-w-0">
                          <p className="truncate text-[12.5px] font-medium text-ink">{task.title}</p>
                          <div className="mt-0.5 xl:hidden">{matterLink}</div>
                          <p className={`mt-0.5 text-[11px] sm:hidden ${dueClass}`}>{due.label}</p>
                        </td>
                        <td className="hidden max-w-48 xl:table-cell">{matterLink}</td>
                        <td className="hidden text-[11.5px] text-muted 2xl:table-cell">
                          {task.assigneeName ?? "Unassigned"}
                        </td>
                        <td className="hidden whitespace-nowrap sm:table-cell">
                          <span className={`text-[11.5px] ${dueClass}`}>{due.label}</span>
                        </td>
                        <td className="hidden xl:table-cell">
                          <TaskPriorityBadge priority={task.priority} />
                        </td>
                        <td className="hidden sm:table-cell">
                          <TaskStatusBadge status={task.status} />
                        </td>
                        <td className="text-right">
                          <TaskCompleteForm taskId={task.id} status={task.status} redirectTo="/tasks" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {canCreate ? (
            <Card>
              <CardHeader>
                <CardTitle>Create a task</CardTitle>
              </CardHeader>
              <CardContent>
                <TaskForm
                  members={members
                    .filter((member) => member.status === "active")
                    .map((member) => ({ userId: member.userId, name: member.name }))}
                  matters={matters.map((matter) => ({
                    id: matter.id,
                    matterNumber: matter.matterNumber,
                    title: matter.title
                  }))}
                />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>How task access works</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[11.5px] leading-relaxed text-muted">
              <p>Tasks inherit the visibility of their matter.</p>
              <p>
                Firm-level tasks, with no matter attached, are visible to everyone with task access.
              </p>
              <div className="flex items-center gap-2 rounded-md border border-line bg-canvas/60 px-2.5 py-2">
                <Badge tone="amber">Important</Badge>
                <span>Ethical walls also hide associated tasks and activity.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
