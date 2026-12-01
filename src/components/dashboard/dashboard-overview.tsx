"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowUpRight, CalendarClock, Check, CircleCheckBig, Clock3, Inbox, ListChecks, Play, TriangleAlert } from "lucide-react";

import { ProjectAvatar } from "@/components/layout/project-avatar";
import { CategoryBadge, PriorityIcon, StatusIcon } from "@/components/tasks/task-icons";
import { Button } from "@/components/ui/button";
import { setDashboardTaskStatus } from "@/hooks/use-my-dashboard";
import { addDays, describeDue, formatHours, formatTaskId } from "@/lib/board";
import { findCategory, PRIORITY_META, STATUS_META } from "@/lib/constants";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { sameFilter, type NextTask, type TaskFilter, type TaskStats } from "./dashboard-model";
import { closeWithUndo } from "./dashboard-tasks";

// ─── Contadores ──────────────────────────────────────────────────────────────

export function StatTiles({
  stats,
  filter,
  onFilter,
}: {
  stats: TaskStats;
  filter: TaskFilter;
  onFilter: (filter: TaskFilter) => void;
}) {
  const overdue = stats.overdue.length;
  const tiles: { filter: TaskFilter; label: string; value: number; hint: string; icon: ReactNode; warn?: boolean }[] = [
    {
      filter: { kind: "all" },
      label: "Abiertas",
      value: stats.open.length,
      hint:
        stats.pendingHours > 0 ? `${formatHours(stats.pendingHours)} h por delante` : "Asignadas a ti",
      icon: <Inbox aria-hidden />,
    },
    {
      filter: { kind: "overdue" },
      label: "Vencidas",
      value: overdue,
      hint: overdue > 0 ? "Necesitan tu atención" : "Todo al día",
      icon: <TriangleAlert aria-hidden />,
      warn: overdue > 0,
    },
    {
      filter: { kind: "week" },
      label: "Esta semana",
      value: stats.week.length,
      hint: "Vencen en 7 días",
      icon: <CalendarClock aria-hidden />,
    },
    {
      filter: { kind: "done" },
      label: "Cerradas",
      value: stats.doneRecently.length,
      hint: "En los últimos 7 días",
      icon: <CircleCheckBig aria-hidden />,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" role="group" aria-label="Resumen de tus tareas">
      {tiles.map((tile) => {
        const active = sameFilter(filter, tile.filter);
        return (
          <button
            key={tile.label}
            type="button"
            aria-pressed={active}
            onClick={() => onFilter(active && tile.filter.kind !== "all" ? { kind: "all" } : tile.filter)}
            className={cn(
              "group/tile rounded-lg border bg-card px-3.5 py-3 text-left transition-colors duration-150 outline-none",
              "hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50",
              active && "border-primary/50 bg-accent/40",
            )}
          >
            <span
              className={cn(
                "flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5",
                tile.warn && "[&_svg]:text-warning",
                active && !tile.warn && "[&_svg]:text-primary",
              )}
            >
              {tile.icon}
              {tile.label}
            </span>
            <span
              className={cn(
                "mt-1.5 block text-xl font-medium tracking-tight tabular-nums",
                tile.warn && "text-warning",
              )}
            >
              {tile.value}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{tile.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Tu semana ───────────────────────────────────────────────────────────────

const weekdayFormat = new Intl.DateTimeFormat("es-ES", { weekday: "short" });

export function WeekStrip({
  stats,
  today,
  projects,
  filter,
  onFilter,
}: {
  stats: TaskStats;
  today: string;
  projects: Map<string, ProjectSummary>;
  filter: TaskFilter;
  onFilter: (filter: TaskFilter) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  return (
    <section aria-labelledby="my-week" className="rounded-lg border bg-card p-3">
      <div className="mb-2.5 flex items-baseline justify-between gap-3 px-0.5">
        <h2 id="my-week" className="text-[13px] font-medium">
          Tu semana
        </h2>
        <span className="text-xs text-muted-foreground">Pulsa un día para ver lo que vence</span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((date) => {
          const due = stats.open.filter((task) => task.dueDate === date);
          const [year, month, day] = date.split("-").map(Number);
          const weekday = weekdayFormat.format(new Date(year, month - 1, day)).replace(".", "");
          const isToday = date === today;
          const active = filter.kind === "day" && filter.date === date;
          return (
            <button
              key={date}
              type="button"
              aria-pressed={active}
              aria-label={`${isToday ? "Hoy" : weekday} ${day}: ${due.length} ${due.length === 1 ? "tarea" : "tareas"}`}
              onClick={() => onFilter(active ? { kind: "all" } : { kind: "day", date })}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-md border border-transparent py-2 transition-colors duration-150 outline-none",
                "hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50",
                active && "border-primary/50 bg-accent/50",
              )}
            >
              <span className={cn("text-[11px] capitalize", isToday ? "font-medium text-primary" : "text-muted-foreground")}>
                {isToday ? "Hoy" : weekday}
              </span>
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-[13px] font-medium tabular-nums",
                  isToday && "bg-primary text-primary-foreground",
                  !isToday && due.length === 0 && "text-muted-foreground",
                )}
              >
                {day}
              </span>
              <span className="flex h-1.5 items-center gap-0.5" aria-hidden>
                {due.slice(0, 3).map((task) => (
                  <span
                    key={`${task.projectId}/${task.id}`}
                    className="size-1.5 rounded-full"
                    style={{
                      backgroundColor: findCategory(projects.get(task.projectId)?.categories ?? [], task.category).color,
                    }}
                  />
                ))}
                {due.length > 3 && <span className="text-[9px] leading-none text-muted-foreground">+</span>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ─── Lo siguiente ────────────────────────────────────────────────────────────

export function NextTaskCard({
  next,
  project,
  uid,
}: {
  next: NextTask;
  project: ProjectSummary | undefined;
  uid: string;
}) {
  const router = useRouter();
  const { task } = next;
  const category = findCategory(project?.categories ?? [], task.category);
  const due = describeDue(task);
  const subtasksDone = task.subtasks.filter((subtask) => subtask.done).length;
  const estimate = task.estimatedHours ?? 0;
  const ratio = estimate > 0 ? Math.min(1, task.loggedHours / estimate) : 0;
  const over = estimate > 0 && task.loggedHours > estimate;
  const href = `/projects/${task.projectId}/board?tarea=${task.id}`;

  return (
    <section aria-labelledby="next-task" className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 text-xs whitespace-nowrap">
        <span id="next-task" className="font-medium text-foreground">
          Lo siguiente
        </span>
        <span className="text-muted-foreground/50">·</span>
        <span className={cn("truncate", next.tone === "warning" ? "text-warning" : "text-muted-foreground")}>
          {next.reason}
        </span>
        {project && (
          <span
            className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5 text-muted-foreground sm:max-w-[45%] sm:shrink"
            title={project.name}
          >
            <ProjectAvatar
              projectKey={project.key}
              projectId={project.id}
              logo={project.logo}
              className="size-4 rounded text-[9px]"
            />
            <span className="hidden truncate sm:inline">{project.name}</span>
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => router.push(href)}
        className="mt-3 flex w-full items-start gap-2.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <StatusIcon status={task.status} className="mt-0.5" />
        <span className="min-w-0">
          <span className="font-mono text-[11px] text-muted-foreground">{formatTaskId(project?.key ?? "?", task.number)}</span>
          <span className="block text-[15px] leading-snug font-medium text-pretty hover:underline hover:underline-offset-4">
            {task.title}
          </span>
        </span>
      </button>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-6 text-xs text-muted-foreground">
        <CategoryBadge category={category} />
        <span className="flex items-center gap-1.5">
          <StatusIcon status={task.status} className="size-3" />
          {STATUS_META[task.status].label}
        </span>
        {due && (
          <span className={cn("flex items-center gap-1.5", due.tone === "overdue" && "text-warning")}>
            <CalendarClock className="size-3.5" aria-hidden />
            {due.label}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <PriorityIcon priority={task.priority} />
          {PRIORITY_META[task.priority].label}
        </span>
        {task.subtasks.length > 0 && (
          <span className="flex items-center gap-1.5 tabular-nums">
            <ListChecks className="size-3.5" aria-hidden />
            {subtasksDone}/{task.subtasks.length}
          </span>
        )}
        {estimate > 0 && (
          <span className="flex items-center gap-2 tabular-nums">
            <Clock3 className="size-3.5" aria-hidden />
            <span className={cn("font-mono", over && "text-warning")}>
              {formatHours(task.loggedHours)}/{formatHours(estimate)} h
            </span>
            <span className="h-1 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span
                className={cn("block h-full rounded-full", over ? "bg-warning" : "bg-primary")}
                style={{ width: `${ratio * 100}%` }}
              />
            </span>
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 pl-6">
        {task.status === "TODO" ? (
          <Button size="sm" className="gap-1.5" onClick={() => void setDashboardTaskStatus(uid, task, "IN_PROGRESS")}>
            <Play /> Empezar
          </Button>
        ) : (
          <Button size="sm" className="gap-1.5" onClick={() => void closeWithUndo(uid, task, project)}>
            <Check /> Marcar como hecha
          </Button>
        )}
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => router.push(href)}>
          Abrir <ArrowUpRight />
        </Button>
      </div>
    </section>
  );
}
