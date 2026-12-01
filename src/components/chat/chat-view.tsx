"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { MessagesSquare, Pencil, SendHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/layout/page-header";
import { MemberAvatar } from "@/components/members/member-avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { firestoreErrorMessage } from "@/lib/firestore/errors";
import { memberDisplayName } from "@/lib/firestore/mappers";
import {
  deleteMessage,
  editMessage,
  MAX_MESSAGE,
  MESSAGES_PAGE,
  sendMessage,
  subscribeMessages,
  type ChatMessage,
} from "@/lib/firestore/messages";
import type { BoardTask, ProjectMember } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/workspace-store-provider";
import { markChatRead } from "./chat-read-state";

/** Mensajes seguidos de la misma persona en menos de esto se agrupan. */
const GROUP_MS = 5 * 60 * 1000;

const timeFormat = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(iso) === dayKey(today.toISOString())) return "Hoy";
  if (dayKey(iso) === dayKey(yesterday.toISOString())) return "Ayer";
  const label = dayFormat.format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Chat del proyecto: un canal para todo el equipo, en tiempo real. Los ids de
 * tarea (AET-12) se convierten en enlaces que abren la tarea.
 */
export function ChatView() {
  const user = useCurrentUser();
  const project = useWorkspaceStore((s) => s.project);
  const tasks = useWorkspaceStore((s) => s.tasks);
  const openTask = useWorkspaceStore((s) => s.openTask);
  const [count, setCount] = useState(MESSAGES_PAGE);
  const [state, setState] = useState<{ messages: ChatMessage[]; hasMore: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ChatMessage | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const restoreFrom = useRef<number | null>(null);

  useEffect(
    () =>
      subscribeMessages(
        project.id,
        count,
        (messages, hasMore) => {
          setError(null);
          setState({ messages, hasMore });
        },
        (err) => setError(firestoreErrorMessage(err, "No se pudo cargar el chat")),
      ),
    [project.id, count],
  );

  const messages = state?.messages ?? null;
  const members = useMemo(() => new Map(project.members.map((m) => [m.uid, m])), [project.members]);
  const tasksByNumber = useMemo(() => {
    const map = new Map<number, BoardTask>();
    for (const task of Object.values(tasks)) map.set(task.number, task);
    return map;
  }, [tasks]);

  // Leído: el último mensaje visible marca el chat como leído.
  const last = messages?.at(-1);
  useEffect(() => {
    if (last && !last.pending) markChatRead(project.id, last.createdAt);
  }, [project.id, last]);

  // Scroll: abajo del todo al llegar mensajes (si ya estaba abajo o el mensaje es mío);
  // al cargar anteriores, se mantiene lo que se estaba leyendo.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !messages) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
      return;
    }
    if (stickToBottom.current || last?.authorId === user.uid) el.scrollTop = el.scrollHeight;
  }, [messages, last, user.uid]);

  function loadOlder() {
    const el = scroller.current;
    if (el) restoreFrom.current = el.scrollHeight - el.scrollTop;
    setCount((n) => n + MESSAGES_PAGE);
  }

  async function confirmDelete(message: ChatMessage) {
    try {
      await deleteMessage(project.id, message.id);
    } catch (err) {
      toast.error(firestoreErrorMessage(err, "No se pudo borrar el mensaje"));
    }
  }

  const isOwner = project.ownerId === user.uid;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader>
        <MessagesSquare className="size-4 text-muted-foreground" aria-hidden />
        <h1 className="text-[13px] font-medium">Chat</h1>
        <span className="truncate text-xs text-muted-foreground">
          {project.name} · {project.members.length} {project.members.length === 1 ? "miembro" : "miembros"}
        </span>
        <div className="ml-auto hidden -space-x-1.5 sm:flex" aria-hidden>
          {project.members.slice(0, 6).map((member) => (
            <MemberAvatar
              key={member.uid}
              size="sm"
              name={member.name}
              email={member.email}
              photoURL={member.photoURL}
              className="ring-2 ring-background"
            />
          ))}
        </div>
      </PageHeader>

      <div
        ref={scroller}
        onScroll={(event) => {
          const el = event.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="scrollbar-subtle min-h-0 flex-1 overflow-y-auto"
        role="log"
        aria-live="polite"
        aria-label="Mensajes del chat"
      >
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end px-4 py-4">
          {error && <p className="py-6 text-center text-[13px] text-destructive">{error}</p>}
          {!messages && !error && <ChatSkeleton />}
          {messages && state?.hasMore && (
            <div className="flex justify-center pb-3">
              <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={loadOlder}>
                Cargar mensajes anteriores
              </Button>
            </div>
          )}
          {messages && messages.length === 0 && <EmptyChat projectName={project.name} />}
          {messages?.map((message, index) => {
            const previous = messages[index - 1];
            const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
            const grouped =
              !newDay &&
              previous.authorId === message.authorId &&
              new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < GROUP_MS;
            return (
              <Fragment key={message.id}>
                {newDay && <DaySeparator iso={message.createdAt} />}
                <MessageRow
                  message={message}
                  author={members.get(message.authorId)}
                  grouped={grouped}
                  mine={message.authorId === user.uid}
                  canDelete={message.authorId === user.uid || isOwner}
                  projectId={project.id}
                  projectKey={project.key}
                  tasksByNumber={tasksByNumber}
                  onOpenTask={openTask}
                  onDelete={() => setDeleting(message)}
                />
              </Fragment>
            );
          })}
        </div>
      </div>

      <Composer projectId={project.id} projectName={project.name} projectKey={project.key} uid={user.uid} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-sm">¿Borrar este mensaje?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13px]">Desaparecerá para todo el equipo.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel size="sm">Cancelar</AlertDialogCancel>
            <AlertDialogAction size="sm" variant="destructive" onClick={() => deleting && void confirmDelete(deleting)}>
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Mensajes ────────────────────────────────────────────────────────────────

function MessageRow({
  message,
  author,
  grouped,
  mine,
  canDelete,
  projectId,
  projectKey,
  tasksByNumber,
  onOpenTask,
  onDelete,
}: {
  message: ChatMessage;
  author: ProjectMember | undefined;
  grouped: boolean;
  mine: boolean;
  canDelete: boolean;
  projectId: string;
  projectKey: string;
  tasksByNumber: Map<number, BoardTask>;
  onOpenTask: (taskId: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const name = author ? memberDisplayName(author) : "Antiguo miembro";
  const time = timeFormat.format(new Date(message.createdAt));

  return (
    <div
      className={cn(
        "group/msg relative -mx-2 flex gap-3 rounded-md px-2 transition-colors duration-150 hover:bg-accent/30",
        grouped ? "py-0.5" : "mt-3 py-1",
        message.pending && "opacity-60",
      )}
    >
      <div className="w-8 shrink-0">
        {grouped ? (
          <span className="hidden pt-0.5 text-right font-mono text-[10px] leading-5 text-muted-foreground tabular-nums group-hover/msg:block">
            {time}
          </span>
        ) : (
          <MemberAvatar size="lg" name={author?.name} email={author?.email} photoURL={author?.photoURL} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!grouped && (
          <div className="flex items-baseline gap-2">
            <span className="truncate text-[13px] font-medium">{name}</span>
            <time dateTime={message.createdAt} className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {time}
            </time>
          </div>
        )}
        {editing ? (
          <EditBox
            initial={message.body}
            onCancel={() => setEditing(false)}
            onSave={async (body) => {
              try {
                await editMessage(projectId, message.id, body);
                setEditing(false);
              } catch (err) {
                toast.error(firestoreErrorMessage(err, "No se pudo editar el mensaje"));
              }
            }}
          />
        ) : (
          <p className="text-[13px] leading-relaxed break-words whitespace-pre-wrap text-foreground/90">
            <MessageText text={message.body} projectKey={projectKey} tasksByNumber={tasksByNumber} onOpenTask={onOpenTask} />
            {message.editedAt && <span className="ml-1 text-[11px] text-muted-foreground">(editado)</span>}
          </p>
        )}
      </div>

      {!editing && (mine || canDelete) && !message.pending && (
        <div className="absolute -top-3 right-2 hidden items-center rounded-md border bg-popover shadow-sm group-focus-within/msg:flex group-hover/msg:flex">
          {mine && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground"
              aria-label="Editar mensaje"
              onClick={() => setEditing(true)}
            >
              <Pencil />
            </Button>
          )}
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-destructive"
              aria-label="Borrar mensaje"
              onClick={onDelete}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Texto con enlaces web e ids de tarea (AET-12) clicables. El resto, tal cual (sin HTML). */
function MessageText({
  text,
  projectKey,
  tasksByNumber,
  onOpenTask,
}: {
  text: string;
  projectKey: string;
  tasksByNumber: Map<number, BoardTask>;
  onOpenTask: (taskId: string) => void;
}) {
  const pattern = new RegExp(`(https?://[^\\s<]+[^\\s<.,;:!?)\\]'"])|\\b(${projectKey})-(\\d+)\\b`, "g");
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) parts.push(text.slice(lastIndex, index));
    if (match[1]) {
      parts.push(
        <a
          key={index}
          href={match[1]}
          target="_blank"
          rel="noreferrer noopener"
          className="text-primary underline-offset-2 hover:underline"
        >
          {match[1]}
        </a>,
      );
    } else {
      const task = tasksByNumber.get(Number(match[3]));
      parts.push(
        task ? (
          <button
            key={index}
            type="button"
            onClick={() => onOpenTask(task.id)}
            title={task.title}
            className="rounded-sm bg-accent px-1 font-mono text-[12px] text-foreground outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {match[0]}
          </button>
        ) : (
          match[0]
        ),
      );
    }
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return <>{parts}</>;
}

function EditBox({
  initial,
  onCancel,
  onSave,
}: {
  initial: string;
  onCancel: () => void;
  onSave: (body: string) => Promise<void>;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div className="mt-1 grid gap-1">
      <textarea
        autoFocus
        onFocus={(event) => {
          const end = event.currentTarget.value.length;
          event.currentTarget.setSelectionRange(end, end);
        }}
        value={value}
        maxLength={MAX_MESSAGE}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") onCancel();
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (value.trim()) void onSave(value);
          }
        }}
        aria-label="Editar mensaje"
        className="field-sizing-content max-h-48 min-h-9 w-full resize-none rounded-md border bg-card px-2.5 py-1.5 text-[13px] leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
      />
      <p className="text-[11px] text-muted-foreground">Enter para guardar · Esc para cancelar</p>
    </div>
  );
}

function Composer({
  projectId,
  projectName,
  projectKey,
  uid,
}: {
  projectId: string;
  projectName: string;
  projectKey: string;
  uid: string;
}) {
  const [value, setValue] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  function send() {
    const body = value.trim();
    if (!body) return;
    setValue("");
    // Optimista: el mensaje aparece al instante y se confirma al llegar al servidor.
    sendMessage(projectId, uid, body).catch((err) => {
      setValue(body);
      toast.error(firestoreErrorMessage(err, "No se pudo enviar el mensaje"));
    });
    input.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Que los atajos globales (C, /, M…) no salten mientras se escribe.
    event.stopPropagation();
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <div className="shrink-0 border-t bg-background px-4 py-3">
      <form
        className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-lg border bg-card px-3 py-2 transition-colors duration-150 focus-within:border-ring/60"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <textarea
          ref={input}
          value={value}
          maxLength={MAX_MESSAGE}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          aria-label="Escribe un mensaje"
          placeholder={`Escribe a ${projectName}…`}
          className="field-sizing-content max-h-40 min-h-6 flex-1 resize-none bg-transparent py-0.5 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="icon-sm" disabled={!value.trim()} aria-label="Enviar mensaje">
          <SendHorizontal />
        </Button>
      </form>
      <p className="mx-auto mt-1.5 hidden w-full max-w-3xl text-[11px] text-muted-foreground sm:block">
        Enter para enviar · Mayús+Enter para otra línea · escribe un id como {projectKey}-12 para enlazar una tarea
      </p>
    </div>
  );
}

function DaySeparator({ iso }: { iso: string }) {
  return (
    <div className="mt-5 mb-1 flex items-center gap-3 text-[11px] text-muted-foreground" role="separator">
      <span className="h-px flex-1 bg-border" />
      {dayLabel(iso)}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function EmptyChat({ projectName }: { projectName: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
      <span className="flex size-10 items-center justify-center rounded-lg border bg-card">
        <MessagesSquare className="size-4 text-muted-foreground" aria-hidden />
      </span>
      <p className="text-[13px] font-medium">Aún no hay mensajes</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        Este es el chat de todo el equipo de {projectName}. Escribe el primero: dudas, avances, lo que haga falta.
      </p>
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="grid gap-5 py-4" aria-busy aria-label="Cargando mensajes">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="size-8 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className={cn("h-3", i === 1 ? "w-2/3" : "w-1/2")} />
          </div>
        </div>
      ))}
    </div>
  );
}
