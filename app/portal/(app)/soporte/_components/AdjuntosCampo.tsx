"use client";

import { useId, useRef } from "react";
import { ACCEPT_ARCHIVOS, pesoLegible } from "@/lib/portal/soporte-casos/archivos";
import { COPY, textoDelMotivo } from "@/lib/portal/soporte-casos/copy";
import type { Adjunto } from "./useAdjuntos";

/**
 * El campo de archivos de un caso (UPL-01, PRG-01): un botón que abre el selector del
 * teléfono (cámara, galería o archivos), las reglas a la vista antes de elegir, y una fila
 * por archivo con su estado. El avance es el real de la subida.
 *
 * No lleva `name`: los archivos no viajan en el formulario. Suben directo al depósito y el
 * formulario manda solo sus identificadores.
 */
export function AdjuntosCampo({
  etiqueta,
  textoDelBoton = COPY.archivos.elegir,
  adjuntos,
  anuncio,
  disabled,
  onAgregar,
  onQuitar,
  onReintentar,
}: {
  /** Etiqueta visible del grupo; sin ella, el botón es toda la etiqueta. */
  etiqueta?: string;
  textoDelBoton?: string;
  adjuntos: Adjunto[];
  anuncio: string;
  disabled?: boolean;
  onAgregar: (archivos: File[]) => void;
  onQuitar: (clave: string) => void;
  onReintentar: (clave: string) => void;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const reglasId = `${id}-reglas`;

  return (
    // Con etiqueta visible, el grupo la lleva como nombre: el lector de pantalla dice
    // «Pruebas: fotos, PDF o video» antes de «Agregar archivos».
    <div
      className="flex flex-col gap-2"
      role={etiqueta ? "group" : undefined}
      aria-labelledby={etiqueta ? `${id}-etiqueta` : undefined}
    >
      {etiqueta && (
        <span id={`${id}-etiqueta`} className="text-[11px] font-semibold tracking-[0.1em] uppercase text-grey-500">
          {etiqueta} <span className="text-grey-500 normal-case tracking-normal font-normal">{COPY.nuevo.opcional}</span>
        </span>
      )}

      <div>
        {/* El input va antes del label: `peer-focus-visible` solo mira a un hermano anterior. */}
        <input
          ref={entrada}
          id={id}
          type="file"
          multiple
          accept={ACCEPT_ARCHIVOS}
          disabled={disabled}
          aria-describedby={reglasId}
          className="peer sr-only"
          onChange={(evento) => {
            const elegidos = Array.from(evento.target.files ?? []);
            // Vaciar el valor deja volver a elegir el mismo archivo después de quitarlo.
            evento.target.value = "";
            if (elegidos.length > 0) onAgregar(elegidos);
          }}
        />
        <label
          htmlFor={id}
          className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-[8px] border-[1.5px] border-accion text-[14px] font-semibold text-accion-text transition-colors hover:bg-[var(--color-accion-tint)] peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-ink)] ${
            disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
          }`}
        >
          <ClipIcon />
          {textoDelBoton}
        </label>
      </div>

      <p id={reglasId} className="text-[12px] text-grey-700 leading-[1.5]">
        {COPY.archivos.reglas}
      </p>

      {adjuntos.length > 0 && (
        <ul aria-label={COPY.archivos.lista} className="flex flex-col gap-2">
          {adjuntos.map((adjunto) => (
            <FilaDeAdjunto
              key={adjunto.clave}
              adjunto={adjunto}
              disabled={disabled}
              onQuitar={() => {
                onQuitar(adjunto.clave);
                entrada.current?.focus();
              }}
              onReintentar={() => onReintentar(adjunto.clave)}
            />
          ))}
        </ul>
      )}

      {/* Un solo anuncio por hecho (listo, falló): no se lee cada porcentaje (LOD-01). */}
      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>
    </div>
  );
}

function FilaDeAdjunto({
  adjunto,
  disabled,
  onQuitar,
  onReintentar,
}: {
  adjunto: Adjunto;
  disabled?: boolean;
  onQuitar: () => void;
  onReintentar: () => void;
}) {
  const mal = adjunto.estado === "fallo" || adjunto.estado === "rechazado";
  const estado =
    adjunto.estado === "en_cola"
      ? COPY.archivos.enCola
      : adjunto.estado === "subiendo"
        ? COPY.archivos.subiendo(adjunto.progreso)
        : adjunto.estado === "listo"
          ? COPY.archivos.listo
          : adjunto.estado === "fallo"
            ? COPY.archivos.fallo
            : COPY.archivos.rechazado;

  return (
    <li className="rounded-[10px] border border-grey-200 bg-white px-3.5 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold text-ink break-words">{adjunto.nombre}</div>
          <div className={`mt-0.5 flex items-start gap-1.5 text-[12.5px] leading-[1.45] ${mal ? "text-status-danger" : "text-grey-700"}`}>
            {mal && <AlertaIcon />}
            {adjunto.estado === "listo" && <ListoIcon />}
            <span>
              {estado}
              {mal && adjunto.motivo ? `: ${textoDelMotivo(adjunto.motivo)}` : ""}
              {!mal && adjunto.peso > 0 ? ` · ${pesoLegible(adjunto.peso)}` : ""}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {adjunto.estado === "fallo" && (
            <button
              type="button"
              disabled={disabled}
              onClick={onReintentar}
              aria-label={COPY.archivos.reintentar(adjunto.nombre)}
              className="min-h-[44px] px-2.5 rounded-[8px] text-[13px] font-semibold text-accion-text hover:text-accion-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)] disabled:opacity-60"
            >
              {COPY.archivos.reintentarCorto}
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={onQuitar}
            aria-label={COPY.archivos.quitar(adjunto.nombre)}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-[8px] text-grey-700 hover:bg-grey-100 hover:text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)] disabled:opacity-60"
          >
            <QuitarIcon />
          </button>
        </div>
      </div>
      {adjunto.estado === "subiendo" && (
        <div
          role="progressbar"
          aria-label={COPY.archivos.progreso(adjunto.nombre)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={adjunto.progreso}
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-grey-200"
        >
          <div
            className="h-full rounded-full bg-accion transition-[width] duration-150 motion-reduce:transition-none"
            style={{ width: `${adjunto.progreso}%` }}
          />
        </div>
      )}
    </li>
  );
}

const TRAZO = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function ClipIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={16} height={16} {...TRAZO}>
      <path d="m20.5 11.5-8.4 8.4a5.5 5.5 0 0 1-7.8-7.8l8.5-8.4a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.4a1.8 1.8 0 0 1-2.6-2.6l7.8-7.7" />
    </svg>
  );
}
function QuitarIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={16} height={16} {...TRAZO}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}
function AlertaIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="mt-[2px] h-3.5 w-3.5 shrink-0" {...TRAZO} strokeWidth={1.6}>
      <path d="M8 2.2 1.6 13.2h12.8L8 2.2ZM8 6.4v3.2M8 11.6h.01" />
    </svg>
  );
}
function ListoIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="mt-[2px] h-3.5 w-3.5 shrink-0 text-status-success" {...TRAZO} strokeWidth={1.8}>
      <path d="m3 8.5 3.2 3.2L13 5" />
    </svg>
  );
}
