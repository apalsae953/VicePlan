"use client";

import Link from "next/link";
import { BookText, MessagesSquare, SquareKanban } from "lucide-react";

import { useChatUnread } from "@/components/chat/use-chat-unread";
import { ProjectAvatar } from "@/components/layout/project-avatar";
import { MemberAvatar } from "@/components/members/member-avatar";
import type { DashboardTask } from "@/hooks/use-my-dashboard";
import { todayDateOnly } from "@/lib/board";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MyProjects({
  projects,
  tasks,
  onCreate,
}: {
  projects: ProjectSummary[];
  tasks: DashboardTask[];
  onCreate: () => void;
}) {
  return (
    <section aria-labelledby="my-projects" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 id="my-projects" className="text-[13px] font-medium">
          Proyectos <span className="font-mono text-xs text-muted-foreground tabular-nums">{projects.length}</span>
        </h2>
        <button
          type="button"
          onClick={onCreate}
          className="text-xs text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          Nuevo
        </button>
      </div>
      <ul className="grid gap-2">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            tasks={tasks.filter((task) => task.projectId === project.id)}
          />
        ))}
      </ul>
    </section>
  );
}

function ProjectCard({ project, tasks }: { project: ProjectSummary; tasks: DashboardTask[] }) {
  const unread = useChatUnread(project.id);
  const today = todayDateOnly();
  const open = tasks.filter((task) => task.status !== "DONE");
  const overdue = open.filter((task) => task.dueDate && task.dueDate < today).length;
  const done = tasks.length - open.length;
  const ratio = tasks.length > 0 ? done / tasks.length : 0;
  const members = Object.values(project.members);
  const base = `/projects/${project.id}`;

  return (
    <li className="overflow-hidden rounded-lg border bg-card transition-colors duration-150 hover:border-white/15">
      <Link
        href={`${base}/board`}
        className="flex items-center gap-3 px-3 pt-3 outline-none focus-visible:bg-accent/40"
      >
        <ProjectAvatar
          projectKey={project.key}
          projectId={project.id}
          logo={project.logo}
          className="size-9 rounded-lg text-sm"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{project.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {open.length > 0 ? `${open.length} ${open.length === 1 ? "tarea tuya" : "tareas tuyas"}` : "Sin tareas tuyas"}
            {overdue > 0 && <span className="text-warning"> · {overdue} {overdue === 1 ? "vencida" : "vencidas"}</span>}
          </span>
        </span>
        <span className="flex -space-x-1.5">
          {members.slice(0, 3).map((member, i) => (
            <MemberAvatar
              key={i}
              size="sm"
              name={member.name}
              email={member.email}
              photoURL={member.photoURL}
              className="ring-2 ring-card"
            />
          ))}
          {members.length > 3 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-accent text-[10px] text-muted-foreground ring-2 ring-card tabular-nums">
              +{members.length - 3}
            </span>
          )}
        </span>
      </Link>

      {tasks.length > 0 && (
        <div className="flex items-center gap-2 px-3 pt-2.5">
          <span
            className="h-1 flex-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Tus tareas cerradas en este proyecto"
            aria-valuemin={0}
            aria-valuemax={tasks.length}
            aria-valuenow={done}
          >
            <span className="block h-full rounded-full bg-primary" style={{ width: `${ratio * 100}%` }} />
          </span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {done}/{tasks.length}
          </span>
        </div>
      )}

      <nav className="mt-3 grid grid-cols-3 border-t" aria-label={`Ir a ${project.name}`}>
        <QuickLink href={`${base}/board`} icon={<SquareKanban aria-hidden />} label="Tablero" />
        <QuickLink href={`${base}/gdd`} icon={<BookText aria-hidden />} label="Diseño" className="border-x" />
        <QuickLink
          href={`${base}/chat`}
          icon={<MessagesSquare aria-hidden />}
          label="Chat"
          dot={unread}
        />
      </nav>
    </li>
  );
}

function QuickLink({
  href,
  icon,
  label,
  dot,
  className,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  dot?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex h-8 items-center justify-center gap-1.5 text-xs text-muted-foreground transition-colors duration-150 outline-none",
        "hover:bg-accent/50 hover:text-foreground focus-visible:bg-accent/50 [&_svg]:size-3.5",
        className,
      )}
    >
      {icon}
      {label}
      {dot && (
        <>
          <span className="size-1.5 rounded-full bg-primary" aria-hidden />
          <span className="sr-only">(mensajes nuevos)</span>
        </>
      )}
    </Link>
  );
}
