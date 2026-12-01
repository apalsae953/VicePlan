"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CloudUpload, FolderPlus, KeyRound, LogOut, Mail, SquareKanban, UserCog } from "lucide-react";
import { toast } from "sonner";

import { GuestSignOutDialog, SaveAccountDialog } from "@/components/auth/account-dialogs";
import { AccountSettingsDialog } from "@/components/auth/account-settings-dialog";
import { LegalLinks } from "@/components/legal/legal-links";
import { displayNameOf, useAuth, useCurrentUser } from "@/components/auth/auth-provider";
import { useProjects } from "@/components/auth/projects-provider";
import { UserAvatar } from "@/components/members/user-avatar";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { JoinProjectDialog } from "@/components/projects/join-project";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyDashboard } from "@/hooks/use-my-dashboard";
import { todayDateOnly } from "@/lib/board";
import { getLastProjectId } from "@/lib/preferences";
import type { ProjectSummary } from "@/lib/types";
import { RecentActivity } from "./dashboard-activity";
import { ALL, groupTasks, pickNextTask, taskStats, type TaskFilter } from "./dashboard-model";
import { NextTaskCard, StatTiles, WeekStrip } from "./dashboard-overview";
import { MyProjects } from "./dashboard-projects";
import { MyTasks } from "./dashboard-tasks";

const longDate = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

/**
 * "Mi panel" (como el dashboard personal de HacknPlan): resumen con contadores
 * que filtran, la tarea a atacar ahora, la semana, mis tareas de todos los
 * proyectos con acciones rápidas, proyectos y actividad compacta. En tiempo real.
 */
export function DashboardView({ projects }: { projects: ProjectSummary[] }) {
  const user = useCurrentUser();
  const { invitations, accept, decline } = useProjects();
  const { loaded, tasks, events } = useMyDashboard(user.uid, projects);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [filter, setFilter] = useState<TaskFilter>(ALL);
  const byId = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects]);
  const lastProject = byId.get(getLastProjectId() ?? "") ?? projects[0];

  const today = todayDateOnly();
  const stats = useMemo(() => taskStats(tasks, today), [tasks, today]);
  const groups = useMemo(() => groupTasks(stats, filter, today), [stats, filter, today]);
  const next = pickNextTask(stats, today);
  const dateLabel = longDate.format(new Date());

  function changeFilter(value: TaskFilter) {
    setFilter(value);
    // En móvil la lista queda debajo: llevarla a la vista al filtrar.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("my-tasks")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-4">
        <span className="flex size-6 items-center justify-center rounded-md border bg-card">
          <SquareKanban className="size-3.5 text-primary" aria-hidden />
        </span>
        <span className="text-[13px] font-medium">VicePlan</span>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-[13px] text-muted-foreground">Mi panel</span>
        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" variant="ghost" className="gap-1.5 text-muted-foreground" onClick={() => setJoinOpen(true)}>
            <KeyRound /> <span className="hidden sm:inline">Unirme con código</span>
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setCreateOpen(true)}>
            <FolderPlus /> <span className="hidden sm:inline">Nuevo proyecto</span>
          </Button>
          <AccountMenu />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground first-letter:uppercase" suppressHydrationWarning>
              {dateLabel}
            </p>
            <h1 className="text-lg font-medium tracking-tight" suppressHydrationWarning>
              {greeting(displayNameOf(user))}
            </h1>
            <p className="text-[13px] text-muted-foreground">
              {!loaded
                ? "Cargando tus tareas…"
                : stats.overdue.length > 0
                  ? `Tienes ${stats.overdue.length} ${stats.overdue.length === 1 ? "tarea vencida" : "tareas vencidas"}: empieza por ahí.`
                  : stats.open.length > 0
                    ? "Vas al día. Esto es lo que tienes entre manos."
                    : "No tienes nada pendiente a tu nombre."}
            </p>
          </div>
          {lastProject && (
            <Button asChild size="sm" className="gap-1.5">
              <Link href={`/projects/${lastProject.id}/board`}>
                Continuar en {lastProject.name} <ArrowRight />
              </Link>
            </Button>
          )}
        </div>

        {invitations.length > 0 && (
          <section className="grid gap-2" aria-label="Invitaciones">
            {invitations.map((invitation) => (
              <div key={invitation.id} className="flex items-center gap-3 rounded-lg border border-primary/30 bg-card p-3">
                <Mail className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[13px]">
                  Te han invitado a <span className="font-medium">{invitation.name}</span>
                </span>
                <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => void decline(invitation)}>
                  Rechazar
                </Button>
                <Button size="sm" onClick={() => void accept(invitation)}>
                  Unirme
                </Button>
              </div>
            ))}
          </section>
        )}

        {loaded ? (
          <StatTiles stats={stats} filter={filter} onFilter={changeFilter} />
        ) : (
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-busy>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[86px] rounded-lg" />
            ))}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            {loaded && next && filter.kind === "all" && (
              <NextTaskCard next={next} project={byId.get(next.task.projectId)} uid={user.uid} />
            )}
            {loaded && <WeekStrip stats={stats} today={today} projects={byId} filter={filter} onFilter={changeFilter} />}
            <MyTasks
              loaded={loaded}
              groups={groups}
              filter={filter}
              onClearFilter={() => setFilter(ALL)}
              projects={byId}
              uid={user.uid}
              hasOpen={stats.open.length > 0}
            />
          </div>

          <aside className="space-y-8">
            <MyProjects projects={projects} tasks={tasks} onCreate={() => setCreateOpen(true)} />
            <RecentActivity events={events} projects={byId} uid={user.uid} today={today} />
          </aside>
        </div>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl justify-end px-4 pb-6 sm:px-6">
        <LegalLinks />
      </footer>

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
      <JoinProjectDialog open={joinOpen} onOpenChange={setJoinOpen} />
    </div>
  );
}

