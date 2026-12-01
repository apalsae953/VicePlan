"use client";

/**
 * Script en línea que el navegador ejecuta al leer el HTML, antes de pintar y
 * antes de cargar el JavaScript de la app (guía "preventing flash before
 * hydration" de Next). En el cliente se marca `text/plain` para que React no
 * avise ni lo ejecute de nuevo. Solo código fijo: nunca datos del usuario.
 */
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
