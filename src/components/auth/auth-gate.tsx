"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { useSessionHint } from "@/lib/session-hint";
import { useAuth } from "./auth-provider";
import { FirebaseSetupNotice } from "./firebase-setup-notice";

/**
 * Protege las rutas de la app: sin sesión redirige a /login (recordando a
 * dónde iba). La seguridad real de los datos la imponen las reglas de
 * Firestore; esto es la experiencia de navegación.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const hint = useSessionHint();
  const router = useRouter();
  // Sin sesión previa en este navegador no hace falta esperar a Firebase.
  const signedOut = status === "signed-out" || (status === "loading" && hint === false);

  useEffect(() => {
    if (!signedOut) return;
    const next = window.location.pathname + window.location.search;
    router.replace(next && next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login");
  }, [signedOut, router]);

  if (status === "unconfigured") return <FirebaseSetupNotice />;
  if (status !== "signed-in") return <AppShellSkeleton />;
  return children;
}