function greeting(name: string) {
  const hour = new Date().getHours();
  const hello = hour < 6 ? "Buenas noches" : hour < 14 ? "Buenos días" : hour < 21 ? "Buenas tardes" : "Buenas noches";
  return `${hello}, ${name.split(" ")[0]}`;
}

/** Menú de cuenta del panel (fuera de un proyecto no hay barra lateral). */
function AccountMenu() {
  const user = useCurrentUser();
  const { signOut, isGuest } = useAuth();
  const [saveOpen, setSaveOpen] = useState(false);
  const [guestSignOut, setGuestSignOut] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Tu cuenta"
            className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UserAvatar size="md" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <p className="truncate text-[13px] text-foreground">{displayNameOf(user)}</p>
            <p className="truncate text-xs text-muted-foreground">
              {isGuest ? "Invitado · los datos viven en este navegador" : user.email}
            </p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setAccountOpen(true)}>
            <UserCog /> Mi cuenta
          </DropdownMenuItem>
          {isGuest && (
            <DropdownMenuItem onSelect={() => setSaveOpen(true)}>
              <CloudUpload /> Guardar cuenta
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => {
              if (isGuest) setGuestSignOut(true);
              else void signOut().catch(() => toast.error("No se pudo cerrar la sesión."));
            }}
          >
            <LogOut /> Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isGuest && <SaveAccountDialog open={saveOpen} onOpenChange={setSaveOpen} />}
      <AccountSettingsDialog open={accountOpen} onOpenChange={setAccountOpen} onSaveAccount={() => setSaveOpen(true)} />
      <GuestSignOutDialog open={guestSignOut} onOpenChange={setGuestSignOut} onSaveAccount={() => setSaveOpen(true)} />
    </>
  );
}

/** Esqueleto de "Mi panel" mientras llegan los proyectos. */
export function DashboardSkeleton() {
  return (
    <div className="flex min-h-svh flex-1 flex-col" aria-busy aria-label="Cargando tu panel">
      <div className="flex h-12 items-center gap-2 border-b px-4">
        <Skeleton className="size-6 rounded-md" />
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="ml-auto h-7 w-32" />
        <Skeleton className="size-6 rounded-full" />
      </div>
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-3.5 w-80" />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
