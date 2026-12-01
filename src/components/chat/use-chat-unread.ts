"use client";

import { useEffect, useState } from "react";

import { useCurrentUser } from "@/components/auth/auth-provider";
import { subscribeLatestMessage } from "@/lib/firestore/messages";
import { useChatReadAt } from "./chat-read-state";

/**
 * true si el último mensaje del chat es de otra persona y no se ha leído en
 * este navegador. Un solo listener (el último mensaje) por proyecto abierto.
 */
export function useChatUnread(projectId: string) {
  const user = useCurrentUser();
  const readAt = useChatReadAt(projectId);
  const [latest, setLatest] = useState<{ authorId: string; createdAt: string } | null>(null);

  useEffect(() => subscribeLatestMessage(projectId, setLatest), [projectId]);

  if (!latest || latest.authorId === user.uid) return false;
  return !readAt || latest.createdAt > readAt;
}
