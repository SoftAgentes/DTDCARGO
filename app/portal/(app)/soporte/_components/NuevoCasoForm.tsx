"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CLAIM_TYPE_OPTIONS } from "@/lib/studio/reclamos/claims-types";
import { COPY, textoDelMotivo } from "@/lib/portal/soporte-casos/copy";
import { CLIENT_REQUEST_FIELD } from "@/lib/shared/client-request";
import { useActionKeepingDraft } from "@/lib/shared/use-action-keeping-draft";
import { PortalFieldError } from "@/app/portal/_components/PortalFieldError";
import { crearCasoAction, type CasoNuevoState } from "../actions";
import { AdjuntosCampo } from "./AdjuntosCampo";
import { useAdjuntos, useIntento } from "./useAdjuntos";

const inicial: CasoNuevoState = {};

const ETIQUETA = "text-[11px] font-semibold tracking-[0.1em] uppercase text-grey-500";
const CAMPO =
  "w-full px-3.5 py-3 rounded-[10px] bg-grey-100 border-0 outline-none text-[16px] sm:text-[14.5px] text-ink leading-[1.5] disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accion focus-visible:ring-offset-1";
const AYUDA = "text-[12px] text-grey-700 leading-[1.5]";

/**
 * «Nuevo caso» (SDD-0719 §4.7): un formulario de ticket, no una caja de chat. Al entrar el
 * caso, el formulario le cede el lugar a la confirmación con el número.
 *
 * Lo escrito no se pierde ante un error (SDD-0598) y un reintento no crea otro caso
 * (SDD-0599): el identificador del intento nace una vez y se repite hasta que el envío entra.
 * Los archivos suben aparte, directo al depósito, y aquí viajan solo sus identificadores.
 */
