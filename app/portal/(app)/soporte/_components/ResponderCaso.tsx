"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { COPY, textoDelMotivo } from "@/lib/portal/soporte-casos/copy";
import { CLIENT_REQUEST_FIELD } from "@/lib/shared/client-request";
import { useActionKeepingDraft } from "@/lib/shared/use-action-keeping-draft";
import { PortalFieldError } from "@/app/portal/_components/PortalFieldError";
import { responderCasoAction, type RespuestaState } from "../actions";
import { AdjuntosCampo } from "./AdjuntosCampo";
import { useAdjuntos, useIntento } from "./useAdjuntos";

const inicial: RespuestaState = {};

/**
 * La caja de respuesta de un caso (SDD-0719 §4.7): texto, «Adjuntar» y «Responder».
 *
 * Si el caso está cerrado: dentro de los 7 días, la nota de que responder lo reabre; fuera
 * de plazo no hay caja, solo «Crear un caso nuevo» con el número de este prellenado. El plazo
 * que cuenta lo aplica la base (SC003): si lo rechaza, esta caja pasa a ese mismo estado.
 */
export function ResponderCaso({
  casoId,
  cerrado,
  notaDeCierre,
}: {
  casoId: string;
  /** `fuera_de_plazo`: sin caja. `reabre`: con la nota. `abierto`: normal. */
  cerrado: "abierto" | "reabre" | "fuera_de_plazo";
  /** La nota de los 7 días, ya con su fecha. */
  notaDeCierre?: string;
}) {
  const [state, formProps, pending] = useActionKeepingDraft(responderCasoAction, inicial, COPY.detalle.noSeConfirmo);
  const intento = useIntento();
  const campoDelIntento = useRef<HTMLInputElement>(null);
  const archivos = useAdjuntos(intento.actual);
  const [aviso, setAviso] = useState<string | null>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const router = useRouter();

  const [visto, setVisto] = useState(state);
  if (visto !== state) {
    setVisto(state);
    setAviso(null);
  }

  const { marcarRechazados, limpiar } = archivos;
  const { renovar } = intento;
  // Cada respuesta del servidor se atiende una sola vez: limpiar la caja cambia el estado
  // local y vuelve a correr el efecto, y no debe repetir el reset ni el refresco.
  const atendido = useRef<RespuestaState | null>(null);
  useEffect(() => {
    if (atendido.current === state) return;
    atendido.current = state;
    if (state.fieldErrors) formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    if (state.archivosRechazados) marcarRechazados(state.archivosRechazados);
    if (state.ok) {
      // El envío entró: la caja queda limpia y el siguiente mensaje es otro intento.
      formulario.current?.reset();
      limpiar();
      renovar();
      router.refresh();
    }
  }, [state, router, marcarRechazados, limpiar, renovar]);

  if (cerrado === "fuera_de_plazo" || state.fueraDePlazo) {
    return (
      <div className="rounded-[14px] border border-grey-200 bg-white p-5">
        <p className="text-[14px] text-grey-700 leading-[1.55]">{COPY.detalle.cerradoFueraDePlazo}</p>
        <Link href={`/portal/soporte/nuevo?anterior=${casoId}`} className="btn btn-primary mt-4">
          {COPY.detalle.crearNuevo}
        </Link>
      </div>
    );
  }

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    if (archivos.subiendo || archivos.hayFallidos) {
      evento.preventDefault();
      setAviso(archivos.hayFallidos ? COPY.archivos.hayFallidos : COPY.archivos.esperaSubidas);
      return;
    }
    const texto = String(new FormData(evento.currentTarget).get("body") ?? "").trim();
    if (!texto && archivos.pedidos.length === 0) {
      evento.preventDefault();
      setAviso(COPY.camposInvalidos.mensajeVacio);
      return;
    }
    setAviso(null);
    // El intento viaja en el formulario: el mismo en cada reintento de este envío.
    if (campoDelIntento.current) campoDelIntento.current.value = intento.actual();
    formProps.onSubmit(evento);
  };

  const errorDeCuerpo = state.fieldErrors?.body;

  return (
    <form
      ref={formulario}
      action={formProps.action}
      onSubmit={enviar}
      className="rounded-[14px] border border-grey-200 bg-white p-5 flex flex-col gap-3.5"
    >
      <input type="hidden" name="claim_id" value={casoId} />
      <input ref={campoDelIntento} type="hidden" name={CLIENT_REQUEST_FIELD} defaultValue="" />
      <input type="hidden" name="adjuntos" value={JSON.stringify(archivos.pedidos)} />

      {cerrado === "reabre" && notaDeCierre && (
        <p className="rounded-[10px] bg-grey-100 px-3.5 py-3 text-[13.5px] text-ink leading-[1.5]">{notaDeCierre}</p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="caso-respuesta" className="text-[11px] font-semibold tracking-[0.1em] uppercase text-grey-500">
          {COPY.detalle.tuRespuesta}
        </label>
        <textarea
          id="caso-respuesta"
          name="body"
          rows={3}
          maxLength={4000}
          disabled={pending}
          aria-invalid={errorDeCuerpo ? true : undefined}
          aria-describedby={errorDeCuerpo ? "caso-respuesta-error" : undefined}
          className="w-full px-3.5 py-3 rounded-[10px] bg-grey-100 border-0 outline-none text-[16px] sm:text-[14.5px] text-ink leading-[1.5] resize-y disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accion focus-visible:ring-offset-1"
        />
        {errorDeCuerpo && <PortalFieldError id="caso-respuesta-error">{errorDeCuerpo}</PortalFieldError>}
      </div>

      <AdjuntosCampo
        textoDelBoton={COPY.detalle.adjuntar}
        adjuntos={archivos.adjuntos}
        anuncio={archivos.anuncio}
        disabled={pending}
        onAgregar={archivos.agregar}
        onQuitar={archivos.quitar}
        onReintentar={archivos.reintentar}
      />

      {state.error && (
        <PortalFieldError nivel="formulario">
          {state.error}
          {state.archivosRechazados && state.archivosRechazados.length > 0 && (
            <span className="mt-1 block">
              {state.archivosRechazados.map((a) => `${a.nombre}: ${textoDelMotivo(a.motivo)}`).join(" ")}
            </span>
          )}
        </PortalFieldError>
      )}
      {aviso && <PortalFieldError nivel="formulario">{aviso}</PortalFieldError>}
      {state.ok && state.archivosSinGuardar && state.archivosSinGuardar.length > 0 && (
        <PortalFieldError nivel="formulario">
          {state.archivosSinGuardar.map((a) => `${a.nombre}: ${textoDelMotivo(a.motivo)}`).join(" ")}
        </PortalFieldError>
      )}
      {state.ok && (state.replayed || state.reabierto) && (
        <p role="status" className="text-[13px] text-grey-700 leading-[1.5]">
          {state.replayed ? COPY.detalle.respuestaYaEstaba : COPY.detalle.seReabrio}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="btn btn-primary w-full sm:w-auto disabled:opacity-60 disabled:cursor-wait"
        >
          {pending ? COPY.detalle.respondiendo : COPY.detalle.responder}
        </button>
      </div>
    </form>
  );
}
