import { AuthGate } from "@/components/auth/auth-gate";
import { ProjectsProvider } from "@/components/auth/projects-provider";
import { InlineScript } from "@/components/inline-script";
import { TermsGate } from "@/components/legal/terms-gate";
import { REDIRECT_IF_NO_SESSION_SCRIPT } from "@/lib/session-hint-scripts";

/**
 * Zona protegida (inicio y proyectos): requiere sesión y expone los
 * proyectos del usuario en tiempo real. El grupo `(app)` no cambia las URLs.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* Sin sesión previa en este navegador: al login antes de cargar nada. */}
      <InlineScript code={REDIRECT_IF_NO_SESSION_SCRIPT} />
      <AuthGate>
      <ProjectsProvider>
        {children}
        <TermsGate />
        </ProjectsProvider>
      </AuthGate>
    </>
  );
}
