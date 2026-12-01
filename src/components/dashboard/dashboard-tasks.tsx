"use client";

import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, CircleCheck, ListChecks, Play, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";

import { ProjectAvatar } from "@/components/layout/project-avatar";
import { CategoryIcon, PriorityIcon, StatusIcon } from "@/components/tasks/task-icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { setDashboardTaskStatus, type DashboardTask } from "@/hooks/use-my-dashboard";
import { describeDue, formatRelative, formatTaskId } from "@/lib/board";
import { findCategory, PRIORITY_META } from "@/lib/constants";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { TaskFilter, TaskGroup } from "./dashboard-model";

/** Cierra una tarea con "Deshacer" en el aviso. */
export async function closeWithUndo(uid: string, task: DashboardTask, project: ProjectSummary | undefined) {
  const ok = await setDashboardTaskStatus(uid, task, "DONE");
  if (!ok) return;
  toast.success(`${formatTaskId(project?.key ?? "?", task.number)} cerrada`, {
    description: task.title,
    duration: 8000,
    action: {
      label: "Deshacer",
      onClick: () => void setDashboardTaskStatus(uid, { ...task, status: "DONE" }, task.status),
    },
  });
}

const FILTER_LABELS: Record<TaskFilter["kind"], string> = {
  all: "Todas",
  overdue: "Vencidas",
  week: "Esta semana",
  done: "Cerradas",
  day: "Un día",
};

export function MyTasks({
  loaded,
  groups,
  filter,
  onClearFilter,
  projects,
  uid,
  hasOpen,
}: {
  loaded: boolean;
  groups: TaskGroup[];
  filter: TaskFilter;
  onClearFilter: () => void;
  projects: Map<string, ProjectSummary>;
  uid: string;
  hasOpen: boolean;
}) {
  const multiProject = projects.size > 1;
  const empty = groups.every((group) => group.tasks.length === 0);

  return (
    <section aria-labelledby="my-tasks" className="min-w-0 space-y-4">
      <div className="flex items-center gap-2">
        <h2 id="my-tasks" className="text-[13px] font-medium">
          Mis tareas
        </h2>
        {filter.kind !== "all" && (
          <button
            type="button"
            onClick={onClearFilter}
            className="flex h-6 items-center gap-1 rounded-md border bg-accent/50 pr-1.5 pl-2 text-xs text-foreground transition-colors duration-150 hover:bg-accent"
          >
            {filter.kind === "day" ? groups[0]?.title : FILTER_LABELS[filter.kind]}
            <X className="size-3 text-muted-foreground" aria-hidden />
            <span className="sr-only">Quitar filtro</span>
          </button>
        )}
      </div>

      {!loaded ? (
        <div className="space-y-2" aria-busy>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : empty ? (
        <div className="flex items-center gap-3 rounded-lg border border-dashed p-5 text-[13px] text-muted-foreground">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          {filter.kind === "all" && !hasOpen
            ? "No tienes tareas abiertas a tu nombre. Asígnate alguna desde el tablero (tecla M para ver solo las tuyas)."
            : filter.kind === "done"
              ? "Esta semana aún no has cerrado ninguna tarea."
              : "Nada por aquí. Buen trabajo."}
        </div>
      ) : (
        groups.map((group) => (
          <div key={group.id} className="space-y-1.5">
            <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              {group.id === "overdue" && <span className="size-1.5 rounded-full bg-warning" aria-hidden />}
              {group.title}
              <span className="font-mono tabular-nums">{group.tasks.length}</span>
            </h3>
            <ul className="divide-y overflow-hidden rounded-lg border bg-card">
              {group.tasks.map((task) => (
                <TaskRow
                  key={`${task.projectId}/${task.id}`}
                  task={task}
                  project={projects.get(task.projectId)}
                  showProject={multiProject}
                  uid={uid}
                />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function TaskRow({
  task,
  project,
  showProject,
  uid,
}: {
  task: DashboardTask;
  project?: ProjectSummary;
  showProject: boolean;
  uid: string;
}) {
  const router = useRouter();
  const due = task.status === "DONE" ? null : describeDue(task);
  const category = findCategory(project?.categories ?? [], task.category);
  const subtasksDone = task.subtasks.filter((subtask) => subtask.done).length;
  const href = `/projects/${task.projectId}/board?tarea=${task.id}`;

  return (
    <li className="group/row relative flex items-center transition-colors duration-150 hover:bg-accent/40 focus-within:bg-accent/40">
      <button
        type="button"
        onClick={() => router.push(href)}
        className="flex min-w-0 flex-1 items-center gap-2.5 py-2.5 pr-2 pl-3 text-left outline-none sm:gap-3"
      >
        <StatusIcon status={task.status} />
        {showProject && project && (
          <ProjectAvatar
            projectKey={project.key}
            projectId={project.id}
            logo={project.logo}
            className="hidden size-4 shrink-0 rounded text-[9px] sm:flex"
          />
        )}
        <span className="w-12 shrink-0 font-mono text-[11px] text-muted-foreground sm:w-14">
          {formatTaskId(project?.key ?? "?", task.number)}
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-[13px]",
            task.status === "DONE" && "text-muted-foreground line-through decoration-muted-foreground/50",
          )}
        >
          {task.title}
        </span>
        {task.subtasks.length > 0 && (
          <span className="hidden items-center gap-1 text-xs text-muted-foreground tabular-nums md:flex">
            <ListChecks className="size-3.5" aria-hidden />
            {subtasksDone}/{task.subtasks.length}
          </span>
        )}
        <CategoryIcon category={category} className="hidden sm:block" />
        {task.status === "DONE" && task.completedAt ? (
          <span className="shrink-0 text-xs text-muted-foreground" suppressHydrationWarning>
            {formatRelative(task.completedAt)}
          </span>
        ) : (
          due && (
            <span
              className={cn(
                "w-14 shrink-0 text-right text-xs tabular-nums",
                due.tone === "overdue" ? "text-warning" : due.tone === "soon" ? "text-foreground/85" : "text-muted-foreground",
              )}
            >
              {due.label}
            </span>
          )
        )}
        <span className="hidden sm:inline" title={`Prioridad ${PRIORITY_META[task.priority].label.toLowerCase()}`}>
          <PriorityIcon priority={task.priority} />
        </span>
      </button>

      {/* Acciones rápidas: al pasar el ratón (siempre visibles en pantallas táctiles). */}
      <div className="flex shrink-0 items-center gap-0.5 pr-2 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-focus-within/row:opacity-100 [@media(hover:none)]:opacity-100">
        {task.status === "TODO" && (
          <RowAction
            label="Empezar (pasar a En curso)"
            onClick={() => void setDashboardTaskStatus(uid, task, "IN_PROGRESS")}
            className="hidden sm:inline-flex"
          >
            <Play />
          </RowAction>
        )}
        {task.status !== "DONE" ? (
          <RowAction label="Marcar como hecha" onClick={() => void closeWithUndo(uid, task, project)}>
            <Check />
          </RowAction>
        ) : (
          <RowAction label="Reabrir (volver a En curso)" onClick={() => void setDashboardTaskStatus(uid, task, "IN_PROGRESS")}>
            <RotateCcw />
          </RowAction>
        )}
        <RowAction label="Abrir en el tablero" onClick={() => router.push(href)} className="hidden sm:inline-flex">
          <ArrowUpRight />
        </RowAction>
      </div>
    </li>
  );
}

function RowAction({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={onClick}
          className={cn("text-muted-foreground hover:text-foreground", className)}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
