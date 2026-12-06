import { cursorDelHilo } from "@/lib/portal/soporte-casos/base";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listMyClaims } from "@/lib/portal/portal-claims";
import { claimStatusLabel, claimTypeLabel } from "@/lib/studio/reclamos/claims-types";
import { listClaimEvidence, type ClaimEvidenceItem } from "@/lib/studio/reclamos/claim-evidence";
import { COPY } from "@/lib/portal/soporte-casos/copy";
import { depositoDeSupabase } from "@/lib/portal/soporte-casos/deposito";
import { reapertura, type Reapertura } from "@/lib/portal/soporte-casos/estado";
import { leerHiloDelCaso, listarMisCasos, type CasoResumen } from "@/lib/portal/soporte-casos/lecturas";
import { esUuid } from "@/lib/portal/soporte-casos/rutas";
import { PortalFieldError } from "@/app/portal/_components/PortalFieldError";
import { PortalChatLive } from "@/app/portal/_components/PortalChatLive";
import { HistorialDelCaso } from "../../_components/HistorialDelCaso";
import { ResponderCaso } from "../../_components/ResponderCaso";
import { EtiquetaEstado, LineaDeAvance, MONO, fechaCorta } from "../../_components/piezas";
import { entradaDeCasos } from "../../_lib/entrada";

export const metadata: Metadata = { title: COPY.entrada.titulo };

/** Qué pasa si el cliente responde ahora. Fuera del componente: lee el reloj. */
function plazoDe(caso: CasoResumen): Reapertura {
  return reapertura(caso.estado, caso.cerradoEn, new Date());
}

/**
 * El detalle de un caso (SDD-0719 §4.7): número, título, estado, línea de avance, el hilo
 * con los archivos de los dos lados y la caja de respuesta.
 *
 * El caso se busca entre los que `portal_casos_listar` devuelve para la sesión. Si el
 * identificador de la URL no está ahí (no existe o es de otro cliente), es un 404: no se lee
 * ningún hilo ni se firma ningún archivo.
 */
