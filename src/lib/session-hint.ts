"use client";

import { useSyncExternalStore } from "react";

import { SESSION_KEY as KEY } from "./session-hint-scripts";

/*
 * Pista local de "hubo sesión en este navegador". Firebase tarda en arrancar
 * (descarga el SDK y lee IndexedDB) antes de decir si hay usuario; con esta
 * pista, quien nunca ha iniciado sesión va directo al formulario de acceso sin
 * esperar. No es seguridad (eso son las reglas): si la pista falla, como mucho
 * hay una redirección de más.
 */

const listeners = new Set<() => void>();

export function setSessionHint(signedIn: boolean) {
  try {
    if (signedIn) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    // Sin almacenamiento: se espera siempre a Firebase, como antes.
    return;
  }
  if (signedIn) document.documentElement.dataset.session = "1";
  else delete document.documentElement.dataset.session;
  listeners.forEach((listener) => listener());
}

function read(): boolean | null {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * true/false en el navegador; null en el servidor, durante la hidratación o si
 * no hay almacenamiento (en ese caso, esperar a Firebase).
 */
export function useSessionHint() {
  return useSyncExternalStore(subscribe, read, () => null);
}
