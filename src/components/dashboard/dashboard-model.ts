import type { DashboardEvent, DashboardTask } from "@/hooks/use-my-dashboard";
import { addDays, daysUntilDate } from "@/lib/board";

/** Qué muestra la lista de "Mis tareas" (lo eligen los contadores y la semana). */
export type TaskFilter =
  | { kind: "all" }
  | { kind: "overdue" }
  | { kind: "week" }
  | { kind: "done" }
  | { kind: "day"; date: string };

export const ALL: TaskFilter = { kind: "all" };

export function sameFilter(a: TaskFilter, b: TaskFilter) {
  return a.kind === b.kind && (a.kind !== "day" || (b.kind === "day" && a.date === b.date));
}

const PRIORITY_RANK: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

/** Vencimiento más próximo primero; luego prioridad; luego lo último tocado. */
export function byUrgency(a: DashboardTask, b: DashboardTask) {
  return (
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export type TaskStats = {
  open: DashboardTask[];
  overdue: DashboardTask[];
  week: DashboardTask[];
  doneRecently: DashboardTask[];
  pendingHours: number;
};

export function taskStats(tasks: DashboardTask[], today: string): TaskStats {
  const open = tasks.filter((task) => task.status !== "DONE").sort(byUrgency);
  const weekEnd = addDays(today, 6);
  const since = addDays(today, -6);
  return {
    open,
    overdue: open.filter((task) => task.dueDate && task.dueDate < today),
    week: open.filter((task) => task.dueDate && task.dueDate >= today && task.dueDate <= weekEnd),
    doneRecently: tasks
      .filter((task) => task.status === "DONE" && task.completedAt && task.completedAt.slice(0, 10) >= since)
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")),
    pendingHours: open.reduce(
      (sum, task) => sum + Math.max(0, (task.estimatedHours ?? 0) - task.loggedHours),
      0,
    ),
  };
}

const dayFilterFormat = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric" });

export type TaskGroup ={ id: string; title: string; tasks: DashboardTask[] };

/** Grupos de la lista según el filtro activo. */
export function groupTasks(stats: TaskStats, filter: TaskFilter, today: string): TaskGroup[] {
  switch (filter.kind) {
    case "overdue":
      return [{ id: "overdue", title: "Vencidas", tasks: stats.overdue }];
    case "week":
      return [{ id: "week", title: "Vencen en los próximos 7 días", tasks: stats.week }];
    case "done":
      return [{ id: "done", title: "Cerradas en los últimos 7 días", tasks: stats.doneRecently }];
    case "day": {
      const [year, month, day] = filter.date.split("-").map(Number);
      const title =
        filter.date === today ? "Vencen hoy" : `Vencen el ${dayFilterFormat.format(new Date(year, month - 1, day))}`;
      return [{ id: "day", title, tasks: stats.open.filter((task) => task.dueDate === filter.date) }];
    }
    case "all": {
      const weekEnd = addDays(today, 6);
      const later = (task: DashboardTask) => !task.dueDate || task.dueDate > weekEnd;
      return [
        { id: "overdue", title: "Vencidas", tasks: stats.overdue },
        { id: "today", title: "Hoy", tasks: stats.open.filter((task) => task.dueDate === today) },
        {
          id: "week",
          title: "Esta semana",
          tasks: stats.open.filter((task) => task.dueDate && task.dueDate > today && task.dueDate <= weekEnd),
        },
        {
          id: "progress",
          title: "En curso",
          tasks: stats.open.filter((task) => later(task) && task.status !== "TODO"),
        },
        { id: "todo", title: "Por hacer", tasks: stats.open.filter((task) => later(task) && task.status === "TODO") },
      ].filter((group) => group.tasks.length > 0);
    }
  }
}

export type NextTask = { task: DashboardTask; reason: string; tone: "warning" | "normal" };

/** La tarea que conviene atacar ahora, con el motivo. */
export function pickNextTask(stats: TaskStats, today: string): NextTask | null {
  const overdue = stats.overdue[0];
  if (overdue) {
    const days = -daysUntilDate(overdue.dueDate!, today);
    return {
      task: overdue,
      reason: days === 1 ? "Venció ayer" : `Venció hace ${days} días`,
      tone: "warning",
    };
  }
  const dueToday = stats.open.find((task) => task.dueDate === today);
  if (dueToday) return { task: dueToday, reason: "Vence hoy", tone: "normal" };
  const inProgress = [...stats.open]
    .filter((task) => task.status === "IN_PROGRESS" || task.status === "TESTING")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (inProgress) return { task: inProgress, reason: "La tenías entre manos", tone: "normal" };
  const first = stats.open[0];
  if (!first) return null;
  if (first.dueDate) {
    const days = daysUntilDate(first.dueDate, today);
    return { task: first, reason: days === 1 ? "Vence mañana" : `Vence en ${days} días`, tone: "normal" };
  }
  return { task: first, reason: first.priority === "CRITICAL" || first.priority === "HIGH" ? "Prioridad alta" : "La más urgente", tone: "normal" };
}

// ─── Actividad ───────────────────────────────────────────────────────────────

const MERGE_WINDOW_MS = 30 * 60 * 1000;

/**
 * Junta los eventos repetidos de la misma persona sobre la misma tarea en poco
 * tiempo ("movió AET-13 de En curso a En pruebas" en vez de tres líneas). Los
 * movimientos que vuelven al estado de partida desaparecen.
 * `events` llega ordenado del más nuevo al más antiguo.
 */
export function collapseActivity(events: DashboardEvent[]): DashboardEvent[] {
  const result: DashboardEvent[] = [];
  for (const event of events) {
    const last = result.at(-1);
    const mergeable =
      last &&
      event.taskId &&
      last.projectId === event.projectId &&
      last.actorId === event.actorId &&
      last.taskId === event.taskId &&
      last.type === event.type &&
      (event.type === "task.status" || event.type === "task.assigned" || event.type === "task.milestone") &&
      new Date(last.createdAt).getTime() - new Date(event.createdAt).getTime() < MERGE_WINDOW_MS;
    if (mergeable) {
      // El más nuevo manda; de un cambio de estado, el "de" es el del más antiguo.
      if (event.type === "task.status") result[result.length - 1] = { ...last, data: { ...last.data, from: event.data.from } };
      continue;
    }
    result.push(event);
  }
  return result.filter((event) => event.type !== "task.status" || event.data.from !== event.data.to);
}

const dayHeading = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "short" });

/** "Hoy", "Ayer" o "lunes, 30 nov" para agrupar la actividad. */
export function activityDayLabel(iso: string, today: string) {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  const dateOnly = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const days = daysUntilDate(dateOnly, today);
  if (days === 0) return { key: dateOnly, label: "Hoy" };
  if (days === -1) return { key: dateOnly, label: "Ayer" };
  const label = dayHeading.format(date).replace(".", "");
  return { key: dateOnly, label: label.charAt(0).toUpperCase() + label.slice(1) };
}