export default async function CasoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ antes?: string; mensaje?: string }> }) {
  const { id } = await params;
  const consulta = await searchParams;
  const antes = cursorDelHilo(consulta?.antes, consulta?.mensaje);
  if (!esUuid(id)) notFound();
  const { sesion, admin, principal } = await entradaDeCasos();

  const { casos } = await listarMisCasos(sesion);
  if (casos === null) {
    return (
      <div className="max-w-[760px]">
        <Volver />
        <PortalFieldError nivel="formulario" className="mt-4">
          {COPY.entrada.noSePudoLeer}
        </PortalFieldError>
      </div>
    );
  }
  const caso = casos.find((c) => c.id === id);
  if (!caso) notFound();

  const [reclamo, mensajes] = await Promise.all([
    listMyClaims(sesion).then((reclamos) => reclamos.find((r) => r.id === id) ?? null),
    caso.hiloId
      ? leerHiloDelCaso(admin, depositoDeSupabase(admin), { tenantId: principal.tenantId, hiloId: caso.hiloId, antes })
      : Promise.resolve(null),
  ]);
  const plazo = plazoDe(caso);
  // Un reclamo de antes de los casos no tiene hilo: se muestra con su evidencia de entonces.
  const evidencia = caso.hiloId ? [] : ((await listClaimEvidence(sesion, admin, [caso.id])).get(caso.id) ?? []);

  return (
    <div className="max-w-[760px]">
      {/* Refresca el hilo cuando el equipo responde (el cliente lee los mensajes de sus hilos, 0433). */}
      {caso.hiloId && <PortalChatLive conversationId={caso.hiloId} />}
      <Volver />

      <header className="mt-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[14px] font-bold text-ink" style={MONO}>
            {caso.codigo}
          </span>
          <EtiquetaEstado estado={caso.estado} />
        </div>
        <h1 className="mt-2.5 text-[24px] sm:text-[28px] font-bold text-ink leading-[1.2] break-words">
          {caso.titulo ?? claimTypeLabel(caso.tipo)}
        </h1>
        <p className="mt-2 text-[13px] text-grey-700 leading-[1.5]">
          {claimTypeLabel(caso.tipo)} · {fechaCorta(caso.creadoEn)}
          {reclamo?.shipmentCode ? (
            <>
              {" · "}
              {COPY.detalle.envio}: <span style={MONO}>{reclamo.shipmentCode}</span>
            </>
          ) : null}
          {caso.estadoReclamo !== "reportado" ? ` · ${COPY.detalle.reclamo(claimStatusLabel(caso.estadoReclamo))}` : ""}
        </p>
      </header>

      <div className="mt-6 rounded-[14px] border border-grey-200 bg-white px-3 py-5 sm:px-6">
        <LineaDeAvance estado={caso.estado} />
      </div>

      {caso.hiloId ? (
        <>
          <section aria-labelledby="caso-mensajes" className="mt-8">
            <h2 id="caso-mensajes" className="text-[16px] font-bold text-ink">
              {COPY.detalle.hilo}
            </h2>
            <div className="mt-4">
              <HistorialDelCaso id={id} antes={antes} mensajes={mensajes} />
            </div>
          </section>

          <section aria-label={COPY.detalle.responder} className="mt-8">
            <ResponderCaso
              casoId={caso.id}
              cerrado={plazo.tipo}
              notaDeCierre={
                plazo.tipo === "reabre"
                  ? plazo.hasta
                    ? COPY.detalle.cerradoReabre(fechaCorta(plazo.hasta))
                    : COPY.detalle.cerradoReabreSinFecha
                  : undefined
              }
            />
          </section>
        </>
      ) : (
        <CasoAnterior
          descripcion={reclamo?.description ?? null}
          resolucion={reclamo?.resolutionNote ?? null}
          evidencia={evidencia}
        />
      )}
    </div>
  );
}

function Volver() {
  return (
    <Link
      href="/portal/soporte"
      className="inline-flex min-h-[44px] items-center text-[13.5px] font-semibold text-accion-text hover:text-accion-hover"
    >
      <span aria-hidden className="mr-1.5">
        ←
      </span>
      {COPY.detalle.volver}
    </Link>
  );
}

/** Un reclamo de antes de los casos: sin hilo. Se ve lo que el cliente contó, su evidencia y cómo quedó. */
function CasoAnterior({
  descripcion,
  resolucion,
  evidencia,
}: {
  descripcion: string | null;
  resolucion: string | null;
  evidencia: ClaimEvidenceItem[];
}) {
  return (
    <section className="mt-8 rounded-[14px] border border-grey-200 bg-white p-5">
      <p className="text-[13.5px] text-grey-700 leading-[1.55]">{COPY.detalle.anterior}</p>
      {descripcion && <p className="mt-4 text-[14px] text-ink leading-[1.55] whitespace-pre-wrap break-words">{descripcion}</p>}
      {evidencia.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {evidencia.map((e) =>
            e.url ? (
              <li key={e.id}>
                <a
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] max-w-[220px] items-center rounded-[8px] border border-grey-200 bg-grey-100 px-3 text-[12.5px] font-semibold text-accion-text"
                >
                  <span className="truncate">{e.fileName}</span>
                </a>
              </li>
            ) : null,
          )}
        </ul>
      )}
      {resolucion && (
        <p className="mt-4 rounded-[10px] bg-grey-100 px-3.5 py-2.5 text-[13.5px] text-grey-700 leading-[1.5]">
          <span className="font-semibold text-ink">{COPY.detalle.resolucion}: </span>
          {resolucion}
        </p>
      )}
      <Link href="/portal/soporte/nuevo" className="btn btn-primary mt-5">
        {COPY.detalle.crearNuevo}
      </Link>
    </section>
  );
}
