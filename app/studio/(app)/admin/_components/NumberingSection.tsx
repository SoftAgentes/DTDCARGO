"use client";

/**
 * NumberingSection - sección "Numeración & legal" del admin (SDD-0122, SDD-0728).
 *
 * 3 tarjetas:
 *   1. Numeración de notas de entrega → editable: prefijo (por defecto NT) y
 *      relleno con ceros (1 a 6). El correlativo no lleva año.
 *   2. Formatos de numeración → referencia; los correlativos viven en RPCs y
 *      solo Notas de entrega/Estimados muestran el próximo en vivo.
 *   3. Leyendas legales del documento → editable (pie + T&C), guardado en tenants.
 */

import { useActionState, useEffect, useRef, useState } from "react";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { updateInvoiceNumberingAction, updateLegalLegendsAction } from "../numbering-actions";
import type { NumberingActionState, NumberingOverview } from "@/lib/studio/numbering-types";
import { Aviso } from "@/app/studio/_components/ui/Aviso";

const INITIAL: NumberingActionState = {};

export function NumberingSection({ data }: { data: NumberingOverview }) {
  const toast = useToast();
  const [state, formAction, isPending] = useActionState(updateLegalLegendsAction, INITIAL);

  const handled = useRef<NumberingActionState | null>(null);
  useEffect(() => {
    if (state?.ok && handled.current !== state) {
      handled.current = state;
      toast.success("Leyendas legales guardadas");
    }
  }, [state, toast]);

  const [footer, setFooter] = useState(data.legends.footer);
  const [terms, setTerms] = useState(data.legends.terms);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* 1. Numeración de notas de entrega (editable) */}
      <NotaEntregaNumberingCard data={data} />

      {/* 2. Formatos (read-only) */}
      <Card>
        <CardEyebrow>Formatos de numeración</CardEyebrow>
        <p style={{ font: "500 12px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "0 0 14px", maxWidth: "72ch" }}>
          Los correlativos se generan en la base de datos. La nota de entrega se configura arriba; los
          demás formatos son fijos por diseño y esta vista es de solo lectura.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          {data.formats.map((f) => (
            <div
              key={f.label}
              style={{
                display: "grid",
                gridTemplateColumns: "1.2fr 1fr 1.2fr",
                gap: 14,
                padding: "10px 12px",
                background: "var(--bg-elevated)",
                borderRadius: "var(--r-md)",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ font: "700 13px/1.2 var(--f-sans)", color: "var(--ink)" }}>{f.label}</div>
                <code style={{ font: "600 11px/1.4 var(--f-mono)", color: "var(--ink-soft)" }}>{f.source}</code>
              </div>
              <code style={{ font: "700 13px/1 var(--f-mono)", color: "var(--ink)" }}>{f.format}</code>
              <div style={{ justifySelf: "start" }}>
                {f.next ? (
                  <>
                    <div style={{ font: "600 9.5px/1 var(--f-sans)", color: "var(--ink-soft)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "var(--s-1)" }}>
                      Próximo
                    </div>
                    <code style={{ font: "800 13px/1 var(--f-mono)", color: "var(--ink)" }}>{f.next}</code>
                  </>
                ) : (
                  <Badge tone="neutral" size="sm">Fijo por diseño</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 3. Leyendas legales (editable) */}
      <Card>
        <CardEyebrow>Leyendas legales en notas de entrega</CardEyebrow>
        <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label className="studio-label" htmlFor="nl-footer">Texto de pie de página</label>
            <textarea
              id="nl-footer"
              name="footer"
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
              className="studio-input"
              rows={3}
              placeholder="Condiciones de entrega, notas de la operación…"
              style={{ marginTop: 6, resize: "vertical" }}
            />
          </div>
          <div>
            <label className="studio-label" htmlFor="nl-terms">Términos y condiciones</label>
            <textarea
              id="nl-terms"
              name="terms"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="studio-input"
              rows={4}
              placeholder="Alcance del servicio, exclusiones, condiciones de pago…"
              style={{ marginTop: 6, resize: "vertical" }}
            />
          </div>

          {state?.error && (
            <Aviso tono="error">
              {state.error}
            </Aviso>
          )}

          <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
            Estas leyendas se imprimirán en las notas de entrega cuando el renderer de facturación las consuma.
          </p>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="studio-btn studio-btn-primary" disabled={isPending}>
              {isPending ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}

// ── Tarjeta de numeración de nota de entrega (SDD-0728) ──────
function NotaEntregaNumberingCard({ data }: { data: NumberingOverview }) {
  const toast = useToast();
  const [state, formAction, isPending] = useActionState(updateInvoiceNumberingAction, INITIAL);
  const handled = useRef<NumberingActionState | null>(null);
  useEffect(() => {
    if (state?.ok && handled.current !== state) {
      handled.current = state;
      toast.success("Numeración de notas de entrega guardada");
    }
  }, [state, toast]);

  const [prefix, setPrefix] = useState(data.notasEntrega.prefix);
  const [padding, setPadding] = useState(String(data.notasEntrega.padding));

  return (
    <Card>
      <CardEyebrow>Numeración de notas de entrega</CardEyebrow>
      <p style={{ font: "500 12px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "0 0 14px", maxWidth: "72ch" }}>
        El correlativo de la nota de entrega no lleva año. Cambia el prefijo (por defecto NT) y cuántos
        dígitos se rellenan con ceros: aplica solo a las notas nuevas. El código de una nota ya emitida
        es inmutable y no se renumera; las históricas conservan su F-AAAA-NNNN original.
      </p>
      <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <div>
            <label className="studio-label" htmlFor="nt-prefix">Prefijo</label>
            <input
              id="nt-prefix"
              name="prefix"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value.toUpperCase().slice(0, 8))}
              className="studio-input studio-input-mono"
              maxLength={8}
              autoComplete="off"
              placeholder="NT"
              style={{ marginTop: 6 }}
            />
          </div>
          <div>
            <label className="studio-label" htmlFor="nt-padding">Relleno con ceros</label>
            <select
              id="nt-padding"
              name="padding"
              value={padding}
              onChange={(e) => setPadding(e.target.value)}
              className="studio-input"
              style={{ marginTop: 6 }}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={String(n)}>
                  {n === 1 ? "Sin ceros (1)" : `${n} dígitos (${"0".repeat(n - 1)}1)`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ font: "500 12px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
            Próximo código:
          </span>
          {data.proximoNotaEntrega ? (
            <code style={{ font: "800 14px/1.4 var(--f-mono)", color: "var(--ink)" }}>
              {data.proximoNotaEntrega}
            </code>
          ) : (
            <Badge tone="neutral" size="sm">No disponible</Badge>
          )}
          <span style={{ font: "500 12px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
            · las notas ya emitidas conservan su código original (las históricas F-AAAA-NNNN siguen igual).
          </span>
        </div>

        {state?.error && <Aviso tono="error">{state.error}</Aviso>}

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="studio-btn studio-btn-primary" disabled={isPending}>
            {isPending ? "Guardando…" : "Guardar numeración"}
          </button>
        </div>
      </form>
    </Card>
  );
}

// ── Primitivas locales ────────────────────────────────────────
function Card({ children }: { children: React.ReactNode }) {
  return (
    <section
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        padding: "22px 24px",
      }}
    >
      {children}
    </section>
  );
}

function CardEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio-eyebrow" style={{ marginBottom: 14 }}>
      {children}
    </div>
  );
}
