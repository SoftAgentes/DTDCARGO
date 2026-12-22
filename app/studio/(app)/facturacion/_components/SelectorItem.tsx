"use client";

import { useEffect, useId, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { useDialogA11y } from "@/app/studio/_components/ui/drawer/useDialogA11y";
import { fmtNumero } from "@/lib/shared/cifras";
import { TIPOS, UNIDADES, validarAlta, type CuentaIngreso, type ItemVenta } from "@/lib/studio/catalogo-venta";
import type { DraftInvoiceLine, InvoiceCurrency } from "@/lib/studio/invoice-types";
import { crearItemVenta, cuentasDeVenta, leerCatalogo } from "../catalogo-actions";

type Props = {
  linea: DraftInvoiceLine;
  moneda: InvoiceCurrency;
  etiqueta: string;
  foco?: Ref<HTMLButtonElement>;
  bloqueado: boolean;
  elegir: (patch: Partial<DraftInvoiceLine>) => void;
};

export function SelectorItem({ linea, moneda, etiqueta, foco, bloqueado, elegir }: Props) {
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" className="studio-input fact-concepto" ref={foco} disabled={bloqueado}
        aria-label={etiqueta} aria-haspopup="dialog" title={linea.desc || "Elegir producto o servicio"}
        style={{ cursor: "pointer", textAlign: "left", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
        onClick={() => abrir(true)}>
        {linea.desc || "Elegir producto o servicio"}{linea.unit && ` · ${linea.unit}`} ▾
      </button>
      {abierto && createPortal(
        <Catalogo moneda={moneda} cerrar={() => abrir(false)} seleccionar={item => {
          elegir({
            itemId: item.id, desc: item.name, unit: item.unit, unitPrice: String(item.price),
            // SDD-0726 · elegir otro ítem reinicia el ajuste: vuelve la tarifa sugerida.
            precioManual: false,
            tarifaVolumen: item.unit === "m³" ? { base: Number(item.price), tramos: item.tramos ?? [] } : undefined,
          });
          abrir(false);
        }} />, document.body)}
    </>
  );
}

function Catalogo({ moneda, cerrar, seleccionar }: {
  moneda: InvoiceCurrency;
  cerrar: () => void;
  seleccionar: (item: ItemVenta) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const busqueda = useRef<HTMLInputElement>(null);
  const titulo = useId();
  const [items, setItems] = useState<ItemVenta[]>();
  const [cuentas, setCuentas] = useState<CuentaIngreso[]>();
  const [texto, buscar] = useState("");
  const [alta, mostrarAlta] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<ItemVenta["kind"]>("Servicio");
  const [unidad, setUnidad] = useState<ItemVenta["unit"]>("servicio");
  const siguiente = useRef(0);
  const [tramos, setTramos] = useState<{ clave: number; desde: number | null; precio: number | null }[]>([]);
  const [precio, setPrecio] = useState<number | null>(null);
  const [cuenta, setCuenta] = useState("");
  const [error, setError] = useState("");
  const [pendiente, esperar] = useState(false);
  const [intento, reintentar] = useState(0);
  useDialogA11y(panel, { onClose: cerrar, pending: pendiente, initialFocusRef: busqueda });

  useEffect(() => {
    let vigente = true;
    const fallo = () => { if (vigente) setError("No se pudo conectar. Intenta de nuevo."); };
    if (alta) {
      cuentasDeVenta().then(r => {
        if (!vigente) return;
        if (r.ok) setCuentas(r.dato);
        else setError(r.error);
      }).catch(fallo);
    } else {
      leerCatalogo(moneda).then(r => {
        if (!vigente) return;
        if (r.ok) setItems(r.dato);
        else setError(r.error);
      }).catch(fallo);
    }
    return () => { vigente = false; };
  }, [moneda, alta, intento]);

  async function crear() {
    const nuevo = { code: codigo.trim().toUpperCase(), name: nombre.trim(), unit: unidad,
      kind: tipo, price: precio ?? 0, account_id: cuenta, currency: moneda,
      ...(unidad === "m³" && tramos.length ? {
        tramos: tramos.map(t => ({ desde: t.desde ?? 0, precio: t.precio ?? 0 })),
      } : {}),
    };
    const fallo = validarAlta(nuevo);
    if (fallo) return setError(fallo);
    esperar(true);
    setError("");
    try {
      const r = await crearItemVenta(nuevo);
      if (r.ok) seleccionar(r.dato);
      else setError(r.error);
    } catch {
      setError("No se confirmó la creación. Vuelve a buscar el código antes de repetir.");
    } finally {
      esperar(false);
    }
  }

  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const visibles = items?.filter(i => normalizar([i.code, i.name, i.kind].join(" ")).includes(normalizar(texto)));
  return (
    <div className="studio-sys" style={{ position: "fixed", inset: 0, zIndex: 240, display: "grid", font: "600 var(--t-cuerpo-compacto)/1.45 var(--f-sans)",
      placeItems: "center", background: "var(--scrim)", padding: "var(--s-4)" }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titulo} ref={panel} tabIndex={-1}
        style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--s-4)", width: "min(100%, 620px)", minWidth: 0, maxHeight: "90dvh",
          overflowY: "auto", borderRadius: "var(--r-lg)", background: "var(--bg-surface)", color: "var(--ink)", padding: "var(--s-5)" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s-2)" }}>
          <h2 id={titulo} className="studio-display" style={{ margin: 0, fontSize: "var(--t-seccion)" }}>
            {alta ? "Nuevo producto o servicio" : "Productos y servicios"}
          </h2>
          <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" disabled={pendiente} onClick={cerrar}>Cerrar</button>
        </header>
        {alta ? (
          <form onSubmit={e => { e.preventDefault(); e.stopPropagation(); if (!pendiente) void crear(); }}>
            <fieldset disabled={pendiente} style={{ margin: 0, padding: 0, border: 0, minWidth: 0, display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", gap: "var(--s-3)" }}>
              <label>Tipo<select className="studio-input" value={tipo} onChange={e => {
                const t = e.target.value as ItemVenta["kind"];
                setTipo(t);
                setUnidad(t === "Flete" ? "m³" : t === "Servicio" ? "servicio" : "unidad");
              }}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select></label>
              <label>Código del ítem<input className="studio-input" maxLength={32} required value={codigo}
                onChange={e => setCodigo(e.target.value.toUpperCase())} /></label>
              <label style={{ gridColumn: "1 / -1" }}>Nombre en la nota de entrega<input className="studio-input"
                required maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} /></label>
              <label>Unidad de cobro<select className="studio-input" value={unidad} onChange={e => setUnidad(e.target.value as ItemVenta["unit"])}>
                {UNIDADES.map(u => <option key={u}>{u}</option>)}</select></label>
              <div>{unidad === "m³" ? "Precio base por m³" : "Precio"} en {moneda}<NumericInput type="currency" currency={moneda} min={0}
                aria-label="Precio del ítem" value={precio} onChange={setPrecio} /></div>
              {unidad === "m³" && (
                <section aria-label="Tarifas por volumen" style={{ gridColumn: "1 / -1", background: "var(--bg-elevated)",
                  padding: "var(--s-3)", borderRadius: "var(--r-md)", display: "grid", gap: "var(--s-2)", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--s-2)" }}>
                    <strong>Tarifas por volumen</strong>
                    <button className="studio-btn studio-btn-sm" type="button" onClick={() => {
                      const clave = siguiente.current++;
                      setTramos(prev => [...prev, { clave, desde: null, precio: null }]);
                    }}>+ Agregar tramo</button>
                  </div>
                  <span style={{ color: "var(--ink-soft)" }}>
                    El precio base se usa hasta el primer mínimo. Al alcanzarlo, el nuevo precio aplica a todos los m³ de la línea.
                  </span>
                  {tramos.map((t, i) => (
                    <div key={t.clave} style={{ display: "grid", gap: "var(--s-2)", alignItems: "start",
                      gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto" }}>
                      <div>Desde m³
                        <NumericInput type="volume" min={0} required aria-label={`Desde m³ tramo ${i + 1}`}
                          value={t.desde} onChange={desde => setTramos(prev => prev.map(v => v.clave === t.clave ? { ...v, desde } : v))} />
                      </div>
                      <div>{moneda} por m³
                        <NumericInput type="currency" currency={moneda} min={0} required aria-label={`Precio tramo ${i + 1}`}
                          value={t.precio} onChange={precio => setTramos(prev => prev.map(v => v.clave === t.clave ? { ...v, precio } : v))} />
                      </div>
                      <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
                        style={{ marginTop: "var(--s-5)" }} aria-label={`Quitar tramo ${i + 1}`}
                        onClick={() => setTramos(prev => prev.filter(v => v.clave !== t.clave))}>Quitar</button>
                    </div>
                  ))}
                </section>
              )}
              <label style={{ gridColumn: "1 / -1" }}>Cuenta de ingresos<select className="studio-input" required
                value={cuenta} onChange={e => setCuenta(e.target.value)}>
                <option value="">{cuentas ? "Selecciona una cuenta" : "Cargando cuentas…"}</option>
                {cuentas?.map(c => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
              </select></label>
            </fieldset>
            {cuentas?.length === 0 && <p role="status">No hay cuentas de ingresos que admitan movimientos.</p>}
            <p style={{ color: "var(--ink-soft)", fontWeight: 500 }}>El ítem quedará disponible en el catálogo de la empresa aunque descartes la edición de la nota.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-2)", justifyContent: "flex-end" }}>
              <button type="button" className="studio-btn studio-btn-ghost" disabled={pendiente}
                onClick={() => { mostrarAlta(false); setError(""); }}>Volver al catálogo</button>
              <button type="submit" className="studio-btn studio-btn-primary" disabled={pendiente || !cuentas?.length}>
                {pendiente ? "Creando…" : "Crear y usar"}</button>
            </div>
          </form>
        ) : (
          <>
            <input ref={busqueda} className="studio-input" type="search" aria-label="Buscar en el catálogo"
              placeholder="Buscar por código, nombre o tipo" value={texto} onChange={e => buscar(e.target.value)} />
            {items && (
              <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
                <button type="button" className="studio-btn studio-btn-primary" onClick={() => {
                  setNombre(texto.trim()); setError(""); mostrarAlta(true);
                }}>+ Crear producto o servicio</button>
                <Link className="studio-btn studio-btn-ghost" href="/studio/inventario/catalogo">
                  Administrar catálogo
                </Link>
              </div>
            )}
            {!items && !error && <span role="status">Cargando catálogo…</span>}
            {visibles?.length === 0 && <span role="status">Sin resultados en {moneda}. Puedes crear un ítem aquí.</span>}
            <div style={{ display: "grid", gap: "var(--s-2)" }}>
              {visibles?.map(i => (
                <button type="button" className="studio-btn" key={i.id} onClick={() => seleccionar(i)}
                  style={{ justifyContent: "space-between", height: "auto", textAlign: "left", whiteSpace: "normal", flexWrap: "wrap" }}>
                  <span style={{ overflowWrap: "anywhere" }}>{i.code} · {i.name}</span>
                  <span>{i.tramos?.length ? "Base " : ""}{fmtNumero(i.price, { min: 2, max: 2 })} {i.currency} / {i.unit}</span>
                  {!!i.tramos?.length && (
                    <span style={{ flexBasis: "100%", color: "var(--ink-soft)", fontWeight: 500 }}>
                      {i.tramos.map(t => `Desde ${fmtNumero(t.desde, { max: 4 })} m³ · ${fmtNumero(t.precio, { min: 2, max: 2 })} ${i.currency}/m³`).join("  /  ")}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
        {error && <div role="alert">{error} {(!items || (alta && !cuentas)) &&
          <button type="button" className="studio-btn" onClick={() => { setError(""); reintentar(v => v + 1); }}>Reintentar</button>}</div>}
      </div>
    </div>
  );
}
