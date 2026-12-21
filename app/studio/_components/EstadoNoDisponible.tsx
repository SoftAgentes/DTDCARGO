import Link from "next/link";
import { EncabezadoPagina } from "./ui/EncabezadoPagina";

/** SDD-0688 F15: estado local seguro; no recibe ni representa datos del recurso. */
export function EstadoNoDisponible() {
  return (
    <section aria-labelledby="studio-no-disponible-titulo" style={{ maxWidth: "var(--panel-md)", background: "var(--bg-surface)", color: "var(--ink)", margin: "var(--s-8) auto", padding: "var(--s-5)", overflowWrap: "anywhere" }}>
      <EncabezadoPagina
        titulo={<span id="studio-no-disponible-titulo">Contenido no disponible</span>}
        subtitulo="No podemos mostrar este contenido. Puedes volver al inicio del Studio para continuar."
      />
      <Link href="/studio" prefetch={false} className="studio-btn studio-btn-ghost">Volver al Studio</Link>
    </section>
  );
}
