import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";

/** Bloque explícito para un acceso a Reportes sin lectura de dinero en la RLS. */
export function SinPermisoReportes({ mensaje }: { mensaje: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)", maxWidth: 900 }}>
      <Aviso tono="error" titulo="Sin permiso para ver los reportes contables">
        {mensaje}
      </Aviso>
      <Link href="/studio/dashboard" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ alignSelf: "flex-start" }}>
        ← Volver al panel
      </Link>
    </div>
  );
}
