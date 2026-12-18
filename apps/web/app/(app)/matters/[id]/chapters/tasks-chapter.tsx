import type { TaskSummary } from "@veyra/contracts";
import type { FirmClock } from "@veyra/core";
import { Card, CardContent, CardHeader, CardTitle } from "@veyra/ui";
import type { MatterChapterData } from "@/lib/matter-workspace";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/status-badge";
import { TaskForm } from "@/components/forms/task-form";
import { TaskCompleteForm } from "@/components/task-complete-form";

export function TasksChapter({
  matterId,
  tasks,
  canCreateTasks,
  eligibleMembers,
  clock
}: {
  matterId: string;
  tasks: TaskSummary[];
  canCreateTasks: boolean;
  eligibleMembers: MatterChapterData["eligibleMembers"];
  clock: FirmClock;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Matter tasks</CardTitle>
          <span className="text-[11px] text-faint">{tasks.length} tasks</span>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {tasks.length === 0 ? (
            <p className="py-4 text-sm text-muted">No tasks have been created for this matter.</p>
          ) : (
            tasks.map((task) => {
              const due = clock.dueLabel(task.dueOn);
              return (
                <div key={task.id} className="rounded-lg border border-line px-3.5 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-[13px] font-medium text-ink">{task.title}</p>
                    <div className="flex items-center gap-1.5">
                      <TaskPriorityBadge priority={task.priority} />
                      <TaskStatusBadge status={task.status} />
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-faint">
                      {task.assigneeName ?? "Unassigned"}
                      <span aria-hidden> · </span>
                      <span className={due.tone === "overdue" ? "font-medium text-danger" : ""}>
                        {due.label}
                      </span>
                    </p>
                    <TaskCompleteForm
                      taskId={task.id}
                      status={task.status}
                      redirectTo={`/matters/${matterId}?tab=tasks`}
                    />
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {canCreateTasks ? (
        <Card>
          <CardHeader>
            <CardTitle>Add a task</CardTitle>
          </CardHeader>
          <CardContent>
            <TaskForm members={eligibleMembers} matterId={matterId} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
