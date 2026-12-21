import Link from "next/link";
import { claimTypeLabel } from "@/lib/studio/reclamos/claims-types";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import type { CasoResumen } from "@/lib/portal/soporte-casos/lecturas";
import type { PortalThreadMessage } from "@/lib/portal/portal-conversation-queries";
import { PortalFieldError } from "@/app/portal/_components/PortalFieldError";
import { EtiquetaEstado, MONO, fechaCorta, fechaYHora } from "./piezas";

/**
 * «Mis casos», la entrada de Soporte con `soporte_casos` encendido (SDD-0719 §4.7).
 *
 * Una sola columna, en este orden: el aviso de cómo funciona, los casos con «Crear un caso»
 * como acción principal, y al final el chat de antes, plegado y sin caja de envío.
 */
export function MisCasos({
  casos,
  whatsapp,
  chatAnterior,
}: {
  /** null: no se pudieron leer. */
  casos: CasoResumen[] | null;
  whatsapp: string;
  chatAnterior: PortalThreadMessage[];
}) {
  return (
    <div className="max-w-[760px]">
      <span className="eyebrow eyebrow-tinta">{COPY.entrada.antetitulo}</span>
      <h1 className="mt-2 h-display" style={{ fontSize: "clamp(28px, 4.2vw, 44px)" }}>
        {COPY.entrada.titulo}
      </h1>

      <p className="mt-5 rounded-[12px] border border-grey-200 bg-grey-100 px-4 py-3.5 text-[14px] text-ink leading-[1.55]">
        {COPY.entrada.avisoAntes}
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-accion-text underline underline-offset-2 hover:text-accion-hover"
        >
          {COPY.entrada.avisoEnlace}
        </a>
        {COPY.entrada.avisoDespues}
      </p>

      <section aria-labelledby="mis-casos" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="mis-casos" className="text-[18px] font-bold text-ink">
            {COPY.entrada.tituloLista}
          </h2>
          <Link href="/portal/soporte/nuevo" className="btn btn-primary w-full sm:w-auto">
            {COPY.entrada.crear}
          </Link>
        </div>

        {casos === null ? (
          <PortalFieldError nivel="formulario" className="mt-4">
            {COPY.entrada.noSePudoLeer}
          </PortalFieldError>
        ) : casos.length === 0 ? (
          <div className="mt-4 rounded-[14px] border border-grey-200 bg-white p-6">
            <p className="text-[15px] font-bold text-ink">{COPY.entrada.vacioTitulo}</p>
            <p className="mt-1.5 max-w-[56ch] text-[14px] text-grey-700 leading-[1.55]">{COPY.entrada.vacioTexto}</p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {casos.map((caso) => (
              <li key={caso.id}>
                <Link
                  href={`/portal/soporte/caso/${caso.id}`}
                  className="block rounded-[14px] border border-grey-200 bg-white p-4 sm:p-5 transition-colors hover:border-accion focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-ink" style={MONO}>
                      {caso.codigo}
                    </span>
                    <EtiquetaEstado estado={caso.estado} />
                  </div>
                  <p className="mt-2 text-[15px] font-semibold text-ink leading-[1.35] break-words">
                    {caso.titulo ?? claimTypeLabel(caso.tipo)}
                  </p>
                  <p className="mt-1.5 text-[12.5px] text-grey-700">
                    {COPY.entrada.ultimoMovimiento}: {fechaCorta(caso.ultimoMovimiento)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {chatAnterior.length > 0 && <ConversacionesAnteriores mensajes={chatAnterior} />}
    </div>
  );
}

/**
 * El chat de antes (S-8): plegado, de solo lectura y SIN caja de envío. No se pinta si el
 * cliente nunca escribió.
 */
function ConversacionesAnteriores({ mensajes }: { mensajes: PortalThreadMessage[] }) {
  return (
    <details className="group mt-10 rounded-[14px] border border-grey-200 bg-white">
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-[15px] font-bold text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)] [&::-webkit-details-marker]:hidden">
        {COPY.anteriores.titulo}
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          width={16}
          height={16}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </summary>
      <div className="border-t border-grey-200 px-5 py-4">
        <p className="text-[13px] text-grey-700 leading-[1.5]">{COPY.anteriores.explicacion}</p>
        <ul className="mt-4 flex flex-col gap-3">
          {mensajes.map((m) => {
            const delEquipo = m.direction === "out";
            return (
              <li key={m.id} className={`flex flex-col gap-1 ${delEquipo ? "items-start" : "items-end"}`}>
                <div
                  className={`max-w-[85%] rounded-[14px] px-3.5 py-2.5 text-[13.5px] leading-[1.5] whitespace-pre-wrap break-words ${
                    delEquipo ? "bg-grey-100 text-ink" : "bg-accion text-[color:var(--color-on-accion)]"
                  }`}
                >
                  {m.body}
                </div>
                <span className="px-1 text-[11.5px] text-grey-700">
                  {delEquipo ? (m.authorName ?? COPY.anteriores.equipo) : COPY.anteriores.tu} · {fechaYHora(m.sentAt)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