export function NuevoCasoForm({
  envios,
  descripcionInicial,
}: {
  envios: { id: string; code: string }[];
  /** Cuando llega desde un caso cerrado fuera de plazo: «Continuación del caso RC-…». */
  descripcionInicial?: string;
}) {
  const [state, formProps, pending] = useActionKeepingDraft(crearCasoAction, inicial, COPY.nuevo.noSeConfirmo);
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

  // El primer campo con error recibe el foco (FRM-01); los archivos que el servidor no
  // aceptó quedan marcados en la lista con su motivo.
  const { marcarRechazados } = archivos;
  // Cada respuesta del servidor se atiende una sola vez (foco, marcas y refresco).
  const atendido = useRef<CasoNuevoState | null>(null);
  useEffect(() => {
    if (atendido.current === state) return;
    atendido.current = state;
    if (state.fieldErrors) formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    if (state.archivosRechazados) marcarRechazados(state.archivosRechazados);
    if (state.ok) router.refresh();
  }, [state, router, marcarRechazados]);

  if (state.ok && state.codigo && state.casoId) {
    return <CasoRecibido state={state} />;
  }

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    if (archivos.subiendo || archivos.hayFallidos) {
      evento.preventDefault();
      setAviso(archivos.hayFallidos ? COPY.archivos.hayFallidos : COPY.archivos.esperaSubidas);
      return;
    }
    setAviso(null);
    // El intento viaja en el formulario: el mismo en cada reintento de este envío.
    if (campoDelIntento.current) campoDelIntento.current.value = intento.actual();
    formProps.onSubmit(evento);
  };

  const error = state.fieldErrors ?? {};

  return (
    <form ref={formulario} action={formProps.action} onSubmit={enviar} className="mt-6 flex flex-col gap-5">
      <input ref={campoDelIntento} type="hidden" name={CLIENT_REQUEST_FIELD} defaultValue="" />
      <input type="hidden" name="adjuntos" value={JSON.stringify(archivos.pedidos)} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="caso-tipo" className={ETIQUETA}>
          {COPY.nuevo.tipo}
        </label>
        <select
          id="caso-tipo"
          name="claim_type"
          required
          disabled={pending}
          defaultValue=""
          aria-invalid={error.claim_type ? true : undefined}
          aria-describedby={error.claim_type ? "caso-tipo-error" : undefined}
          className={CAMPO}
        >
          <option value="" disabled>
            {COPY.nuevo.tipoVacio}
          </option>
          {CLAIM_TYPE_OPTIONS.map((opcion) => (
            <option key={opcion.value} value={opcion.value}>
              {opcion.label}
            </option>
          ))}
        </select>
        {error.claim_type && <PortalFieldError id="caso-tipo-error">{error.claim_type}</PortalFieldError>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="caso-titulo" className={ETIQUETA}>
          {COPY.nuevo.tituloCampo}
        </label>
        <input
          id="caso-titulo"
          name="title"
          type="text"
          required
          minLength={3}
          maxLength={120}
          autoComplete="off"
          disabled={pending}
          aria-invalid={error.title ? true : undefined}
          aria-describedby={error.title ? "caso-titulo-ayuda caso-titulo-error" : "caso-titulo-ayuda"}
          className={CAMPO}
        />
        <span id="caso-titulo-ayuda" className={AYUDA}>
          {COPY.nuevo.tituloAyuda}
        </span>
        {error.title && <PortalFieldError id="caso-titulo-error">{error.title}</PortalFieldError>}
      </div>

      {envios.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="caso-envio" className={ETIQUETA}>
            {COPY.nuevo.envio}{" "}
            <span className="normal-case tracking-normal font-normal">{COPY.nuevo.opcional}</span>
          </label>
          <select id="caso-envio" name="shipment_id" disabled={pending} defaultValue="" className={CAMPO}>
            <option value="">{COPY.nuevo.envioVacio}</option>
            {envios.map((envio) => (
              <option key={envio.id} value={envio.id}>
                {envio.code}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="caso-descripcion" className={ETIQUETA}>
          {COPY.nuevo.queEsto}
        </label>
        <textarea
          id="caso-descripcion"
          name="description"
          required
          rows={5}
          maxLength={2000}
          disabled={pending}
          defaultValue={descripcionInicial}
          aria-invalid={error.description ? true : undefined}
          aria-describedby={
            error.description ? "caso-descripcion-ayuda caso-descripcion-error" : "caso-descripcion-ayuda"
          }
          className={`${CAMPO} resize-y`}
        />
        <span id="caso-descripcion-ayuda" className={AYUDA}>
          {COPY.nuevo.queEstoAyuda}
        </span>
        {error.description && <PortalFieldError id="caso-descripcion-error">{error.description}</PortalFieldError>}
      </div>

      <AdjuntosCampo
        etiqueta={COPY.nuevo.pruebas}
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

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href="/portal/soporte" className="btn btn-ghost">
          {COPY.nuevo.volver}
        </Link>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="btn btn-primary disabled:opacity-60 disabled:cursor-wait"
        >
          {pending ? COPY.nuevo.enviando : COPY.nuevo.enviar}
        </button>
      </div>
    </form>
  );
}

/**
 * La confirmación (SDD-0719 §4.7, punto 3): el número en grande y qué sigue. No promete un
 * plazo en horas (D-2 de la spec).
 */
function CasoRecibido({ state }: { state: CasoNuevoState }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  return (
    <section aria-labelledby="caso-recibido" className="mt-6">
      <div className="rounded-[16px] border border-grey-200 bg-white p-6 sm:p-8">
        <h2
          id="caso-recibido"
          ref={titulo}
          tabIndex={-1}
          className="text-[22px] font-bold text-ink leading-tight outline-none"
        >
          {COPY.recibido.titulo}
        </h2>
        <p className="mt-5 text-[12px] font-semibold tracking-[0.1em] uppercase text-grey-700">
          {COPY.recibido.esteEsTuNumero}
        </p>
        <p
          className="mt-1 text-[34px] sm:text-[40px] font-bold text-ink leading-none break-all"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
        >
          {state.codigo}
        </p>

        {state.replayed && <p className="mt-4 text-[13.5px] text-grey-700 leading-[1.5]">{COPY.recibido.yaEstaba}</p>}

        {state.archivosSinGuardar && state.archivosSinGuardar.length > 0 && (
          <PortalFieldError nivel="formulario" className="mt-4">
            {COPY.recibido.archivosSinGuardar}{" "}
            {state.archivosSinGuardar.map((a) => `${a.nombre}: ${textoDelMotivo(a.motivo)}`).join(" ")}
          </PortalFieldError>
        )}

        <h3 className="mt-6 text-[15px] font-bold text-ink">{COPY.recibido.queSigue}</h3>
        <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5 text-[14px] text-grey-700 leading-[1.55]">
          {COPY.recibido.pasos.map((paso) => (
            <li key={paso}>{paso}</li>
          ))}
        </ol>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link href={`/portal/soporte/caso/${state.casoId}`} className="btn btn-primary">
            {COPY.recibido.ver}
          </Link>
          <Link href="/portal/soporte" className="btn btn-ghost">
            {COPY.recibido.volver}
          </Link>
        </div>
      </div>
    </section>
  );
}
