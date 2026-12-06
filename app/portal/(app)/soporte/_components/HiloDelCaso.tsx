import { StatusIcon } from "@/components/StatusIcon";
import { pesoLegible } from "@/lib/portal/soporte-casos/archivos";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import type { ArchivoDelHilo, MensajeDelCaso } from "@/lib/portal/soporte-casos/lecturas";
import { fechaYHora } from "./piezas";

/**
 * El hilo de un caso (SDD-0719 §4.7): los mensajes y los archivos de los dos lados.
 *
 * Las fotos se ven en el hilo; el PDF y el video se abren o descargan. Los enlaces duran 5
 * minutos y los firmó el servidor para este cliente. Un archivo purgado por la conservación
 * de 12 meses dice «Archivo vencido».
 */
export function HiloDelCaso({ mensajes }: { mensajes: MensajeDelCaso[] }) {
  if (mensajes.length === 0) {
    return <p className="text-[14px] text-grey-700 leading-[1.55]">{COPY.detalle.sinMensajes}</p>;
  }
  return (
    <ul className="flex flex-col gap-4">
      {mensajes.map((m) => {
        const delEquipo = m.direccion === "out";
        return (
          <li key={m.id} className={`flex flex-col gap-1.5 ${delEquipo ? "items-start" : "items-end"}`}>
            <span className="px-1 text-[12px] text-grey-700">
              <span className="font-semibold text-ink">{delEquipo ? (m.autor ?? COPY.detalle.equipo) : COPY.detalle.tu}</span>
              {" · "}
              {fechaYHora(m.enviadoEn)}
            </span>
            {m.cuerpo.trim() !== "" && (
              <div
                className={`max-w-[90%] rounded-[14px] px-3.5 py-2.5 text-[14px] leading-[1.5] whitespace-pre-wrap break-words ${
                  delEquipo ? "bg-grey-100 text-ink" : "bg-accion text-[color:var(--color-on-accion)]"
                }`}
              >
                {m.cuerpo}
              </div>
            )}
            {(m.archivosNoDisponibles || (!m.cuerpo.trim() && m.archivos.length === 0)) && (
              <p role="status" className="flex max-w-[90%] items-start gap-2 rounded-[10px] bg-grey-100 px-3 py-2 text-[13px] text-grey-700">
                <span className={m.archivosNoDisponibles ? "text-status-danger" : "text-grey-700"}>
                  <StatusIcon tone={m.archivosNoDisponibles ? "danger" : "info"} />
                </span>
                <span>{m.archivosNoDisponibles ? "No pudimos consultar los archivos de este mensaje. Vuelve a cargar para reintentar." : "Los archivos de este mensaje todavía no están disponibles. Vuelve a cargar para consultar su estado."}</span>
              </p>
            )}
            {m.archivos.length > 0 && (
              <ul className={`flex max-w-[90%] flex-wrap gap-2 ${delEquipo ? "justify-start" : "justify-end"}`}>
                {m.archivos.map((archivo) => (
                  <li key={archivo.id}>
                    <Archivo archivo={archivo} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const CAJA =
  "flex min-h-[48px] max-w-[240px] items-center gap-2.5 rounded-[10px] border border-grey-200 bg-white px-3 py-2 text-[13px] text-ink";

function Archivo({ archivo }: { archivo: ArchivoDelHilo }) {
  if (archivo.vencido || !archivo.url) {
    return (
      <span className={`${CAJA} text-grey-700`}>
        <IconoDeArchivo />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{archivo.nombre}</span>
          <span className="block text-[12px]">
            {archivo.vencido ? COPY.detalle.archivoVencido : COPY.detalle.archivoNoDisponible}
          </span>
        </span>
      </span>
    );
  }
  // La foto se ve en el hilo, sin recortarla: es evidencia (UPL-01). HEIC no lo pinta todo
  // navegador, así que va como archivo para abrir.
  if (archivo.clase === "foto" && archivo.tipo !== "image/heic" && archivo.tipo !== "image/heif") {
    return (
      <a
        href={archivo.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={COPY.detalle.abrirArchivo(archivo.nombre)}
        className="block rounded-[10px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={archivo.url}
          alt={archivo.nombre}
          loading="lazy"
          className="max-h-[220px] max-w-full rounded-[10px] border border-grey-200 bg-grey-100 object-contain"
        />
      </a>
    );
  }
  return (
    <a
      href={archivo.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={COPY.detalle.abrirArchivo(archivo.nombre)}
      className={`${CAJA} transition-colors hover:border-accion focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]`}
    >
      <IconoDeArchivo />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-accion-text">{archivo.nombre}</span>
        <span className="block text-[12px] text-grey-700">{pesoLegible(archivo.peso)}</span>
      </span>
    </a>
  );
}

function IconoDeArchivo() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-grey-700"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}
