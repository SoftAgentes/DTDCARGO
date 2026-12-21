"use client";

/**
 * SDD-0718 — Las ventanas flotantes de «Facturar» en Embarques (Sam, 2026-12-01: «que sean siempre
 * flotantes»; «si va a editar, sí que abra otra ventana»).
 *
 *  · `Previsualizacion`: la factura tal como saldría, con los montos guardados de la pre-orden (los que
 *    emite la RPC 0569). No emite. Resalta las líneas que cambiaron respecto de la pre-orden al abrirla.
 *  · `EditorPreorden`: una segunda ventana encima. Concepto, cantidad y precio por línea, con el mismo
 *    editor de líneas que Facturación (selector del catálogo, `linesToDraft`/`draftToLines`,
 *    `NumericInput`) y el total en vivo con `calcInvoiceTotals` y el IVA del tenant. Guardar persiste en
 *    la pre-orden; no emite.
 *  · `UltimoSi`: el cliente y el total grande, el aviso del portal y la contabilidad, «Volver» y «Sí,
 *    emitir». Es el único botón que emite (la doble confirmación de la 0674).
 *  · `ListaFacturarTodo`: §5, los clientes pendientes con su total y «Revisar».
 *
 * Todas usan `useDialogA11y`: foco atrapado, Esc que cierra solo la de arriba y foco devuelto al cerrar.
 * En pantalla se dice «pre-orden», nunca «borrador».
 */

