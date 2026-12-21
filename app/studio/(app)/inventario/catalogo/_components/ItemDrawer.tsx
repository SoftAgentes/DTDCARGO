"use client";

import { useRef, useState } from "react";
import { DrawerShell, DrawerFooter } from "@/app/studio/_components/ui/drawer/DrawerShell";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import {
  MONEDAS, TIPOS, UNIDADES,
  type CuentaIngreso, type FichaItem, type ItemCatalogo,
} from "@/lib/studio/catalogo-venta";
import type { InvoiceCurrency } from "@/lib/studio/invoice-types";
import { guardarItem } from "../actions";

type Props = {
  item?: ItemCatalogo;
  ingresos: CuentaIngreso[];
  gastos: CuentaIngreso[];
  onClose: () => void;
  onGuardado: (item: ItemCatalogo) => void;
};

export function ItemDrawer({ item, ingresos, gastos, onClose, onGuardado }: Props) {
  const editando = !!item;
  const [tipo, setTipo] = useState<ItemCatalogo["kind"]>(item?.kind ?? "Servicio");
  const [codigo, setCodigo] = useState(item?.code ?? "");
  const [nombre, setNombre] = useState(item?.name ?? "");
  const [unidad, setUnidad] = useState<ItemCatalogo["unit"]>(item?.unit ?? "servicio");
  const [moneda, setMoneda] = useState<InvoiceCurrency>(item?.currency ?? "USD");
  const [precio, setPrecio] = useState<number | null>(item?.price ?? null);
  const [tramos, setTramos] = useState<{ clave: number; desde: number | null; precio: number | null }[]>(
    () => (item?.tramos ?? []).map((t, i) => ({ clave: i, desde: t.desde, precio: t.precio })));
  const siguiente = useRef((item?.tramos ?? []).length);
  const [ventaDesc, setVentaDesc] = useState(item?.sales_description ?? "");
  const [compraDesc, setCompraDesc] = useState(item?.purchase_description ?? "");
  const [notas, setNotas] = useState(item?.notes ?? "");
  const [cuenta, setCuenta] = useState(item?.account_id ?? "");
  const [vende, setVende] = useState(item?.sells ?? true);
  const [compra, setCompra] = useState(item?.purchases ?? false);
  const [costo, setCosto] = useState<number | null>(item?.cost ?? null);
  const [cuentaGasto, setCuentaGasto] = useState(item?.expense_account_id ?? "");
  const [proveedor, setProveedor] = useState(item?.preferred_vendor ?? "");
  const [error, setError] = useState("");
  const [pendiente, setPendiente] = useState(false);

  async function guardar() {
    const ficha: FichaItem = {
      ...(item ? { id: item.id } : {}),
      code: editando ? item.code : codigo.trim().toUpperCase(),
      name: nombre.trim(),
      kind: tipo,
      unit: unidad,
      currency: editando ? item.currency : moneda,
      price: precio ?? 0,
      account_id: cuenta,
      tramos: unidad === "m³" ? tramos.map(t => ({ desde: t.desde ?? 0, precio: t.precio ?? 0 })) : [],
      sales_description: ventaDesc.trim(),
      purchase_description: compraDesc.trim(),
      notes: notas.trim(),
      sells: vende,
      purchases: compra,
      cost: compra ? costo : null,
      expense_account_id: compra ? cuentaGasto : null,
      preferred_vendor: compra ? proveedor.trim() : "",
    };
    setPendiente(true);
    setError("");
    try {
      const r = await guardarItem(ficha);
      if (r.ok) onGuardado(r.dato);
      else setError(r.error);
    } catch {
      setError("No se confirmó el guardado. Busca el código antes de repetir.");
    } finally {
      setPendiente(false);
    }
  }

  return (
    <DrawerShell
      title={editando ? `${item.code} · editar` : "Nuevo producto o servicio"}
      subtitle="Ficha del catálogo de la empresa, con su lado de venta y de compra."
      onClose={onClose}
      pending={pendiente}
      tamano="lg"
    >
      <form id="item-catalogo-form" onSubmit={e => { e.preventDefault(); if (!pendiente) void guardar(); }}
        style={{ flex: 1, overflow: "auto", display: "grid", gap: "var(--s-3)", alignContent: "start" }}>
        <fieldset disabled={pendiente} style={{ margin: 0, padding: 0, border: 0, minWidth: 0, display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", gap: "var(--s-3)" }}>
          <label>Tipo
            <select className="studio-input" value={tipo} onChange={e => {
              const t = e.target.value as ItemCatalogo["kind"];
              setTipo(t);
              setUnidad(t === "Flete" ? "m³" : t === "Servicio" ? "servicio" : "unidad");
            }}>{TIPOS.map(t => <option key={t}>{t}</option>)}</select>
          </label>
          <label>Código del ítem
            <input className="studio-input" maxLength={32} required value={codigo} disabled={editando}
              onChange={e => setCodigo(e.target.value.toUpperCase())} />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>Nombre en la nota de entrega
            <input className="studio-input" required maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} />
          </label>
          <label>Unidad de cobro
            <select className="studio-input" value={unidad} onChange={e => setUnidad(e.target.value as ItemCatalogo["unit"])}>
              {UNIDADES.map(u => <option key={u}>{u}</option>)}
            </select>
          </label>
          <label>Moneda
            <select className="studio-input" value={moneda} disabled={editando}
              onChange={e => setMoneda(e.target.value as InvoiceCurrency)}>
              {MONEDAS.map(m => <option key={m}>{m}</option>)}
            </select>
          </label>
          <div>{unidad === "m³" ? "Precio base por m³" : "Precio de venta"} en {editando ? item.currency : moneda}
            <NumericInput type="currency" currency={editando ? item.currency : moneda} min={0} required
              aria-label="Precio del ítem" value={precio} onChange={setPrecio} />
          </div>
          <label style={{ gridColumn: "1 / -1" }}>Cuenta de ingresos
            <select className="studio-input" required value={cuenta} onChange={e => setCuenta(e.target.value)}>
              <option value="">Selecciona una cuenta</option>
              {ingresos.map(c => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
            </select>
          </label>
          <label style={{ gridColumn: "1 / -1" }}>Descripción de ventas (opcional)
            <textarea className="studio-input" rows={2} maxLength={240} value={ventaDesc}
              placeholder="Texto largo para la nota, si difiere del nombre"
              onChange={e => setVentaDesc(e.target.value)} />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>Comentario interno (opcional)
            <textarea className="studio-input" rows={2} maxLength={500} value={notas}
              placeholder="Notas para el equipo; no salen en la nota de entrega"
              onChange={e => setNotas(e.target.value)} />
          </label>
        </fieldset>

        {unidad === "m³" && (
          <section aria-label="Tarifas por volumen" style={{ background: "var(--bg-elevated)", padding: "var(--s-3)",
            borderRadius: "var(--r-md)", display: "grid", gap: "var(--s-2)", minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--s-2)" }}>
              <strong>Tarifas por volumen</strong>
              <button className="studio-btn studio-btn-sm" type="button" disabled={pendiente} onClick={() => {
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
                <div>{editando ? item.currency : moneda} por m³
                  <NumericInput type="currency" currency={editando ? item.currency : moneda} min={0} required
                    aria-label={`Precio tramo ${i + 1}`} value={t.precio}
                    onChange={precioTramo => setTramos(prev => prev.map(v => v.clave === t.clave ? { ...v, precio: precioTramo } : v))} />
                </div>
                <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
                  style={{ marginTop: "var(--s-5)" }} aria-label={`Quitar tramo ${i + 1}`}
                  onClick={() => setTramos(prev => prev.filter(v => v.clave !== t.clave))}>Quitar</button>
              </div>
            ))}
          </section>
        )}

        <section aria-label="Venta y compra" style={{ display: "grid", gap: "var(--s-3)" }}>
          <div style={{ display: "flex", gap: "var(--s-5)", flexWrap: "wrap" }}>
            <label style={{ display: "flex", gap: "var(--s-2)", alignItems: "center" }}>
              <input type="checkbox" checked={vende} onChange={e => setVende(e.target.checked)} /> Lo vendemos
            </label>
            <label style={{ display: "flex", gap: "var(--s-2)", alignItems: "center" }}>
              <input type="checkbox" checked={compra} onChange={e => setCompra(e.target.checked)} /> Lo compramos
            </label>
          </div>
          {compra && (
            <fieldset disabled={pendiente} style={{ margin: 0, padding: 0, border: 0, minWidth: 0, display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", gap: "var(--s-3)" }}>
              <div>Costo en {editando ? item.currency : moneda} (opcional)
                <NumericInput type="currency" currency={editando ? item.currency : moneda} min={0}
                  aria-label="Costo del ítem" value={costo} onChange={setCosto} />
              </div>
              <label>Cuenta de gasto o costo
                <select className="studio-input" required={compra} value={cuentaGasto} onChange={e => setCuentaGasto(e.target.value)}>
                  <option value="">Selecciona una cuenta</option>
                  {gastos.map(c => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
                </select>
              </label>
              <label>Proveedor preferido (opcional)
                <input className="studio-input" maxLength={120} value={proveedor} onChange={e => setProveedor(e.target.value)} />
              </label>
              <label style={{ gridColumn: "1 / -1" }}>Descripción de compras (opcional)
                <textarea className="studio-input" rows={2} maxLength={240} value={compraDesc}
                  onChange={e => setCompraDesc(e.target.value)} />
              </label>
            </fieldset>
          )}
        </section>

        {error && <Aviso tono="error" titulo="No se pudo guardar">{error}</Aviso>}
      </form>
      <DrawerFooter
        formId="item-catalogo-form"
        onClose={onClose}
        isPending={pendiente}
        canSubmit={!!cuenta && (!compra || !!cuentaGasto) && (vende || compra)}
        submitLabel={editando ? "Guardar cambios" : "Crear producto o servicio"}
        pendingLabel="Guardando…"
      />
    </DrawerShell>
  );
}
