"use client";

/**
 * Encabezado «Administración» (SDD-0708).
 *
 * Solo se pinta en `/studio/admin`. En las subrutas (`/studio/admin/ia`, `/rutas`, …) cada página trae su propio
 * `h1`: repetir «Administración» arriba daría dos títulos por pantalla. El menú lateral ya dice dónde está uno.
 */
import { usePathname } from "next/navigation";
import { EncabezadoPagina } from "@/app/studio/_components/ui/EncabezadoPagina";

export function AdminHeader() {
  const pathname = (usePathname() ?? "/studio/admin").replace(/\/+$/, "");
  if (pathname !== "/studio/admin") return null;

  return (
    <EncabezadoPagina
      eyebrow="Configuración · Studio"
      titulo="Administración"
      subtitulo="Configuración global del Studio. Solo accesible para rol Admin."
      acciones={
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 10px",
            background: "var(--bg-elevated)",
            color: "var(--ink)",
            borderRadius: "var(--r-pill)",
            font: "700 var(--t-piso)/1 var(--f-sans)",
            letterSpacing: "0.04em",
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--ink-soft)" }} />
          Acceso restringido · Admin
        </span>
      }
    />
  );
}