import { elegirConCarga } from "@/lib/studio/carga-nota";
import { useTarifasVolumen } from "../../facturacion/_components/useTarifasVolumen";
import { AjustesLinea } from "../../facturacion/_components/AjustesLinea";
import { SelectorItem } from "../../facturacion/_components/SelectorItem";
import { useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { fmtNumero } from "@/lib/shared/cifras";
import { fmtUsd } from "@/lib/money";
import {
  calcInvoiceTotals,
  errorDeDescuentos,
  draftToLines,
  linesToDraft,
  type DraftInvoiceLine,
  type InvoiceLine,
} from "@/lib/studio/invoice-types";
import type { ClienteDeContenedor } from "@/lib/studio/embarques-contenedores";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { useDialogA11y } from "@/app/studio/_components/ui/drawer/useDialogA11y";
import { Icon } from "@/app/studio/_components/icons";
import type { IvaDeEdicion, PreordenParaFacturar } from "../preorden-actions";

// ── Lo puro ──────────────────────────────────────────────────

function mismaLinea(a: InvoiceLine, b: InvoiceLine): boolean {
  return a.desc === b.desc && Number(a.qty) === Number(b.qty) && Number(a.unitPrice) === Number(b.unitPrice);
}

/**
 * Qué líneas de `ahora` no estaban en `antes` (misma descripción, cantidad y precio) y cuántas de
 * `antes` ya no están. Cada línea de `antes` empareja una sola vez.
 */
export function compararLineas(
  antes: InvoiceLine[],
  ahora: InvoiceLine[],
): { cambiadas: boolean[]; quitadas: number } {
  const libres = antes.map(() => true);
  const cambiadas = ahora.map((l) => {
    const i = antes.findIndex((a, k) => libres[k] && mismaLinea(a, l));
    if (i === -1) return true;
    libres[i] = false;
    return false;
  });
  return { cambiadas, quitadas: libres.filter(Boolean).length };
}

/** Importe de una línea, redondeado como `calcInvoiceTotals`. */
function importe(l: InvoiceLine): number {
  return Math.round((Number(l.qty) || 0) * (Number(l.unitPrice) || 0) * 100) / 100;
}

/** Se emite desde Embarques solo en USD y con total mayor que 0 (lo exige la RPC 0569). */
export function preordenEmitible(p: PreordenParaFacturar): boolean {
  return p.currency === "USD" && p.total > 0;
}

function datosDeCliente(c: ClienteDeContenedor): string {
  return `${fmtNumero(c.stats.count)} envíos · ${fmtNumero(c.cajas ?? 0)} cajas · ${fmtNumero(c.stats.totalCbm, { min: 2, max: 2 })} m³`;
}

// ── La ventana flotante ──────────────────────────────────────

/**
 * Una ventana flotante: título fijo arriba, cuerpo que se desplaza solo y barra de acciones fija abajo, siempre
 * a la vista aunque la lista sea larga. Con varias ventanas apiladas solo la de abajo pinta el velo y el
 * desenfoque (`hayDebajo` en las de arriba), para que no se acumulen.
 */
function Flotante({
  titulo,
  onCerrar,
  pending,
  initialFocusRef,
  anchoMax,
  testId,
  hayDebajo = false,
  acciones,
  children,
}: {
  titulo: ReactNode;
  onCerrar: () => void;
  pending: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  anchoMax: number;
  testId: string;
  /** Hay otra ventana de Facturar debajo: esta no repite el velo. */
  hayDebajo?: boolean;
  /** Barra de acciones, fija al pie. */
  acciones: ReactNode;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const tituloId = useId();
  useDialogA11y(panelRef, { onClose: onCerrar, pending, initialFocusRef });
  return (
    <div
      data-velo={hayDebajo ? "false" : "true"}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: hayDebajo ? "transparent" : "var(--scrim)",
        backdropFilter: hayDebajo ? undefined : "var(--scrim-blur)",
        WebkitBackdropFilter: hayDebajo ? undefined : "var(--scrim-blur)",
        // El sistema no define una escala de capas: queda por encima del aviso (150) y de los paneles (<= 99).
        zIndex: 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--s-4)",
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
        data-testid={testId}
        className="fact-win"
        style={{
          background: "var(--bg-surface)",
          color: "var(--ink)",
          width: "100%",
          maxWidth: anchoMax,
          maxHeight: "calc(100dvh - 2 * var(--s-4))",
          overflow: "hidden",
          borderRadius: "var(--r-lg)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-pop)",
          padding: "var(--s-5)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--s-3)",
        }}
      >
        <h2 id={tituloId} className="studio-display" style={{ margin: 0, font: "800 var(--t-seccion)/1.2 var(--f-display)" }}>
          {titulo}
        </h2>
        <div
          data-testid="flotante-cuerpo"
          // Con teclado, Firefox solo desplaza un contenedor con scroll si es enfocable.
          tabIndex={0}
          role="region"
          aria-labelledby={tituloId}
          style={{
            flex: "1 1 auto",
            minHeight: 0,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "var(--s-3)",
            // Deja ver el anillo de foco de los bordes sin recortarlo.
            padding: "2px",
          }}
        >
          {children}
        </div>
        <div data-testid="flotante-acciones" style={ACCIONES}>
          {acciones}
        </div>
        {/* En móvil (< 768 px) los botones de estas ventanas miden 44 px de alto; el sistema de botones no cambia. */}
        <style>{`
          @media (max-width: 767.98px) {
            .fact-win .studio-btn { min-height: 44px; }
          }
        `}</style>
      </div>
    </div>
  );
}

const TH = {
  font: "700 var(--t-piso)/1 var(--f-sans)",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  color: "var(--ink-soft)",
  textAlign: "right" as const,
  padding: "var(--s-2)",
  whiteSpace: "nowrap" as const,
};
const TD = {
  font: "500 var(--t-cuerpo-compacto)/1.3 var(--f-mono)",
  color: "var(--ink)",
  textAlign: "right" as const,
  padding: "var(--s-2)",
  borderTop: "1px solid var(--border)",
  whiteSpace: "nowrap" as const,
  verticalAlign: "top" as const,
};
const FILA_TOTAL = { display: "flex", justifyContent: "space-between", gap: "var(--s-3)", font: "500 var(--t-cuerpo-compacto)/1.4 var(--f-sans)" };
const ACCIONES = { display: "flex", flexWrap: "wrap" as const, justifyContent: "flex-end", gap: "var(--s-2)", flex: "0 0 auto" };

// ── Previsualización ─────────────────────────────────────────

export function Previsualizacion({
  cliente,
  contenedor,
  preorden,
  cargando,
  error,
  original,
  nueva,
  onCancelar,
  onEditar,
  onFacturar,
  hayDebajo = false,
}: {
  cliente: ClienteDeContenedor;
  contenedor: string;
  preorden: PreordenParaFacturar | null;
  cargando: boolean;
  error?: string;
  /** Líneas de la pre-orden al abrirla; `null` si se creó en esta ventana. */
  original: InvoiceLine[] | null;
  /** La pre-orden se creó ahora (el cliente no tenía). */
  nueva: boolean;
  onCancelar: () => void;
  onEditar: () => void;
  onFacturar: () => void;
  /** Hay otra ventana debajo (la lista de «Facturar todo»): sin velo propio. */
  hayDebajo?: boolean;
}) {
  const cancelarRef = useRef<HTMLButtonElement | null>(null);
  const [vistaCliente, setVistaCliente] = useState(false);
  const comparacion = preorden && original ? compararLineas(original, preorden.lines) : null;
  const huboCambios = !!comparacion && (comparacion.cambiadas.some(Boolean) || comparacion.quitadas > 0);
  const emitible = !!preorden && preordenEmitible(preorden);

  return (
    <Flotante
      titulo={`Previsualización · ${cliente.clientName}`}
      onCerrar={onCancelar}
      pending={false}
      initialFocusRef={cancelarRef}
      anchoMax={800}
      testId="previsualizacion"
      hayDebajo={hayDebajo}
      acciones={
        <>
          <button ref={cancelarRef} type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={onCancelar}>
            Cancelar
          </button>
          <button
            type="button"
            className="studio-btn studio-btn-sm"
            onClick={onEditar}
            disabled={!preorden || preorden.currency !== "USD"}
          >
            Editar ítems y precios
          </button>
          <button type="button" className="studio-btn studio-btn-sm studio-btn-primary" onClick={onFacturar} disabled={!emitible}>
            Facturar
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--s-2)" }}>
        <Badge tone="info" size="sm">
          PREVISUALIZACIÓN
        </Badge>
        <span style={{ font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
          {vistaCliente ? "Vista previa sin emitir" : "La nota de entrega se emite al confirmar «Sí, emitir»."}
          {!vistaCliente && preorden && ` Pre-orden ${preorden.invoiceCode}`}
        </span>
        <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
          aria-pressed={vistaCliente} disabled={!preorden} onClick={() => setVistaCliente(v => !v)}>
          {vistaCliente ? "Volver a revisión" : "Vista del cliente"}
        </button>
      </div>

      <article aria-label="Nota de entrega" style={{
        display: "flex", flexDirection: "column", gap: "var(--s-4)", padding: "clamp(12px, 3vw, 28px)",
        background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: "var(--r-md)",
      }}>
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between",
          borderBottom: "2px solid var(--ink)", paddingBottom: "var(--s-3)", gap: "var(--s-2)" }}>
          <strong style={{ font: "800 var(--t-seccion)/1.2 var(--f-display)" }}>DTD Cargo</strong>
          <span style={{ font: "700 var(--t-tarjeta)/1.3 var(--f-sans)" }}>Nota de entrega · Sin emitir</span>
        </header>
        <dl
          style={{
            margin: 0,
            display: "grid",
            gridTemplateColumns: "max-content 1fr",
            columnGap: "var(--s-3)",
            rowGap: "var(--s-1)",
            font: "500 var(--t-cuerpo-compacto)/1.4 var(--f-sans)",
          }}
        >
          <dt style={{ color: "var(--ink-soft)" }}>Cliente</dt>
          <dd style={{ margin: 0 }}>
            {cliente.clientName}{" "}
            <span style={{ font: "700 var(--t-caption)/1 var(--f-mono)" }}>{cliente.clientMarkbox}</span>
          </dd>
          <dt style={{ color: "var(--ink-soft)" }}>Contenedor</dt>
          <dd style={{ margin: 0 }}>{contenedor}</dd>
          <dt style={{ color: "var(--ink-soft)" }}>Carga</dt>
          <dd style={{ margin: 0 }}>{datosDeCliente(cliente)}</dd>
        </dl>

        {cargando && !preorden && (
          <p role="status" style={{ margin: 0, font: "500 var(--t-cuerpo-compacto)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
            Cargando la pre-orden…
          </p>
        )}

        {preorden && (
          <>
            {!vistaCliente && huboCambios && (
              <p data-testid="nota-cambios" style={{ margin: 0, font: "600 var(--t-caption)/1.4 var(--f-sans)" }}>
                <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "var(--accion-tint)", border: "1px solid var(--border)", marginRight: "var(--s-2)" }} />
                Resaltado: lo que cambiaste respecto de la pre-orden
                {comparacion && comparacion.quitadas > 0
                  ? ` (quitaste ${comparacion.quitadas === 1 ? "1 línea" : `${comparacion.quitadas} líneas`})`
                  : ""}
                .
              </p>
            )}
            {!vistaCliente && nueva && (
              <p style={{ margin: 0, font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                Pre-orden nueva: el cliente no tenía una en este contenedor.
              </p>
            )}
            <div style={{ overflowX: "auto" }}>
              <table
                aria-label="Líneas de la factura"
                style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}
              >
                <thead>
                  <tr>
                    <th scope="col" style={{ ...TH, textAlign: "left" }}>Concepto</th>
                    <th scope="col" style={TH}>Cantidad</th>
                    <th scope="col" style={TH}>Precio</th>
                    <th scope="col" style={TH}>Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {preorden.lines.map((l, i) => {
                    const cambiada = !vistaCliente && !!comparacion?.cambiadas[i];
                    const fondo = cambiada ? { background: "var(--accion-tint)" } : {};
                    return (
                      <tr key={i} data-cambiada={cambiada ? "true" : undefined}>
                        <td style={{ ...TD, ...fondo, font: "500 var(--t-cuerpo-compacto)/1.35 var(--f-sans)", textAlign: "left", whiteSpace: "normal" }}>
                          {l.desc}{l.unit && ` · ${l.unit}`}
                          {cambiada && (
                            <span
                              data-testid="marca-cambiada"
                              style={{
                                display: "inline-block",
                                marginLeft: "var(--s-2)",
                                padding: "1px 6px",
                                border: "1px solid var(--border)",
                                borderRadius: "var(--r-sm)",
                                font: "700 var(--t-piso)/1.4 var(--f-sans)",
                                color: "var(--ink)",
                                verticalAlign: "middle",
                              }}
                            >
                              Cambiada
                            </span>
                          )}
                        </td>
                        <td style={{ ...TD, ...fondo }}>{fmtNumero(l.qty, { max: 4 })}</td>
                        <td style={{ ...TD, ...fondo }}>{fmtUsd(l.unitPrice)}</td>
                        <td style={{ ...TD, ...fondo }}>{fmtUsd(importe(l))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-1)", marginLeft: "auto", minWidth: 240 }}>
              <div style={FILA_TOTAL}>
                <span>{preorden.lines.some(l => l.descuento) ? "Subtotal con descuentos" : "Subtotal"}</span>
                <span data-testid="preview-base" style={{ font: "600 var(--t-cuerpo-compacto)/1.4 var(--f-mono)" }}>{fmtUsd(preorden.base)}</span>
              </div>
              <div style={FILA_TOTAL}>
                <span>IVA{preorden.ivaRate > 0 ? ` ${fmtNumero(preorden.ivaRate)} %` : ""}</span>
                <span data-testid="preview-iva" style={{ font: "600 var(--t-cuerpo-compacto)/1.4 var(--f-mono)" }}>{fmtUsd(preorden.iva)}</span>
              </div>
              <div style={{ ...FILA_TOTAL, font: "800 var(--t-tarjeta)/1.3 var(--f-sans)", borderTop: "1px solid var(--border)", paddingTop: "var(--s-2)" }}>
                <span>Total</span>
                <span data-testid="preview-total" style={{ font: "800 var(--t-seccion)/1.2 var(--f-mono)" }}>{fmtUsd(preorden.total)}</span>
              </div>
            </div>

            {!preorden.cuadra && (
              <Aviso tono="atencion" titulo="Los montos guardados no cuadran con las líneas">
                Se emite el total guardado. Para recalcularlo, abre «Editar ítems y precios» y guarda.
              </Aviso>
            )}
            {!emitible && (
              <Aviso tono="atencion" titulo="Esta pre-orden no se puede emitir desde aquí">
                {preorden.currency !== "USD"
                  ? "Está en otra moneda: corrígela en Facturación."
                  : "El total tiene que ser mayor que 0: corrige los ítems y precios."}
              </Aviso>
            )}
          </>
        )}

      </article>
      {error && (
        <Aviso tono="error" compacto>
          {error}
        </Aviso>
      )}

    </Flotante>
  );
}

// ── Editor ───────────────────────────────────────────────────

export function EditorPreorden({
  cliente,
  lineas,
  iva,
  nueva,
  pending,
  error,
  onDescartar,
  onGuardar,
  cargando = false,
  hayDebajo = true,
}: {
  cliente: ClienteDeContenedor;
  /** Líneas de partida: las de la pre-orden, o ninguna si el cliente no tiene (§4). */
  lineas: InvoiceLine[];
  /** IVA con que se guardará (el del tenant, como `updateInvoice`). `null` mientras se lee. */
  iva: IvaDeEdicion | null;
  nueva: boolean;
  pending: boolean;
  error?: string;
  onDescartar: () => void;
  onGuardar: (lineas: InvoiceLine[]) => void;
  /** Se lee el IVA o se relee la pre-orden (tras un conflicto): «Guardar» espera. */
  cargando?: boolean;
  /** Hay otra ventana debajo; el editor casi siempre va sobre la previsualización. */
  hayDebajo?: boolean;
}) {
  const [originalDraft, setDraft] = useState<DraftInvoiceLine[]>(() => linesToDraft(lineas));
  const { lineas: draft, aviso: avisoTarifa } = useTarifasVolumen(originalDraft, "USD");
  const [errorLocal, setErrorLocal] = useState<string | undefined>();
  const primerCampoRef = useRef<HTMLButtonElement | null>(null);
  const carga = { envios: cliente.shipments, cajas: cliente.cajasPorEnvio };
  const editorRef = useRef<HTMLDivElement>(null);
  const calculadas = draftToLines(draft);
  const totals = iva ? calcInvoiceTotals({ lines: calculadas, ivaRate: iva.ivaRate, ivaOn: iva.ivaOn }) : null;

  function cambiar(i: number, patch: Partial<DraftInvoiceLine>) {
    setErrorLocal(undefined);
    setDraft((d) => d.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  }
  function agregar() {
    setDraft((d) => [...d, { desc: "", qty: "1", unitPrice: "" }]);
  }
  function quitar(i: number) {
    setDraft((d) => (d.length === 1 ? d : d.filter((_, k) => k !== i)));
  }
  function guardar() {
    if (cargando || avisoTarifa) return;
    const invalido = editorRef.current?.querySelector<HTMLInputElement>("input:invalid");
    if (invalido) {
      invalido.reportValidity();
      return;
    }
    const lines = calculadas;
    const fallo = errorDeDescuentos(lines);
    if (fallo) return setErrorLocal(fallo);
    if (lines.length === 0) {
      setErrorLocal("Agrega al menos una línea con concepto y precio.");
      return;
    }
    if (draft.some(l => !l.desc.trim())) {
      setErrorLocal("Elige un ítem para cada línea o quita las líneas vacías.");
      return;
    }
    if (lines.every((l) => l.qty * l.unitPrice <= 0)) {
      setErrorLocal("El total de las líneas debe ser mayor que 0.");
      return;
    }
    setErrorLocal(undefined);
    onGuardar(lines);
  }

  const mensaje = errorLocal ?? avisoTarifa ?? error;
  // Por qué «Guardar» está apagado cuando no es por un guardado en curso.
  const avisoLectura = pending
    ? null
    : cargando && !iva
      ? "Leyendo IVA… «Guardar» se activa cuando termine."
      : cargando
        ? "Releyendo la pre-orden… «Guardar» se activa cuando termine."
        : !iva
          ? "No se pudo leer el IVA: «Guardar» no está disponible. Descarta y vuelve a abrir esta ventana."
          : null;

  return (
    <Flotante
      titulo={nueva ? `Ítems y precios · ${cliente.clientName} (pre-orden nueva)` : `Editar ítems y precios · ${cliente.clientName}`}
      onCerrar={() => {
        if (!pending) onDescartar();
      }}
      pending={pending}
      initialFocusRef={primerCampoRef}
      anchoMax={760}
      testId="editor-preorden"
      hayDebajo={hayDebajo}
      acciones={
        <>
          <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={onDescartar} disabled={pending}>
            Descartar cambios
          </button>
          <button
            type="button"
            className="studio-btn studio-btn-sm studio-btn-primary"
            onClick={guardar}
            disabled={pending || !iva || cargando || !!avisoTarifa}
            aria-busy={pending || undefined}
          >
            {pending ? "Guardando…" : "Guardar y volver a la previsualización"}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, font: "400 var(--t-cuerpo-compacto)/1.5 var(--f-sans)", color: "var(--ink-soft)" }}>
        {nueva
          ? "El cliente no tiene pre-orden en este contenedor. Al guardar se crea, sin emitir, y vuelves a la previsualización."
          : "Los cambios se guardan en la pre-orden, sin emitir, y vuelves a la previsualización."}
      </p>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div className="studio-eyebrow">Líneas</div>
        <button type="button" className="studio-btn studio-btn-ghost studio-btn-xs" onClick={agregar} disabled={pending}>
          + Agregar línea
        </button>
      </div>
      <div ref={editorRef} style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {draft.map((l, idx) => {
          return (
            <div key={idx} className="fact-linea">
              <SelectorItem foco={idx === 0 ? primerCampoRef : undefined}
                linea={l} moneda="USD" etiqueta={`Concepto línea ${idx + 1}`}
                bloqueado={pending} elegir={patch => cambiar(idx, elegirConCarga(l, patch, carga))} />
              <NumericInput
                type="count"
                min={0}
                placeholder="1"
                disabled={pending}
                value={l.qty === "" ? null : Number(l.qty)}
                onChange={(v) => cambiar(idx, { qty: v != null ? String(v) : "", carga: undefined })}
                aria-label={`Cantidad línea ${idx + 1}`}
              />
              <NumericInput
                type="currency"
                currency="USD"
                min={0}
                placeholder="0,00"
                // SDD-0726 · el precio del catálogo es sugerido: se puede ajustar por carga.
                disabled={pending || !l.desc}
                value={l.unitPrice === "" ? null : Number(l.unitPrice)}
                onChange={(v) => cambiar(idx, { unitPrice: v != null ? String(v) : "", precioManual: true })}
                aria-label={`Precio línea ${idx + 1}`}
              />
              <button
                type="button"
                onClick={() => quitar(idx)}
                disabled={pending || draft.length === 1}
                aria-label={`Quitar línea ${idx + 1}`}
                title="Quitar línea"
                className="fact-quitar"
                style={{
                  display: "grid",
                  placeItems: "center",
                  borderRadius: "var(--r-sm)",
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface)",
                  color: draft.length === 1 ? "var(--ink-soft)" : "var(--danger)",
                  cursor: draft.length === 1 ? "not-allowed" : "pointer",
                }}
              >
                {Icon.trash(13)}
              </button>
              <AjustesLinea filas={draft} indice={idx} moneda="USD" carga={carga}
                bloqueado={pending} cambiar={patch => cambiar(idx, patch)} />
            </div>
          );
        })}
      </div>

      <style>{`
        .fact-linea { display: grid; grid-template-columns: 1fr 90px 130px 28px; gap: var(--s-2); align-items: start; }
        .fact-quitar { height: 38px; }
        @media (max-width: 767.98px) {
          .fact-linea { grid-template-columns: 1fr 90px 130px 44px; }
          .fact-quitar { height: 44px; width: 44px; }
        }
        /* Por debajo de 480 px: el concepto en su fila; cantidad, precio y quitar en la siguiente. */
        @media (max-width: 479.98px) {
          .fact-linea { grid-template-columns: 1fr 1fr 44px; }
          .fact-linea > .fact-concepto { grid-column: 1 / -1; }
          .fact-quitar { height: 44px; width: 44px; }
        }
      `}</style>

      {totals && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-1)", marginLeft: "auto", minWidth: 240 }}>
          <div style={FILA_TOTAL}>
            <span>{calculadas.some(l => l.descuento) ? "Subtotal con descuentos" : "Subtotal"}</span>
            <span data-testid="editor-base" style={{ font: "600 var(--t-cuerpo-compacto)/1.4 var(--f-mono)" }}>{fmtUsd(totals.base)}</span>
          </div>
          <div style={FILA_TOTAL}>
            <span>IVA{iva && iva.ivaOn ? ` ${fmtNumero(iva.ivaRate)} %` : ""}</span>
            <span data-testid="editor-iva" style={{ font: "600 var(--t-cuerpo-compacto)/1.4 var(--f-mono)" }}>{fmtUsd(totals.iva)}</span>
          </div>
          <div style={{ ...FILA_TOTAL, font: "800 var(--t-tarjeta)/1.3 var(--f-sans)", borderTop: "1px solid var(--border)", paddingTop: "var(--s-2)" }}>
            <span>Total</span>
            <span data-testid="editor-total" style={{ font: "800 var(--t-tarjeta)/1.2 var(--f-mono)" }}>{fmtUsd(totals.total)}</span>
          </div>
        </div>
      )}

      {avisoLectura && (
        <p role="status" data-testid="editor-lectura" style={{ margin: 0, font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
          {avisoLectura}
        </p>
      )}

      {mensaje && (
        <Aviso tono="error" compacto>
          {mensaje}
        </Aviso>
      )}

    </Flotante>
  );
}

// ── Último sí ────────────────────────────────────────────────

export function UltimoSi({
  filas,
  contenedor,
  pending,
  cargando = false,
  error,
  onVolver,
  onEmitir,
}: {
  filas: { cliente: ClienteDeContenedor; preorden: PreordenParaFacturar }[];
  contenedor: string;
  pending: boolean;
  /** Se relee la pre-orden (tras un conflicto): no se emite con la versión vieja. */
  cargando?: boolean;
  error?: string;
  onVolver: () => void;
  onEmitir: () => void;
}) {
  const volverRef = useRef<HTMLButtonElement | null>(null);
  const n = filas.length;
  const totalCentavos = filas.reduce((s, f) => s + Math.round(f.preorden.total * 100), 0);
  return (
    <Flotante
      titulo={n === 1 ? "¿Emitir la factura?" : `¿Emitir las ${n} facturas?`}
      onCerrar={onVolver}
      pending={pending}
      initialFocusRef={volverRef}
      anchoMax={480}
      testId="ultimo-si"
      hayDebajo
      acciones={
        <>
          <button ref={volverRef} type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={onVolver} disabled={pending}>
            Volver
          </button>
          <button
            type="button"
            className="studio-btn studio-btn-sm studio-btn-primary"
            onClick={onEmitir}
            disabled={pending || cargando || filas.length === 0}
            aria-busy={pending || cargando || undefined}
          >
            {pending ? "Emitiendo…" : "Sí, emitir"}
          </button>
        </>
      }
    >
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {filas.map(({ cliente: c, preorden }) => (
          <li
            key={c.groupKey}
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--r-md)",
              padding: "var(--s-2) var(--s-3)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: "var(--s-2)",
            }}
          >
            <span style={{ font: "600 var(--t-cuerpo-compacto)/1.3 var(--f-sans)" }}>
              {c.clientName} <span style={{ font: "700 var(--t-piso)/1 var(--f-mono)" }}>{c.clientMarkbox}</span>
              <span style={{ display: "block", font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                {contenedor} · Pre-orden {preorden.invoiceCode}
              </span>
              <span style={{ display: "block", font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                {datosDeCliente(c)}
              </span>
            </span>
            <span
              data-testid="monto-grande"
              style={{ font: `800 ${n === 1 ? "var(--t-pantalla)" : "var(--t-seccion)"}/1.1 var(--f-mono)`, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
            >
              {fmtUsd(preorden.total)}
            </span>
          </li>
        ))}
      </ul>
      {n > 1 && (
        <p style={{ margin: 0, font: "700 var(--t-cuerpo)/1.3 var(--f-sans)", textAlign: "right" }}>
          Total: <span data-testid="monto-total" style={{ font: "800 var(--t-seccion)/1.1 var(--f-mono)" }}>{fmtUsd(totalCentavos / 100)}</span>
        </p>
      )}
      <Aviso tono="atencion" titulo="Va al portal del cliente y a la contabilidad">
        {n === 1 ? "La pre-orden pasa a factura" : `Las ${n} pre-órdenes pasan a factura`} en dólares, a nombre del
        cliente (o de su aliado raíz). Para corregirla después hay que anularla en Facturación.
      </Aviso>
      {error && (
        <Aviso tono="error" compacto>
          {error}
        </Aviso>
      )}
    </Flotante>
  );
}

// ── «Facturar todo» ──────────────────────────────────────────

export function ListaFacturarTodo({
  contenedor,
  filas,
  cargando,
  error,
  onCerrar,
  onRevisar,
  onFacturar,
  onReintentar,
}: {
  contenedor: string;
  /** Clientes pendientes; `preorden` null = no tiene (o todavía se lee). */
  filas: { cliente: ClienteDeContenedor; preorden: PreordenParaFacturar | null; tienePreorden: boolean }[];
  cargando: boolean;
  error?: string;
  onCerrar: () => void;
  onRevisar: (c: ClienteDeContenedor) => void;
  onFacturar: () => void;
  /** Solo si falló la lectura: vuelve a leer sin cerrar la ventana. */
  onReintentar?: () => void;
}) {
  const cerrarRef = useRef<HTMLButtonElement | null>(null);
  const emitibles = filas.filter((f) => f.preorden && preordenEmitible(f.preorden));
  const total = emitibles.reduce((s, f) => s + Math.round((f.preorden?.total ?? 0) * 100), 0) / 100;
  const sinPreorden = filas.filter((f) => !f.tienePreorden).length;
  return (
    <Flotante
      titulo={`Facturar todo · ${contenedor}`}
      onCerrar={onCerrar}
      pending={false}
      initialFocusRef={cerrarRef}
      anchoMax={640}
      testId="facturar-todo"
      acciones={
        <>
          <button ref={cerrarRef} type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={onCerrar}>
            Cancelar
          </button>
          {onReintentar && (
            <button type="button" className="studio-btn studio-btn-sm" onClick={onReintentar} disabled={cargando}>
              Reintentar
            </button>
          )}
          <button
            type="button"
            className="studio-btn studio-btn-sm studio-btn-primary"
            onClick={onFacturar}
            disabled={emitibles.length === 0 || cargando}
          >
            {emitibles.length === 1 ? "Facturar 1 pre-orden" : `Facturar ${emitibles.length} pre-órdenes`}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, font: "400 var(--t-cuerpo-compacto)/1.5 var(--f-sans)", color: "var(--ink-soft)" }}>
        «Revisar» abre la previsualización del cliente, donde puedes corregir ítems y precios. Nada se emite hasta «Sí, emitir».
      </p>
      <table aria-label="Clientes pendientes" style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr>
            <th scope="col" style={{ ...TH, textAlign: "left" }}>Cliente</th>
            <th scope="col" style={TH}>Total</th>
            <th scope="col" style={TH}>
              <span className="studio-sr-only">Acción</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ cliente: c, preorden, tienePreorden }) => (
            <tr key={c.groupKey}>
              <th scope="row" style={{ ...TD, font: "600 var(--t-cuerpo-compacto)/1.3 var(--f-sans)", textAlign: "left", whiteSpace: "normal" }}>
                {c.clientName} <span style={{ font: "700 var(--t-piso)/1 var(--f-mono)" }}>{c.clientMarkbox}</span>
              </th>
              <td style={TD}>
                {preorden ? (
                  fmtUsd(preorden.total)
                ) : tienePreorden ? (
                  cargando ? "…" : "—"
                ) : (
                  <span style={{ font: "500 var(--t-caption)/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>Sin pre-orden</span>
                )}
              </td>
              <td style={TD}>
                <button
                  type="button"
                  className="studio-btn studio-btn-sm"
                  onClick={() => onRevisar(c)}
                  aria-label={`Revisar ${c.clientName}`}
                >
                  Revisar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {sinPreorden > 0 && (
        <p style={{ margin: 0, font: "500 var(--t-caption)/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
          {sinPreorden === 1 ? "Un cliente no tiene" : `${sinPreorden} clientes no tienen`} pre-orden: no se emite hasta que
          cargues sus ítems con «Revisar».
        </p>
      )}
      {emitibles.length > 0 && (
        <p style={{ margin: 0, font: "700 var(--t-cuerpo)/1.3 var(--f-sans)", textAlign: "right" }}>
          A emitir: <span style={{ font: "800 var(--t-seccion)/1.1 var(--f-mono)" }}>{fmtUsd(total)}</span>
        </p>
      )}
      {error && (
        <Aviso tono="error" compacto>
          {error}
        </Aviso>
      )}
    </Flotante>
  );
}
