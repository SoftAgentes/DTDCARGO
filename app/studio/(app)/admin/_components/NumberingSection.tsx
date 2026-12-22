"use client";

/**
 * NumberingSection - sección "Numeración & legal" del admin (SDD-0122,
 * SDD-0728, SDD-0733).
 *
 * 3 tarjetas:
 *   1. Numeración de documentos → editable por tipo: sigla (prefijo) y relleno
 *      con ceros (1 a 6), con próximo código. El correlativo no lleva año y
 *      solo aplica a documentos nuevos.
 *   2. Formatos fijos de numeración → referencia (Shipping Mark, embarques,
 *      rutas).
 *   3. Leyendas legales del documento → editable (pie + T&C), guardado en tenants.
 */

import { useActionState, useEffect, useRef, useState } from "react";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { updateInvoiceNumberingAction, updateLegalLegendsAction } from "../numbering-actions";
import type {
  DocumentNumberingOverviewItem,
  NumberingActionState,
  NumberingOverview,
} from "@/lib/studio/numbering-types";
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
      {/* 1. Numeración por tipo de documento (editable) */}
      <Card>
        <CardEyebrow>Numeración de documentos</CardEyebrow>
        <p style={{ font: "500 12px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "0 0 14px", maxWidth: "72ch" }}>
          Cada tipo de documento tiene su sigla y su relleno de ceros. El correlativo no lleva año y
          es independiente por tipo y por empresa. Cambiar la sigla o el relleno aplica solo a los
          documentos nuevos: el código de un documento ya emitido es inmutable y no se renumera (los
          históricos conservan su formato original).
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}>
          {data.documentos.map((item) => (
            <DocumentoNumberingRow key={item.type} item={item} />
          ))}
        </div>
      </Card>

      {/* 2. Formatos fijos (read-only) */}
      <Card>
        <CardEyebrow>Formatos fijos de numeración</CardEyebrow>
        <p style={{ font: "500 12px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "0 0 14px", maxWidth: "72ch" }}>
          Estos correlativos se generan en la base de datos y no se configuran por tipo desde esta
          pantalla.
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
                <Badge tone="neutral" size="sm">Fijo por diseño</Badge>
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

          {state?.error && <Aviso tono="error">{state.error}</Aviso>}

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

// ── Fila de numeración por tipo de documento (SDD-0733) ──────
function DocumentoNumberingRow({ item }: { item: DocumentNumberingOverviewItem }) {
  const toast = useToast();
  const [state, formAction, isPending] = useActionState(updateInvoiceNumberingAction, INITIAL);
  const handled = useRef<NumberingActionState | null>(null);
  useEffect(() => {
    if (state?.ok && handled.current !== state) {
      handled.current = state;
      toast.success(`Numeración de ${item.label.toLowerCase()} guardada`);
    }
  }, [state, toast, item.label]);

  const [prefix, setPrefix] = useState(item.config.prefix);
  const [padding, setPadding] = useState(String(item.config.padding));

  return (
    <form
      action={formAction}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "14px 16px",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-md)",
        background: "var(--bg-elevated)",
      }}
    >
      <input type="hidden" name="docType" value={item.type} />
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ font: "700 13px/1.2 var(--f-sans)", color: "var(--ink)" }}>{item.label}</div>
          <code style={{ font: "600 11px/1.4 var(--f-mono)", color: "var(--ink-soft)" }}>{item.source}</code>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ font: "500 12px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
            Próximo código:
          </span>
          {item.next ? (
            <code style={{ font: "800 13px/1.4 var(--f-mono)", color: "var(--ink)" }}>{item.next}</code>
          ) : (
            <Badge tone="neutral" size="sm">No disponible</Badge>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <div>
          <label className="studio-label" htmlFor={`num-${item.type}-prefix`}>Sigla / prefijo</label>
          <input
            id={`num-${item.type}-prefix`}
            name="prefix"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value.toUpperCase().slice(0, 8))}
            className="studio-input studio-input-mono"
            maxLength={8}
            autoComplete="off"
            placeholder={item.config.prefix}
            style={{ marginTop: 6 }}
          />
        </div>
        <div>
          <label className="studio-label" htmlFor={`num-${item.type}-padding`}>Relleno con ceros</label>
          <select
            id={`num-${item.type}-padding`}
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

      {state?.error && <Aviso tono="error">{state.error}</Aviso>}

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" className="studio-btn studio-btn-primary studio-btn-sm" disabled={isPending}>
          {isPending ? "Guardando…" : "Guardar numeración"}
        </button>
      </div>
    </form>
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
