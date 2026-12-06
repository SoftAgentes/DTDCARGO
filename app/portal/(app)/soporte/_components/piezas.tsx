import { StatusIcon } from "@/components/StatusIcon";
import { CARACAS_TIME_ZONE } from "@/lib/shared/fechas-caracas";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import { pasoDeAvance, tonoDelEstado, type EstadoCaso } from "@/lib/portal/soporte-casos/estado";

/** Piezas de Soporte por casos que no tienen estado: sirven en el servidor y en el navegador. */

export const MONO = { fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" } as const;

/** «01 dic 2026», en hora de Caracas. */
export function fechaCorta(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: CARACAS_TIME_ZONE,
    });
  } catch {
    return "";
  }
}

/** «01 dic, 10:30 a. m.», en hora de Caracas. */
export function fechaYHora(iso: string): string {
  try {
    return new Date(iso).toLocaleString("es-VE", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: CARACAS_TIME_ZONE,
    });
  } catch {
    return "";
  }
}

/** La etiqueta del estado: icono y texto, como las demás del portal. El color no es la única señal. */
export function EtiquetaEstado({ estado }: { estado: EstadoCaso }) {
  const tono = tonoDelEstado(estado);
  return (
    <span className={`badge-status badge-status-${tono}`}>
      <StatusIcon tone={tono} />
      {COPY.estados[estado]}
    </span>
  );
}

/**
 * Línea de avance Recibido → En revisión → Cerrado (PRG-01): hitos del caso, no un
 * porcentaje. Cada paso dice en texto si está completo, es el actual o falta; el color y la
 * forma solo acompañan.
 */
export function LineaDeAvance({ estado }: { estado: EstadoCaso }) {
  const actual = pasoDeAvance(estado);
  return (
    <ol aria-label={COPY.detalle.avance} className="flex items-start">
      {COPY.detalle.pasos.map((nombre, indice) => {
        const paso = indice + 1;
        const situacion = paso < actual ? "completo" : paso === actual ? "actual" : "pendiente";
        const lleno = situacion !== "pendiente";
        return (
          <li
            key={nombre}
            aria-current={situacion === "actual" ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center text-center"
          >
            {indice > 0 && (
              <span
                aria-hidden
                className="absolute right-1/2 top-[11px] h-[2px] w-full"
                style={{ background: lleno ? "var(--color-accion)" : "var(--color-grey-300)" }}
              />
            )}
            <span
              aria-hidden
              className="relative z-[1] flex h-6 w-6 items-center justify-center rounded-full border-2 text-[12px] font-bold"
              style={{
                borderColor: lleno ? "var(--color-accion)" : "var(--color-grey-500)",
                background: situacion === "completo" ? "var(--color-accion)" : "var(--color-white)",
                color: situacion === "completo" ? "var(--color-on-accion)" : "var(--color-ink)",
              }}
            >
              {situacion === "completo" ? (
                <svg viewBox="0 0 16 16" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 8.5 3.2 3.2L13 5" />
                </svg>
              ) : (
                paso
              )}
            </span>
            <span className={`mt-1.5 text-[12.5px] leading-[1.3] ${situacion === "actual" ? "font-bold text-ink" : "text-grey-700"}`}>
              {nombre}
              <span className="sr-only">
                {" "}
                ({situacion === "completo" ? COPY.detalle.pasoCompleto : situacion === "actual" ? COPY.detalle.pasoActual : COPY.detalle.pasoPendiente})
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
