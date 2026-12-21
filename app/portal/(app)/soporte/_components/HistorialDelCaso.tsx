import Link from "next/link";
import { MENSAJES_POR_PAGINA, type CursorDelHilo } from "@/lib/portal/soporte-casos/base";
import type { MensajeDelCaso } from "@/lib/portal/soporte-casos/lecturas";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import { PortalFieldError } from "@/app/portal/_components/PortalFieldError";
import { HiloDelCaso } from "./HiloDelCaso";
/** Cada navegación vuelve a comprobar el caso con la sesión en la página. */
export function HistorialDelCaso({ id, antes, mensajes }: {
    id: string;
    antes?: CursorDelHilo;
    mensajes: MensajeDelCaso[] | null;
}) {
    // El cursor pertenece al tramo original. Ocultar reservas no debe cortar la paginación.
    const tramo = mensajes?.slice(-MENSAJES_POR_PAGINA) ?? [];
    const primero = tramo[0];
    const visibles = tramo.filter((m) =>
      m.direccion !== "in" || m.cuerpo.trim() !== "" || m.archivos.length > 0 || m.archivosNoDisponibles,
    );
    const url = (c: CursorDelHilo) => `?${new URLSearchParams({ antes: c.enviadoEn, mensaje: c.id })}`;
    const recientes = `/portal/soporte/caso/${id}`;
    const clase = "inline-flex min-h-[44px] items-center font-semibold text-accion-text hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]";
    return <>
    <nav aria-label="Historial del caso" className="mb-4 flex flex-wrap gap-4">
      {mensajes && mensajes.length > MENSAJES_POR_PAGINA && primero && <Link className={clase} href={url({ enviadoEn: primero.enviadoEn, id: primero.id })}>Ver mensajes anteriores</Link>}
      {antes && <Link className={clase} href={recientes}>Ver mensajes recientes</Link>}
      {/* Navegación completa para reconsultar aun cuando la URL actual esté en la caché del router. */}
      <a className={clase} href={antes ? url(antes) : recientes}>Volver a cargar</a>
    </nav>
    {mensajes === null ? <PortalFieldError nivel="formulario">{COPY.entrada.noSePudoLeer}</PortalFieldError> : <HiloDelCaso mensajes={visibles}/>}
  </>;
}
