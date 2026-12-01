import { ImageResponse } from "next/og";

/*
 * Imagen al compartir un enlace de VicePlan (WhatsApp, Discord, X, LinkedIn…).
 * 1200×630, mismo estilo que la app: fondo casi negro, logo índigo y texto
 * claro. Ruta estática (se genera al construir); la enlazan `openGraph` y
 * `twitter` en `app/layout.tsx`.
 */

const size = { width: 1200, height: 630 };

const BARS = [
  { height: 64, opacity: 1 },
  { height: 36, opacity: 0.8 },
  { height: 52, opacity: 0.65 },
];

const COLUMNS = [
  { title: "Por hacer", cards: 3, dot: "#8a8f98" },
  { title: "En curso", cards: 2, dot: "#bc8a27" },
  { title: "En pruebas", cards: 1, dot: "#14907a" },
  { title: "Hecho", cards: 2, dot: "#5e6ad2" },
];

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#08090a",
          color: "#f7f8f8",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: 20,
              background: "#5e6ad2",
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "center",
              gap: 7,
              paddingTop: 14,
            }}
          >
            {BARS.map((bar, i) => (
              <div
                key={i}
                style={{ width: 17, height: bar.height, borderRadius: 5, background: "#f7f8f8", opacity: bar.opacity }}
              />
            ))}
          </div>
          <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: -1.5 }}>VicePlan</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 52, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.1, maxWidth: 980 }}>
            Organiza el desarrollo de tu videojuego
          </div>
          <div style={{ fontSize: 28, color: "#8a8f98", maxWidth: 980 }}>
            Tableros por hito, tareas por disciplina, horas, documento de diseño y chat del equipo.
          </div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {COLUMNS.map((column) => (
            <div
              key={column.title}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 10,
                padding: 16,
                borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "#0f1011",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 20, color: "#8a8f98" }}>
                <div style={{ width: 10, height: 10, borderRadius: 5, background: column.dot }} />
                {column.title}
              </div>
              {Array.from({ length: column.cards }, (_, i) => (
                <div
                  key={i}
                  style={{
                    height: 14,
                    width: `${88 - i * 18}%`,
                    borderRadius: 7,
                    background: "rgba(255,255,255,0.10)",
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
