"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { History } from "lucide-react";

import { ActivityItem } from "@/components/activity/activity-item";
import type { DashboardEvent } from "@/hooks/use-my-dashboard";
import type { MemberProfile, ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { activityDayLabel, collapseActivity } from "./dashboard-model";

const VISIBLE = 6;
const EMPTY_MEMBERS: Record<string, MemberProfile> = {};

type Scope = "all" | "team";

/**
 * Actividad reciente compacta: junta los movimientos repetidos de una misma
 * tarea, agrupa por día y enseña pocas líneas hasta que se pide más.
 */
export function RecentActivity({
  events,
  projects,
  uid,
  today,
}: {
  events: DashboardEvent[];
  projects: Map<string, ProjectSummary>;
  uid: string;
  today: string;
}) {
  const router = useRouter();
  const [scope, setScope] = useState<Scope>("all");
  const [expanded, setExpanded] = useState(false);
  const multiProject = projects.size > 1;

  const items = useMemo(() => {
    const collapsed = collapseActivity(events);
    return scope === "team" ? collapsed.filter((event) => event.actorId !== uid) : collapsed;
  }, [events, scope, uid]);
  const shown = expanded ? items : items.slice(0, VISIBLE);

  return (
    <section aria-labelledby="activity" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 id="activity" className="flex items-center gap-2 text-[13px] font-medium">
          <History className="size-3.5 text-muted-foreground" aria-hidden /> Actividad
        </h2>
        <div className="flex rounded-md border p-0.5 text-xs" role="tablist" aria-label="Qué actividad ver">
          {(
            [
              ["all", "Todo"],
              ["team", "Del equipo"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={scope === value}
              onClick={() => {
                setScope(value);
                setExpanded(false);
              }}
              className={cn(
                "h-5 rounded-[5px] px-2 transition-colors duration-150",
                scope === value ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border bg-card px-3 py-2">
        {items.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted-foreground">
            {scope === "team" ? "Tu equipo aún no ha movido nada." : "Todavía no hay actividad."}
          </p>
        ) : (
          <ul>
            {shown.map((event, index) => {
              const project = projects.get(event.projectId);
              const day = activityDayLabel(event.createdAt, today);
              const previous = shown[index - 1];
              const newDay = !previous || activityDayLabel(previous.createdAt, today).key !== day.key;
              return (
                <Fragment key={`${event.projectId}/${event.id}`}>
                  {newDay && (
                    <li
                      className={cn("pb-1 text-[11px] font-medium text-muted-foreground/80", index > 0 && "pt-2")}
                      aria-hidden
                    >
                      {day.label}
                    </li>
                  )}
                  <ActivityItem
                    event={event}
                    members={project?.members ?? EMPTY_MEMBERS}
                    projectKey={project?.key ?? "?"}
                    onOpenTask={(taskId) => router.push(`/projects/${event.projectId}/board?tarea=${taskId}`)}
                    context={
                      multiProject && project ? (
                        <span className="text-muted-foreground/70"> · {project.name}</span>
                      ) : undefined
                    }
                  />
                </Fragment>
              );
            })}
          </ul>
        )}
        {items.length > VISIBLE && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="mt-1 w-full rounded-md py-1.5 text-xs text-muted-foreground transition-colors duration-150 hover:bg-accent/50 hover:text-foreground"
          >
            {expanded ? "Ver menos" : `Ver ${items.length - VISIBLE} más`}
          </button>
        )}
      </div>
    </section>
  );
}
