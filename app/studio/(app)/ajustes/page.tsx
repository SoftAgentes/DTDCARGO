/**
 * Ajustes del Studio.
 *
 * MVP-0: placeholder. La configuración real del tenant vive en
 * `/studio/admin` (datos de la empresa, feature flags, notificaciones,
 * alertas de Telegram, agentes, rutas…). Esta ruta no está enlazada desde
 * ningún lado y se mantiene sólo para no romper un link viejo.
 *
 * Presentación con el encabezado y los tokens compartidos (SDD-0742).
 */

import Link from "next/link";
import { EncabezadoPagina } from "@/app/studio/_components/ui/EncabezadoPagina";

export const metadata = {
  title: "Ajustes",
};

export default function AjustesPage() {
  return (
    <div style={{ maxWidth: 800 }}>
      <EncabezadoPagina eyebrow="Configuración" titulo="Ajustes." />

      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          padding: "var(--s-6)",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: "var(--s-4)",
        }}
      >
        <p
          style={{
            font: "400 var(--t-cuerpo)/1.6 var(--f-sans)",
            color: "var(--ink-soft)",
            margin: 0,
          }}
        >
          La configuración del tenant vive en Administración: datos de la empresa,
          casos de uso ON/OFF, notificaciones al cliente, alertas de Telegram,
          tasas de cambio y más.
        </p>
        <Link
          href="/studio/admin"
          className="studio-btn studio-btn-primary studio-btn-sm"
          style={{ textDecoration: "none" }}
        >
          Ir a Administración &rarr;
        </Link>
      </div>
    </div>
  );
}
