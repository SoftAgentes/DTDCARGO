"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { useRowHighlight } from "@/app/studio/_components/ui/useRowHighlight";
import { fmtNumero } from "@/lib/shared/cifras";
import {
  MONEDAS, TIPOS, type CuentaIngreso, type ItemCatalogo,
} from "@/lib/studio/catalogo-venta";
import { cambiarActivoItem } from "../actions";
import { ItemDrawer } from "./ItemDrawer";

type Props = {
  items: ItemCatalogo[];
  ingresos: CuentaIngreso[];
  gastos: CuentaIngreso[];
  error: string | null;
};

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();


export function CatalogoClient({ items, ingresos, gastos, error }: Props) {
  const router = useRouter();
  const toast = useToast();
  const flashClassFor = useRowHighlight();
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState("");
  const [moneda, setMoneda] = useState("");
  const [estado, setEstado] = useState("activos");
  const [editando, setEditando] = useState<ItemCatalogo | null>(null);
  const [creando, setCreando] = useState(false);

  const visibles = useMemo(() => items.filter(i => {
    if (tipo && i.kind !== tipo) return false;
    if (moneda && i.currency !== moneda) return false;
    if (estado === "activos" && i.deactivated_at) return false;
    if (estado === "inactivos" && !i.deactivated_at) return false;
    return normalizar([i.code, i.name, i.kind, i.sales_description].join(" ")).includes(normalizar(texto));
  }), [items, texto, tipo, moneda, estado]);

  function guardado(item: ItemCatalogo, esNuevo: boolean) {
    setCreando(false);
    setEditando(null);
    const tono = esNuevo ? "warm" : "success";
    toast.success(esNuevo ? `Ítem ${item.code} creado en el catálogo` : `Ítem ${item.code} actualizado`, {
      link: { href: `/studio/inventario/catalogo?highlight=${item.code}&hl-tone=${tono}`, label: "Ver en el catálogo" },
    });
    router.replace(`/studio/inventario/catalogo?highlight=${item.code}&hl-tone=${tono}`);
    router.refresh();
  }

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto" }}>
      <div style={{ marginBottom: "var(--s-5)" }}>
        <span className="studio-eyebrow">Operación · Inventario</span>
        <h1 className="studio-display" style={{ fontSize: 30, margin: "var(--s-2) 0", color: "var(--ink)" }}>
          Productos y servicios.
        </h1>
        <p style={{ font: "400 13px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: 0, maxWidth: "70ch" }}>
          El catálogo de la empresa para facturar y comprar: tarifa, unidad de cobro, cuentas de
          ingreso y de gasto, y si cada ítem se vende, se compra o ambos. Los inactivos conservan
          sus líneas históricas.
        </p>
        <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap", marginTop: "var(--s-3)" }}>
          <button type="button" className="studio-btn studio-btn-primary" onClick={() => setCreando(true)}>
            + Nuevo producto o servicio
          </button>
          <Link className="studio-btn studio-btn-ghost" href="/studio/inventario">Volver a inventario</Link>
        </div>
      </div>

      {error && <Aviso tono="error" titulo="No se pudo cargar todo el catálogo">{error}</Aviso>}

      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap", marginBottom: "var(--s-4)" }}>
        <input className="studio-input" type="search" aria-label="Buscar en el catálogo"
          placeholder="Buscar por código, nombre o tipo" value={texto} onChange={e => setTexto(e.target.value)}
          style={{ flex: "1 1 240px" }} />
        <select className="studio-input" aria-label="Filtrar por tipo" value={tipo} onChange={e => setTipo(e.target.value)}>
          <option value="">Todos los tipos</option>
          {TIPOS.map(t => <option key={t}>{t}</option>)}
        </select>
        <select className="studio-input" aria-label="Filtrar por moneda" value={moneda} onChange={e => setMoneda(e.target.value)}>
          <option value="">Todas las monedas</option>
          {MONEDAS.map(m => <option key={m}>{m}</option>)}
        </select>
        <select className="studio-input" aria-label="Filtrar por estado" value={estado} onChange={e => setEstado(e.target.value)}>
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos</option>
          <option value="todos">Todos</option>
        </select>
      </div>

      {visibles.length === 0 && !error && (
        <EmptyState
          eyebrow="Catálogo"
          title={items.length ? "Sin resultados con esos filtros" : "Todavía no hay ítems"}
          description={items.length
            ? "Prueba con otro texto, tipo, moneda o estado."
            : "Crea el primer producto o servicio para usarlo en las notas de entrega."}
        />
      )}

      <div style={{ display: "grid", gap: "var(--s-2)" }}>
        {visibles.map(i => (
          <div key={i.id} data-row-id={i.code} className={flashClassFor(i.code)}
            style={{
              display: "grid", gridTemplateColumns: "minmax(0,1.8fr) minmax(0,1fr) minmax(0,1fr) auto",
              gap: "var(--s-3)", alignItems: "center", padding: "var(--s-3)",
              border: "1px solid var(--border)", borderRadius: "var(--r-md)", background: "var(--bg-surface)",
              opacity: i.deactivated_at ? 0.65 : 1,
            }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{i.code} · {i.name}</div>
              <div style={{ color: "var(--ink-soft)", fontSize: 12 }}>
                {i.kind} · {i.unit} · ingreso {ingresos.find(c => c.id === i.account_id)?.code ?? "—"}
                {i.purchases && ` · gasto ${gastos.find(c => c.id === i.expense_account_id)?.code ?? "—"}`}
              </div>
              {(i.sales_description || i.notes) && (
                <div style={{ color: "var(--ink-soft)", fontSize: 12, overflowWrap: "anywhere" }}>
                  {i.sales_description || i.notes}
                </div>
              )}
            </div>
            <div>
              <div style={{ fontWeight: 700 }}>
                {i.tramos?.length ? "Base " : ""}{fmtNumero(i.price, { min: 2, max: 2 })} {i.currency}
              </div>
              <div style={{ color: "var(--ink-soft)", fontSize: 12 }}>
                {i.purchases && i.cost !== null ? `Costo ${fmtNumero(i.cost, { min: 2, max: 2 })}` : "Sin costo definido"}
              </div>
            </div>
            <div style={{ display: "flex", gap: "var(--s-1)", flexWrap: "wrap" }}>
              {i.sells && <Badge tone="info" size="xs">Vende</Badge>}
              {i.purchases && <Badge tone="neutral" size="xs">Compra</Badge>}
              <Badge tone={i.deactivated_at ? "warning" : "success"} size="xs">
                {i.deactivated_at ? "Inactivo" : "Activo"}
              </Badge>
            </div>
            <div style={{ display: "flex", gap: "var(--s-2)", justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={() => setEditando(i)}>
                Editar
              </button>
              <ActionButton
                variant={i.deactivated_at ? "dark" : "warning"}
                size="sm"
                idleLabel={i.deactivated_at ? "Activar" : "Desactivar"}
                loadingLabel={i.deactivated_at ? "Activando…" : "Desactivando…"}
                successLabel={i.deactivated_at ? "Activado" : "Desactivado"}
                onAction={async () => {
                  const r = await cambiarActivoItem(i.id, !!i.deactivated_at);
                  return r.ok ? undefined : { error: r.error };
                }}
                onSuccess={() => {
                  toast.success(`${i.code} ${i.deactivated_at ? "activado" : "desactivado"}`);
                  router.refresh();
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {creando && (
        <ItemDrawer ingresos={ingresos} gastos={gastos} onClose={() => setCreando(false)}
          onGuardado={item => guardado(item, true)} />
      )}
      {editando && (
        <ItemDrawer item={editando} ingresos={ingresos} gastos={gastos}
          onClose={() => setEditando(null)} onGuardado={item => guardado(item, false)} />
      )}
    </div>
  );
}
