import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";

import { AuthProvider } from "@/components/auth/auth-provider";
import { InlineScript } from "@/components/inline-script";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SESSION_ATTR_SCRIPT } from "@/lib/session-hint-scripts";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://viceplan.vercel.app";
const SHARE_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "VicePlan · Gestión ágil de proyectos de videojuegos",
};
const DESCRIPTION =
  "Gestión ágil de proyectos para el desarrollo de videojuegos: tableros, hitos y documento de diseño.";

export const metadata: Metadata = {
  // Base de las URL absolutas de las etiquetas para compartir (og:image…).
  metadataBase: new URL(SITE_URL),
  applicationName: "VicePlan",
  title: {
    default: "VicePlan",
    template: "%s · VicePlan",
  },
  description: DESCRIPTION,
  // Vista previa al compartir un enlace (la imagen sale de app/og.png/route.tsx).
  openGraph: {
    type: "website",
    siteName: "VicePlan",
    title: "VicePlan · Gestión ágil de proyectos de videojuegos",
    description: DESCRIPTION,
    locale: "es_ES",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "VicePlan · Gestión ágil de proyectos de videojuegos",
    description: DESCRIPTION,
    images: [SHARE_IMAGE],
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#08090a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  return (
    // Modo oscuro por defecto: la clase `dark` es fija en <html>.
    // suppressHydrationWarning: SESSION_ATTR_SCRIPT añade data-session antes de hidratar.
    <html
      suppressHydrationWarning
      lang="es"
      className={`dark ${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Firebase Auth carga al arrancar un iframe de apis.google.com y del
            authDomain: abrir esas conexiones cuanto antes ahorra ~0,3 s. */}
        <link rel="preconnect" href="https://apis.google.com" />
        {authDomain && <link rel="preconnect" href={`https://${authDomain}`} />}
        <InlineScript code={SESSION_ATTR_SCRIPT} />
      </head>
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <TooltipProvider delayDuration={250}>{children}</TooltipProvider>
        </AuthProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
