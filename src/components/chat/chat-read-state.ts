"use client";

import { useSyncExternalStore } from "react";

/*
 * Hasta dónde ha leído cada persona el chat de un proyecto (en este
 * navegador). Es una comodidad: si se pierde, solo se ve el punto de
 * "mensajes nuevos" una vez más.
 */

const listeners = new Set<() => void>();
const key = (projectId: string) => `viceplan:chat-read:${projectId}`;

function read(projectId: string) {
  try {
    return window.localStorage.getItem(key(projectId));
  } catch {
    return null;
  }
}

export function markChatRead(projectId: string, isoDate: string) {
  const current = read(projectId);
  if (current && current >= isoDate) return;
  try {
    window.localStorage.setItem(key(projectId), isoDate);
  } catch {
    // Sin almacenamiento: el aviso de no leídos no se recuerda.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Fecha ISO del último mensaje leído (null si nunca abrió el chat). */
export function useChatReadAt(projectId: string) {
  return useSyncExternalStore(
    subscribe,
    () => read(projectId),
    () => null,
  );
}
