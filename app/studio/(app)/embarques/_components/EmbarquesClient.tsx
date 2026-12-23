"use client";

/**
 * EmbarquesClient — vista comercial agrupada por cliente (SDD-0012).
 *
 * - SDD-0643: empieza por contenedores («DDP 64», «FCL 63», «Sin
 *   contenedor»); dentro de cada uno, el acordeón por cliente de siempre.
 *   Filtros «Contenedor» (número DTD o ISO) y «Cliente» (nombre o Shipping
 *   Mark). Si no se pudieron leer los contenedores, se dice y se agrupa sólo
 *   por cliente.
 * - Tabs: En camino / Entregados / Con alerta (con counts)
 * - Toolbar: search por client_name, MARKBOX, code, ruta
 * - Tabla acordeón agrupada por cliente
 * - Click en row hijo abre ShipmentDetailDrawer
 * - SDD-0522: quien puede eliminar (admin) ve una casilla por fila, el motivo
 *   de las bloqueadas, una barra con la selección y un ConfirmDialog R3 con
 *   motivo obligatorio. La casilla vive FUERA del <button> de la fila: un
 *   control interactivo dentro de otro no es HTML válido ni accesible.
 * - SDD-0560: junto al motivo de una fila bloqueada, «Ver los pasos» abre el
 *   asistente de borrado de ese embarque (`AsistenteBorrado`).
 * - SDD-0661 (diseño elegido por Sam, «Franja + Excel»): la cabecera cerrada
 *   dice clientes, envíos, cajas y m³. Al abrir el contenedor, una franja de
 *   totales (clientes, cajas, cajas recibidas, CBM) y el detalle por cliente
 *   como en el Excel, con la fila «Total del contenedor». El dinero sólo se
 *   pinta si la página lo pasó: lo lee sólo para quien ve Facturación, así que
 *   aquí no se decide permiso.
 * - SDD-0690 (versión B de Sam): el dinero es «Total del embarque» / «Pagado» /
 *   «Saldo», con «Sin facturar» (las pre-órdenes) como desglose del total. El
 *   total en color lleva a la factura o a la pre-orden en Facturación.
 * - SDD-0729: si un embarque no tiene factura ni pre-orden, se muestra un
 *   monto ESTIMADO (etiquetado «Estimado») que llega en la prop separada
 *   `estimados`, sólo para quien ve Facturación. El saldo sigue oculto hasta
 *   facturar; con factura manda el monto real.
 */

import { fmtNumero } from "@/lib/shared/cifras";
import { formatCbm } from "@/lib/shared/cbm";
import Link from "next/link";
import { TableFrame } from "@/app/studio/_components/ui/DataTable";
import "./embarques-grupos.css";
import { EncabezadoPagina } from "@/app/studio/_components/ui/EncabezadoPagina";
import { useEffect, useId, useMemo, useState, useTransition, type ReactNode } from "react";
import {
  contarPorPestana,
  filtrarPorPestana,
  groupShipmentsByClient,
  PESTANA_POR_DEFECTO,
  type PestanaEmbarques,
  type ShipmentListRow,
} from "@/lib/studio/shipment-queries";
import {
  SERVICE_LABELS,
  SERVICE_OPTIONS,
  STATUS_LABELS,
  type ShipmentService,
  type ShipmentStatus,
} from "@/lib/studio/shipment-types";
import { computeProgress } from "@/lib/studio/tracking-progress";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { Icon } from "@/app/studio/_components/icons";
import { ShipmentDetailDrawer } from "./ShipmentDetailDrawer";
import { esSinCliente } from "../../tracking/[id]/_components/ClienteDelEmbarque";
import { AsignarClienteDialog, type EmbarqueEnCola } from "../../tracking/[id]/_components/AsignarClienteDialog";
import { estadoDeCajas, type CajasDeEnvio } from "@/lib/studio/cajas-por-proveedor";
import { AdjuntosConteo } from "@/app/studio/_components/documents/AdjuntosConteo";
import {
  FILTRO_ADJUNTOS_OPCIONES,
  desgloseEmbarque,
  pasaFiltroAdjuntos,
  type ConteoEmbarque,
  type ConteosPorId,
  type FiltroAdjuntos,
} from "@/lib/studio/documents/adjuntos";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import {
  MAX_LOTE_BORRADO,
  shipmentDeleteBlockReason,
  shipmentDeleteWarningsSummary,
  type InfoBorradoEmbarque,
} from "@/lib/studio/borrado/reglas";
import { deleteShipmentsAction } from "../actions";
import { AsistenteBorrado } from "./AsistenteBorrado";
import { FacturarContenedor, type PreordenDeCliente } from "./FacturarContenedor";
import type { FacturacionExc0674 } from "@/lib/studio/exc0674";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { motivoCorto } from "./motivo-corto";
import {
  agruparPorContenedor,
  clienteCoincide,
  contenedorCoincide,
  contenedorFacturado,
  formatFecha,
  type ClienteDeContenedor,
  type ContenedoresDeEmbarques,
  type GrupoContenedor,
  documentoDeEnlace,
  saldoUsd,
  sumarEstimados,
  sumarMontos,
  type EstimadoAcumulado,
  type EstimadosDeContenedores,
  type MontoAcumulado,
  type MontosDeContenedores,
} from "@/lib/studio/embarques-contenedores";
import { fmtUsd } from "@/lib/money";
import { CONTAINER_STATUS, type ContainerStatus } from "@/lib/studio/naviera/types";

/** Sin datos de contenedores (p. ej., en pruebas): todo va a «Sin contenedor». */
const SIN_CONTENEDORES: ContenedoresDeEmbarques = { contenedores: [], porEmbarque: {} };

/**
 * SDD-0522 · Qué sabe la pantalla para ofrecer el borrado. `undefined` = quien
 * mira no puede eliminar: no se pinta nada. `no_disponible` = no se pudo leer
 * qué bloquea cada embarque: se dice y no se ofrece borrar.
 */
export type EliminacionEmbarques =
  | { estado: "lista"; info: Record<string, InfoBorradoEmbarque> }
  | { estado: "no_disponible" };

/** Lo que cuelga de la casilla de cada fila. */
interface Seleccionable {
  seleccion: Set<string>;
  motivo: (id: string) => string | null;
  onToggle: (id: string) => void;
  onToggleGrupo: (ids: string[]) => void;
  /** SDD-0560: ¿el asistente tiene algo que mostrar para este bloqueado? */
  guiable: (id: string) => boolean;
  onGuiar: (id: string, code: string) => void;
}

const BORRADO_SIN_CONFIRMAR =
  "No se pudo confirmar el borrado. Recarga la lista para ver cómo quedó.";

// SDD-0682 §2.5: las pestañas y su regla viven en `shipment-queries.ts`.
type Tab = PestanaEmbarques;
type ServiceFilter = ShipmentService | "all";

function statusBadgeTone(
  status: ShipmentStatus,
): "neutral" | "info" | "success" | "warning" | "danger" {
  if (status === "delivered") return "success";
  if (status === "cancelled") return "neutral";
  if (status === "exception" || status === "delayed_warehouse") return "danger";
  if (status === "in_customs") return "warning";
  if (status === "draft") return "neutral";
  return "info";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function EmbarquesClient({
  shipments,
  adjuntos,
  eliminacion,
  contenedores = SIN_CONTENEDORES,
  montos,
  estimados,
  facturacion,
  tope,
  cajasPorEnvio,
  pestanaInicial = PESTANA_POR_DEFECTO,
  asignarCliente = false,
  puedeCrearCliente = false,
}: {
  shipments: ShipmentListRow[];
  /**
   * SDD-0507: adjuntos por embarque. `null` = no se pudo contar (se dice).
   * `undefined` = quien mira no tiene el módulo `tracking`: la RLS no le deja
   * ver ningún adjunto de embarque, así que no se pinta nada (un «Ninguno» en
   * todas las filas no sería cierto).
   */
  adjuntos: ConteosPorId<ConteoEmbarque> | undefined;
  /** SDD-0522: ver `EliminacionEmbarques`. */
  eliminacion?: EliminacionEmbarques;
  /**
   * SDD-0643: en qué contenedor va cada embarque. `null` = no se pudo leer:
   * se dice y la lista se agrupa sólo por cliente, como antes.
   */
  contenedores?: ContenedoresDeEmbarques | null;
  /**
   * SDD-0661: monto a cobrar por contenedor. Sólo llega si quien mira ve
   * Facturación (lo decide la página en el servidor); `undefined` = no se pinta.
   */
  montos?: MontosDeContenedores;
  /**
   * SDD-0729: precio ESTIMADO para embarques sin factura ni pre-orden. Viaja
   * aparte de `montos` y sólo para quien ve Facturación (lo decide el
   * servidor); `undefined` = no se muestra ningún estimado.
   */
  estimados?: EstimadosDeContenedores;
  /**
   * SDD-0674 · EXC-0674: qué contenedores se facturan desde aquí y qué ya se facturó. Sólo llega
   * para accounting y admin (lo decide la página en el servidor).
   */
  facturacion?: FacturacionExc0674;
  /** SDD-0643: si la lista llegó al tope de lectura, cuál es (se avisa). */
  tope?: number;
  /**
   * SDD-0711: cajas y CBM por proveedor de cada embarque, para el panel de detalle.
   * `null` = no se pudo leer (el panel lo dice); `undefined` = no se pidió.
   */
  cajasPorEnvio?: Record<string, CajasDeEnvio> | null;
  /** SDD-0682 §2.5: pestaña con la que abre. La pantalla real abre en «En camino». */
  pestanaInicial?: Tab;
  /**
   * Asignación rápida: quien mira tiene `reassign_shipment_owner` y ve nombres
   * de clientes. «Asignar cliente» abre la ventana flotante en la misma lista.
   * Si no, la fila sigue llevando al panel «Cliente del embarque».
   */
  asignarCliente?: boolean;
  /**
   * SDD-0740 · quien mira tiene permiso de edición de Clientes: la ventana de
   * asignación ofrece «+ Crear cliente nuevo». La server action repite el candado.
   */
  puedeCrearCliente?: boolean;
}) {
  const [seleccion, setSeleccion] = useState<Set<string>>(() => new Set());
  // SDD-0560: el embarque cuyo asistente de borrado está abierto.
  const [guiando, setGuiando] = useState<{ id: string; code: string } | null>(null);

  const seleccionable: Seleccionable | null =
    eliminacion?.estado === "lista"
      ? {
          seleccion,
          // La misma regla que decide el servidor: sin información, bloquea.
          motivo: (id) => shipmentDeleteBlockReason(eliminacion.info[id]),
          onToggle: (id) =>
            setSeleccion((prev) => {
              const next = new Set(prev);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            }),
          onToggleGrupo: (ids) =>
            setSeleccion((prev) => {
              const next = new Set(prev);
              const todos = ids.length > 0 && ids.every((id) => next.has(id));
              for (const id of ids) {
                if (todos) next.delete(id);
                else next.add(id);
              }
              return next;
            }),
          // Sin lectura no hay plan que mostrar, y uno ya eliminado tampoco.
          guiable: (id) => {
            const info = eliminacion.info[id];
            return info !== undefined && !info.bloqueos.already_deleted;
          },
          onGuiar: (id, code) => setGuiando({ id, code }),
        }
      : null;

  // Lo elegido que sigue en la lista y se puede eliminar, por código.
  const elegidos = useMemo(
    () =>
      eliminacion?.estado === "lista"
        ? shipments
            .filter((s) => seleccion.has(s.id) && shipmentDeleteBlockReason(eliminacion.info[s.id]) === null)
            .sort((a, b) => a.code.localeCompare(b.code))
        : [],
    [shipments, seleccion, eliminacion],
  );

  // Marcar una bloqueada permite consultar; nunca la vuelve elegible para borrar.
  const consultados = shipments.filter((s) => seleccion.has(s.id) && seleccionable?.motivo(s.id) != null);
  const ayuda = consultados.map((s) => {
    const motivo = seleccionable?.motivo(s.id);
    if (!motivo) return null;
    return (
      <div key={s.id}>
        <span title={motivo}>{s.code}: {motivoCorto(motivo)}</span>{" "}
        {seleccionable?.guiable(s.id) && (
          <button
            type="button"
            className="studio-emb-pasos"
            aria-label={`Ver los pasos para eliminar ${s.code}`}
            onClick={() => seleccionable.onGuiar(s.id, s.code)}
          >
            Ver los pasos
          </button>
        )}
      </div>
    );
  });
  const [tab, setTab] = useState<Tab>(pestanaInicial);
  const [q, setQ] = useState("");
  const [qContenedor, setQContenedor] = useState("");
  const [qCliente, setQCliente] = useState("");
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>("all");
  const [filtroAdjuntos, setFiltroAdjuntos] = useState<FiltroAdjuntos>("todos");
  const [drawerShipmentId, setDrawerShipmentId] = useState<string | null>(null);
  // Asignación rápida: el embarque elegido primero y después los demás en DTD-0000.
  const [colaAsignar, setColaAsignar] = useState<EmbarqueEnCola[] | null>(null);
  const abrirAsignar = asignarCliente
    ? (id: string) => {
        const sinDueno = shipments
          .filter((x) => x.id && esSinCliente(x.client_markbox))
          .map((x) => ({ id: x.id, code: x.code }));
        const i = sinDueno.findIndex((x) => x.id === id);
        if (i < 0) return;
        setColaAsignar([...sinDueno.slice(i), ...sinDueno.slice(0, i)]);
      }
    : undefined;

  // Counts globales para los tabs (sin search aplicado)
  const tabCounts = useMemo(() => contarPorPestana(shipments), [shipments]);

  const contenedorPorId = useMemo(
    () => new Map((contenedores?.contenedores ?? []).map((c) => [c.id, c])),
    [contenedores],
  );

  // Apply tab + service + search → filas
  const filtradas = useMemo(() => {
    let rows = filtrarPorPestana(shipments, tab);

    if (serviceFilter !== "all") {
      rows = rows.filter((r) => r.shipment_service === serviceFilter);
    }

    // SDD-0507: con / sin adjuntos. Sin conteo no filtra (y el select ni se pinta).
    rows = rows.filter((r) => pasaFiltroAdjuntos(filtroAdjuntos, adjuntos ?? null, r.id));

    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      rows = rows.filter((r) => {
        return (
          r.code.toLowerCase().includes(needle) ||
          (r.client_name ?? "").toLowerCase().includes(needle) ||
          (r.client_markbox ?? "").toLowerCase().includes(needle) ||
          (r.origin ?? "").toLowerCase().includes(needle) ||
          (r.destination ?? "").toLowerCase().includes(needle)
        );
      });
    }

    // SDD-0643: cliente por nombre o Shipping Mark; contenedor por número DTD o ISO.
    if (qCliente.trim()) {
      rows = rows.filter((r) => clienteCoincide(r, qCliente));
    }
    if (qContenedor.trim() && contenedores) {
      rows = rows.filter((r) => {
        const cid = contenedores.porEmbarque[r.id];
        return contenedorCoincide(cid ? contenedorPorId.get(cid) ?? null : null, qContenedor);
      });
    }
    return rows;
  }, [shipments, tab, serviceFilter, q, qCliente, qContenedor, filtroAdjuntos, adjuntos, contenedores, contenedorPorId]);

  // SDD-0643: nivel 1. `null` = sin datos de contenedores: sólo por cliente.
  // El rótulo DDP/FCL sale de `shipments` sin filtrar (revisión M1).
  const grupos = useMemo<GrupoContenedor[] | null>(
    () => (contenedores ? agruparPorContenedor(filtradas, contenedores, shipments) : null),
    [filtradas, contenedores, shipments],
  );
  const groupedFiltered = useMemo(
    () => (grupos ? grupos.flatMap((g) => g.clientes) : groupShipmentsByClient(filtradas)),
    [grupos, filtradas],
  );
  const hayFiltroTexto = Boolean(q.trim() || qCliente.trim() || qContenedor.trim());

  // Default expand: si <3 grupos, todos abiertos; sino, todos cerrados.
  // SDD-0643: se cuenta por contenedor; con un filtro de texto, hasta 5.
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set<string>(),
  );
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set<string>());

  const allExpanded =
    expanded.size === groupedFiltered.length;
  const defaultExpandKey = useMemo(() => {
    if (!grupos) {
      return groupedFiltered.length < 3
        ? new Set(groupedFiltered.map((g) => g.groupKey))
        : new Set<string>();
    }
    const porDefecto = new Set<string>();
    for (const g of grupos) {
      if (g.clientes.length < 3 || (hayFiltroTexto && g.clientes.length <= 5)) {
        for (const c of g.clientes) porDefecto.add(c.groupKey);
      }
    }
    return porDefecto;
  }, [grupos, groupedFiltered, hayFiltroTexto]);
  // Un resultado abre su detalle. Con varios se compara primero la lista.
  const defaultAbiertos = useMemo(
    () =>
      new Set<string>(
        grupos && grupos.length === 1 ? grupos.map((g) => g.key) : [],
      ),
    [grupos],
  );

  // Si el set de grupos cambia (filtros o tab), aplicar defaults una vez
  const groupsKey =
    (grupos ? grupos.map((g) => g.key).join(",") + "#" : "") +
    groupedFiltered.map((g) => g.groupKey).join("|");
  const [lastGroupsKey, setLastGroupsKey] = useState("");
  if (groupsKey !== lastGroupsKey) {
    setExpanded(defaultExpandKey);
    setAbiertos(defaultAbiertos);
    setLastGroupsKey(groupsKey);
  }

  const toggleContenedor = (key: string) => {
    setAbiertos(prev => prev.has(key) ? new Set<string>() : new Set([key]));
  };

  /**
   * SDD-0689: clic en un cliente del detalle. Con un solo embarque abre su ficha
   * (el panel con «Editar»); con varios abre su bloque de embarques y lo trae a la vista.
   */
  const abrirCliente = (c: ClienteDeContenedor) => {
    if (c.shipments.length === 1) {
      setDrawerShipmentId(c.shipments[0].id);
      return;
    }
    setExpanded((prev) => new Set(prev).add(c.groupKey));
    requestAnimationFrame(() => {
      const bloque = document.getElementById(idDeCliente(c.groupKey));
      const panel = bloque?.closest(".emb-panel");
      if (bloque && panel) panel.scrollTop += bloque.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      bloque?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    });
  };

  const toggleGroup = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    setExpanded(new Set(groupedFiltered.map((g) => g.groupKey)));
  };
  const collapseAll = () => {
    setExpanded(new Set());
    setAbiertos(new Set());
  };

  const selectedShipment = drawerShipmentId
    ? shipments.find((s) => s.id === drawerShipmentId) ?? null
    : null;

  return (
    <div style={{ maxWidth: 1280 }}>
      {/* Header */}
      <EncabezadoPagina
        eyebrow="Operación comercial"
        titulo="Embarques."
        subtitulo="Abre un contenedor para consultar sus clientes y envíos."
      />

      {/* Tabs */}
      <div
        role="group"
        aria-label="Embarques por estado"
        className="studio-tabs emb-estados"
        style={{ marginBottom: "var(--s-4)" }}
      >
        {(
          [
            { value: "camino", label: "En camino", count: tabCounts.camino },
            { value: "delivered", label: "Entregados", count: tabCounts.delivered },
            { value: "alerts", label: "Con alerta", count: tabCounts.alerts },
          ] as { value: Tab; label: string; count: number }[]
        ).map((t) => {
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              aria-pressed={active}
              data-activa={active ? "true" : undefined}
              onClick={() => setTab(t.value)}
              className="studio-tab"
            >
              <span>{t.label}</span>
              <span className="studio-tab-n">{t.count}</span>
            </button>
          );
        })}
      </div>

      {/* Toolbar: search + expand/collapse all
          Mobile (<640px): cada item ocupa fila completa (stretch).
          Desktop: search 1fr, select 200, botón inline a la derecha. */}
      <div
        className="emb-toolbar"
        style={{
          display: "flex",
          gap: "var(--s-3)",
          alignItems: "stretch",
          marginBottom: "var(--s-4)",
          flexWrap: "wrap",
        }}
      >
        {contenedores && (
          <div
            className="emb-toolbar-cont"
            // 25 caracteres de 14 px monoespaciado (~8,7 px c/u) + 26 px de
            // padding y borde ≈ 243 px: el texto de ejemplo cabe entero.
            style={{ flex: "0 1 260px", minWidth: 250 }}
          >
            <label className="studio-label" htmlFor="emb-cont">
              Contenedor
            </label>
            <input
              id="emb-cont"
              type="search"
              className="studio-input studio-input-mono"
              placeholder="Nº DTD o ISO" title="Número DTD de 1 a 4 cifras o código ISO"
              value={qContenedor}
              onChange={(e) => setQContenedor(e.target.value)}
            />
          </div>
        )}
        <div
          className="emb-toolbar-cli"
          style={{ flex: "1 1 220px", minWidth: 200 }}
        >
          <label className="studio-label" htmlFor="emb-cli">
            Cliente
          </label>
          <input
            id="emb-cli"
            type="search"
            className="studio-input"
            placeholder="Shipping Mark" title="Nombre o Shipping Mark"
            value={qCliente}
            onChange={(e) => setQCliente(e.target.value)}
          />
        </div>
        <div
          className="emb-toolbar-search"
          style={{ flex: "1 1 220px", minWidth: 200 }}
        >
          <label className="studio-label" htmlFor="emb-q">
            Buscar
          </label>
          <input
            id="emb-q"
            type="search"
            className="studio-input"
            placeholder="Código, ruta…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div
          className="emb-toolbar-svc"
          style={{ flex: "0 1 220px", minWidth: 180 }}
        >
          <label className="studio-label" htmlFor="emb-svc">
            Servicio
          </label>
          <select
            id="emb-svc"
            className="studio-input"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value as ServiceFilter)}
          >
            <option value="all">Todos los servicios</option>
            {SERVICE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {adjuntos != null && (
          <div
            className="emb-toolbar-adj"
            style={{ flex: "0 1 180px", minWidth: 160 }}
          >
            <label className="studio-label" htmlFor="emb-adj">
              Adjuntos
            </label>
            <select
              id="emb-adj"
              className="studio-input"
              value={filtroAdjuntos}
              onChange={(e) => setFiltroAdjuntos(e.target.value as FiltroAdjuntos)}
            >
              {FILTRO_ADJUNTOS_OPCIONES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="emb-toolbar-alcance">
          <label className="studio-label" htmlFor="emb-alcance">Alcance</label>
          <select id="emb-alcance" className="studio-input"
            value={tab === "active" || tab === "all" ? tab : "vista"}
            onChange={(e) => setTab(e.target.value === "vista" ? "camino" : e.target.value as Tab)}>
            <option value="vista">Por pestaña</option>
            <option value="active">Origen y destino ({tabCounts.active})</option>
            <option value="all">Todos los estados ({tabCounts.all})</option>
          </select>
        </div>
        {!grupos && groupedFiltered.length > 0 && (
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-sm emb-toolbar-toggle"
            onClick={allExpanded ? collapseAll : expandAll}
          >
            {allExpanded ? "Colapsar todo" : "Expandir todo"}
          </button>
        )}
      </div>
      {/* Responsive: mobile-first stack del toolbar + header del grupo */}
      <style>{`
        /* El Shipping Mark es el enlace a la ficha del cliente: va a la
           derecha, siempre a la misma altura. Lleva a otra pantalla por sí
           solo, así que va en azul con subrayado fino (BD-076, regla 6).
           No baja de 32 px, ni de 44 px en pantallas táctiles angostas. */
        .emb-ficha-link {
          display: inline-flex;
          align-items: center;
          gap: var(--s-1);
          flex-shrink: 0;
          min-height: 32px;
          padding: 0 var(--s-2);
          border-radius: var(--r-sm);
          font: 700 11px/1 var(--f-mono);
          letter-spacing: 0.02em;
          color: var(--accion-text);
          text-decoration: underline;
          text-decoration-thickness: 1px;
          text-underline-offset: 3px;
          white-space: nowrap;
          transition: background var(--dur-fast) var(--ease);
        }
        .emb-ficha-link > span { display: inline-flex; }
        /* Tinte al 8 % de --accion, no --accion-tint: sobre --bg-elevated el
           14 % del tema oscuro deja el texto en 4,29:1; al 8 % da 4,79:1 en
           oscuro y 5,96:1 en claro (misma medida que .mention-chip). */
        .emb-ficha-link:hover { background: color-mix(in srgb, var(--accion) 8%, transparent); }
        .emb-ficha-link:focus-visible { outline: 2px solid var(--accion); outline-offset: -2px; }
        .emb-cliente-celda {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--s-3);
        }
        .emb-group-fila {
          display: flex;
          align-items: center;
          transition: background var(--dur-fast) var(--ease);
        }
        .emb-group-fila:hover, .emb-group-fila[data-abierto="true"] { background: var(--bg-elevated); }
        .emb-group-fila > .emb-ficha-link { margin-right: var(--s-3); }
        @media (max-width: 640px) {
          .emb-ficha-link { min-height: 44px; }
          .emb-group-fila { flex-wrap: wrap; }
          .emb-group-fila > .emb-group-header { flex-basis: 100% !important; }
          .emb-group-fila > .emb-ficha-link { margin: 0 0 var(--s-2) 48px; }
        }
        @media (max-width: 640px) {
          .studio-tabs.emb-estados {
            display: grid;
            grid-template-columns: repeat(3, minmax(0,1fr));
            width: 100%;
          }
          .emb-estados .studio-tab {
            flex-direction: column;
            gap: var(--s-1);
            padding: var(--s-2) 0;
            min-width: 0;
            white-space: normal;
          }
          .emb-toolbar-search, .emb-toolbar-alcance,
          .emb-toolbar-svc, .emb-toolbar-adj {
            flex: 1 1 44% !important;
            min-width: 0 !important;
          }
          .emb-toolbar input, .emb-toolbar select { width: 100%; min-width: 0; }
          .emb-toolbar-cont, .emb-toolbar-cli { flex: 1 1 44% !important; min-width: 0 !important; }
          .emb-toolbar-search { flex-basis: 100% !important; }
          /* Una fila para códigos largos en pantallas muy angostas. */
          @media (max-width: 350px) {
            .emb-toolbar-cont, .emb-toolbar-cli { flex-basis: 100% !important; }
          }
          .emb-toolbar-toggle {
            align-self: flex-start;
          }
          /* Header de grupo: 2 filas en mobile
             Row 1: chev + nombre (full)
             Row 2: badges + m³ */
          .emb-group-header {
            grid-template-columns: 24px 1fr auto !important;
            row-gap: 6px !important;
          }
          .emb-group-header > :nth-child(1) {
            grid-row: 1 / span 2;
            align-self: start;
            margin-top: 2px;
          }
          .emb-group-header > :nth-child(2) {
            grid-row: 1;
            grid-column: 2 / -1;
          }
          .emb-group-header > :nth-child(3) {
            grid-row: 2;
            grid-column: 2;
            justify-self: start;
          }
          .emb-group-header > :nth-child(4) {
            grid-row: 2;
            grid-column: 3;
            justify-self: end;
          }
        }
        @media (min-width: 641px) {
          .emb-toolbar-toggle {
            align-self: flex-end;
            margin-left: auto;
          }
        }
      `}</style>

      {/* SDD-0522: sin saber qué bloquea cada embarque no se ofrece borrar. */}
      {eliminacion?.estado === "no_disponible" && (
        <p
          role="status"
          style={{
            margin: "0 0 var(--s-3)",
            font: "500 12.5px/1.4 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          No se pudo comprobar qué embarques se pueden eliminar. Recarga la página.
        </p>
      )}

      {/* SDD-0507: si no se pudo contar, se dice; la columna no se pinta. */}
      {adjuntos === null && (
        <p
          role="status"
          style={{
            margin: "0 0 var(--s-3)",
            font: "500 12.5px/1.4 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          No se pudieron contar los adjuntos.
        </p>
      )}

      {/* SDD-0643: sin contenedores no se inventa un «Sin contenedor». */}
      {contenedores === null && (
        <div style={{ marginBottom: "var(--s-3)" }}>
          <Aviso tono="atencion" compacto>
            No se pudieron leer los contenedores. La lista se agrupa sólo por cliente.
          </Aviso>
        </div>
      )}
      {tope !== undefined && (
        <div style={{ marginBottom: "var(--s-3)" }}>
          <Aviso tono="info" compacto>
            Se muestran los {tope} embarques más recientes. Los anteriores no entran en esta vista.
          </Aviso>
        </div>
      )}

      {/* Tabla agrupada o empty */}
      {groupedFiltered.length === 0 ? (
        <EmptyState
          eyebrow={
            hayFiltroTexto || filtroAdjuntos !== "todos"
              ? "Sin resultados"
              : tab === "all"
                ? "Catálogo vacío"
                : "Sin envíos en este tab"
          }
          title={
            hayFiltroTexto
              ? "Ningún envío matchea la búsqueda."
              : filtroAdjuntos !== "todos"
                ? filtroAdjuntos === "con"
                  ? "Ningún envío de esta vista tiene adjuntos."
                  : "Todos los envíos de esta vista tienen adjuntos."
              : tab === "all"
                ? "Aún no hay envíos registrados."
                : tab === "alerts"
                  ? "Sin envíos con alertas activas."
                  : tab === "delivered"
                    ? "Sin envíos entregados todavía."
                    : tab === "camino"
                      ? "Ningún envío va en el mar ahora."
                      : "Sin envíos activos en origen ni en destino."
          }
          description={
            hayFiltroTexto
              ? "Prueba ajustar los términos de búsqueda."
              : filtroAdjuntos !== "todos"
                ? "Cambia el filtro «Adjuntos» a «Todos» para ver el resto."
              : "Crea envíos desde Estimados (convertir estimado aceptado) o desde /tracking/nuevo."
          }
        />
      ) : grupos ? (
        <ListaDeContenedores
          grupos={grupos}
          abiertos={abiertos}
          toggleContenedor={toggleContenedor}
          montos={montos}
          estimados={estimados}
          facturacion={facturacion}
          onAbrirCliente={abrirCliente}
          renderClientes={(g) => (
            <GroupedTable
              groups={g.clientes}
              expanded={expanded}
              toggleGroup={toggleGroup}
              onRowClick={(id) => setDrawerShipmentId(id)}
              onAsignarCliente={abrirAsignar}
              adjuntos={adjuntos ?? null}
              seleccionable={seleccionable}
            />
          )}
        />
      ) : (
        <GroupedTable
          groups={groupedFiltered}
          expanded={expanded}
          toggleGroup={toggleGroup}
          onRowClick={(id) => setDrawerShipmentId(id)}
          onAsignarCliente={abrirAsignar}
          adjuntos={adjuntos ?? null}
          seleccionable={seleccionable}
        />
      )}

      {selectedShipment && (
        <ShipmentDetailDrawer
          shipment={selectedShipment}
          cajas={estadoDeCajas(cajasPorEnvio, selectedShipment.id)}
          onClose={() => setDrawerShipmentId(null)}
        />
      )}

      {colaAsignar && (
        <AsignarClienteDialog cola={colaAsignar} sinCliente puedeCrearCliente={puedeCrearCliente} onClose={() => setColaAsignar(null)} />
      )}

      {seleccionable && (elegidos.length > 0 || consultados.length > 0) && (
        <PanelDeBorrado
          ayuda={ayuda}
          cantidadSeleccionada={elegidos.length + consultados.length}
          elegidos={elegidos}
          eliminacion={eliminacion}
          onCancelar={() => setSeleccion(new Set())}
          onBorrado={() => setSeleccion(new Set())}
        />
      )}

      {seleccionable && guiando && (
        <AsistenteEnEmbarques
          embarque={guiando}
          onClose={() => setGuiando(null)}
          onEliminado={() => {
            setSeleccion((prev) => {
              const next = new Set(prev);
              next.delete(guiando.id);
              return next;
            });
            setGuiando(null);
          }}
        />
      )}
    </div>
  );
}

/**
 * SDD-0560 · El asistente montado desde la lista. Como el panel de borrado,
 * sólo se monta cuando se abre: quien no puede borrar no depende del toast.
 * El éxito final es UN aviso (AVS-01); la lista se revalida sola.
 */
function AsistenteEnEmbarques({
  embarque,
  onClose,
  onEliminado,
}: {
  embarque: { id: string; code: string };
  onClose: () => void;
  onEliminado: () => void;
}) {
  const toast = useToast();
  return (
    <AsistenteBorrado
      shipmentId={embarque.id}
      shipmentCode={embarque.code}
      onClose={onClose}
      onEliminado={(hecho) => {
        toast.show({
          eventKey: "shipments:deleted",
          tone: "success",
          message: hecho,
          priority: "normal",
          scope: "module",
          dedupeKey: `shipments:deleted:${embarque.code}`,
        });
        onEliminado();
      }}
    />
  );
}

/**
 * SDD-0522/0710 · Barra + diálogo + aviso. Sólo se monta con selección.
 * La barra ocupa espacio en el flujo, se pega al borde inferior y limita su
 * altura; varios motivos se recorren sin depender de un colchón fijo.
 * El diálogo sigue como hermano para conservar su posicionamiento independiente.
 */
function PanelDeBorrado({
  ayuda,
  cantidadSeleccionada,
  elegidos,
  eliminacion,
  onCancelar,
  onBorrado,
}: {
  ayuda: ReactNode;
  cantidadSeleccionada: number;
  elegidos: ShipmentListRow[];
  eliminacion: EliminacionEmbarques | undefined;
  onCancelar: () => void;
  onBorrado: () => void;
}) {
  const toast = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string | undefined>(undefined);
  const [borrando, startBorrado] = useTransition();

  const cerrarConfirmacion = () => {
    if (borrando) return;
    setConfirmar(false);
    setErrorBorrado(undefined);
  };

  const confirmarBorrado = (motivo: string) => {
    const ids = eliminacion?.estado === "lista"
      ? elegidos.filter((s) => shipmentDeleteBlockReason(eliminacion.info[s.id]) === null).map((s) => s.id) : [];
    if (ids.length === 0 || ids.length > MAX_LOTE_BORRADO) return;
    // Limpiar antes de reintentar: el diálogo reabre su candado cuando cambia
    // `error`, también si la acción repite el mismo mensaje.
    setErrorBorrado(undefined);
    startBorrado(async () => {
      try {
        const resultado = await deleteShipmentsAction(ids, motivo);
        if (resultado.ok) {
          setConfirmar(false);
          toast.show({
            eventKey: "shipments:deleted",
            tone: "success",
            message:
              resultado.deleted === 1
                ? `Embarque ${resultado.codes[0] ?? ""} eliminado. Ya no aparece en Embarques, Tracking ni el Portal.`
                : `${resultado.deleted} embarques eliminados. Ya no aparecen en Embarques, Tracking ni el Portal.`,
            priority: "normal",
            scope: "module",
            dedupeKey: `shipments:deleted:${resultado.codes.join(",")}`,
          });
          onBorrado();
        } else {
          setErrorBorrado(resultado.error);
        }
      } catch {
        setErrorBorrado(BORRADO_SIN_CONFIRMAR);
      }
    });
  };

  return (
    <>
      <BarraDeSeleccion
        ayuda={ayuda}
        cantidad={cantidadSeleccionada}
        eliminables={elegidos.length}
        pending={borrando}
        onEliminar={() => {
          setErrorBorrado(undefined);
          setConfirmar(true);
        }}
        onCancelar={onCancelar}
      />
      <ConfirmDialog
        open={confirmar}
        danger
        reason
        reasonRequired
        reasonLabel="Motivo (obligatorio, sin datos personales)"
        reasonPlaceholder="p. ej. Embarques de prueba"
        title={elegidos.length === 1 ? "Eliminar 1 embarque" : `Eliminar ${elegidos.length} embarques`}
        message={mensajeConfirmacion(elegidos, eliminacion)}
        confirmLabel={elegidos.length === 1 ? "Eliminar embarque" : "Eliminar embarques"}
        pending={borrando}
        error={errorBorrado}
        onCancel={cerrarConfirmacion}
        onConfirm={confirmarBorrado}
      />
    </>
  );
}

/** El texto del diálogo: qué se elimina, qué pasa y qué se conserva. */
function mensajeConfirmacion(
  elegidos: ShipmentListRow[],
  eliminacion: EliminacionEmbarques | undefined,
): string {
  const codigos = elegidos.map((s) => s.code).join(", ");
  const avisos =
    eliminacion?.estado === "lista"
      ? shipmentDeleteWarningsSummary(elegidos.map((s) => eliminacion.info[s.id]))
      : null;
  return [
    `Vas a eliminar ${elegidos.length === 1 ? "el embarque" : `${elegidos.length} embarques`}: ${codigos}.`,
    "Desaparecen de Embarques, Tracking, el Portal del cliente y el calendario, y se cancelan sus avisos pendientes.",
    "Sus códigos no se pueden volver a usar. Solo se recuperan desde la base de datos.",
    avisos,
  ]
    .filter(Boolean)
    .join(" ");
}

// ── Barra de selección (SDD-0522) ──────────────────────────────
// Mismo panel que la barra masiva del Almacén CN: aparece sólo con selección.

function BarraDeSeleccion({
  ayuda,
  cantidad,
  eliminables,
  pending,
  onEliminar,
  onCancelar,
}: {
  ayuda: ReactNode;
  cantidad: number;
  eliminables: number;
  pending: boolean;
  onEliminar: () => void;
  onCancelar: () => void;
}) {
  const excede = eliminables > MAX_LOTE_BORRADO;
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={`Selección de embarques · ${cantidad}`}
      style={{
        position: "sticky",
        bottom: "var(--s-4)",
        margin: "var(--s-4) auto",
        zIndex: 70,
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "40dvh",
        overflowY: "auto",
        overflowWrap: "anywhere",
        background: "var(--glass-bg)",
        backdropFilter: "var(--glass-blur)",
        WebkitBackdropFilter: "var(--glass-blur)",
        border: "1px solid var(--glass-border)",
        color: "var(--glass-ink)",
        borderRadius: "var(--r-md)",
        boxShadow: "var(--glass-shadow), var(--glass-hi)",
        padding: "10px 14px",
        display: "flex",
        flexDirection: "column",
        gap: "var(--s-2)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <span style={{ font: "700 12.5px/1 var(--f-sans)", color: "var(--glass-ink)", whiteSpace: "nowrap" }}>
          {cantidad === 1 ? "1 embarque seleccionado" : `${cantidad} embarques seleccionados`}
        </span>
        <span aria-hidden style={{ width: 1, height: 20, background: "var(--glass-border)" }} />
        <button
          type="button"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          onClick={onCancelar}
          disabled={pending}
        >
          Cancelar selección
        </button>
        {eliminables > 0 && <button
          type="button"
          className="studio-btn studio-btn-danger studio-btn-sm"
          onClick={onEliminar}
          disabled={pending || excede || eliminables === 0}
          aria-describedby={excede ? "emb-borrado-excede" : undefined}
        >
          {eliminables < cantidad ? `Eliminar ${eliminables}…` : "Eliminar…"}
        </button>}
      </div>
      {ayuda}
      {excede && (
        <p id="emb-borrado-excede" role="status" style={{ margin: 0, font: "600 11.5px/1.3 var(--f-sans)" }}>
          Elige hasta {MAX_LOTE_BORRADO} por vez: quita {eliminables - MAX_LOTE_BORRADO} de la selección.
        </p>
      )}
    </div>
  );
}

// ── Grouped Table ──────────────────────────────────────────────

/**
 * SDD-0643 · Nivel 1: un acordeón por contenedor. La cabecera dice el nombre
 * («DDP 64», «FCL 63»), el número ISO, la naviera, la ETA, el estado y
 * los conteos; el cuerpo es el acordeón por cliente (nivel 2) con sus
 * embarques (nivel 3).
 */
function ListaDeContenedores({
  grupos,
  abiertos,
  toggleContenedor,
  montos,
  estimados,
  facturacion,
  onAbrirCliente,
  renderClientes,
}: {
  grupos: GrupoContenedor[];
  abiertos: Set<string>;
  toggleContenedor: (key: string) => void;
  montos?: MontosDeContenedores;
  estimados?: EstimadosDeContenedores;
  facturacion?: FacturacionExc0674;
  onAbrirCliente: (c: ClienteDeContenedor) => void;
  renderClientes: (g: GrupoContenedor) => ReactNode;
}) {
  const [vistas, setVistas] = useState<Record<string, string>>({});
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}>
      {grupos.map((g) => {
        const abierto = abiertos.has(g.key);
        const c = g.contenedor;
        const estado = c ? CONTAINER_STATUS[c.status as ContainerStatus] : undefined;
        const puedeFacturar = c && facturacion?.estado === "lista" && facturacion.contenedores.includes(c.id);
        const opciones = puedeFacturar ? ["Clientes", "Envíos", "Facturación"] : ["Clientes", "Envíos"];
        const vista = !c ? "Envíos" : opciones.includes(vistas[g.key]) ? vistas[g.key] : "Clientes";
        const cambiarVista = (nombre: string) => setVistas(prev => ({ ...prev, [g.key]: nombre }));
        const cuerpoId = `emb-cont-${g.key}`;
        const nClientes = g.clientes.length;
        // SDD-0689: el dinero del encabezado solo llega a quien ve Facturación (la página decide).
        // Peso y dinero se suman sobre el contenedor entero, no sobre lo que dejó pasar la pestaña.
        const listaMontos = montos?.estado === "lista" ? montos.porEmbarque : undefined;
        const listaEstimados =
          estimados?.estado === "lista" ? estimados.porEmbarque : undefined;
        const dinero = listaMontos ? sumarMontos(g.completo.envios, listaMontos) : null;
        const estimado = listaMontos
          ? sumarEstimados(g.completo.envios, listaEstimados, listaMontos)
          : null;
        const estimadoVisible =
          dinero?.facturas === 0 && estimado && estimado.cantidad > 0 ? estimado : null;
        // SDD-0690 §3.5: «Facturado» = todos los clientes del contenedor entero con factura emitida viva.
        const facturado =
          !!c && !!listaMontos && contenedorFacturado(g, listaMontos);
        return (
          <section
            key={g.key}
            aria-label={g.nombre}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--r-lg)",
              overflow: "hidden",
            }}
          >
            <div
              className="emb-cont-heading-row"
              data-reserva-monto={!c && dinero ? "true" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                background: abierto ? "var(--bg-elevated)" : undefined,
              }}
            >
            <button
              type="button"
              aria-expanded={abierto}
              aria-controls={abierto ? cuerpoId : undefined}
              onClick={() => toggleContenedor(g.key)}
              className="emb-cont-header"
              style={{
                flex: 1,
                minWidth: 0,
                width: "100%",
                display: "grid",
                gridTemplateColumns: "24px minmax(0, 1fr) auto",
                gap: "var(--s-3)",
                padding: "var(--s-4) var(--s-5)",
                background: abierto ? "var(--bg-elevated)" : undefined,
                border: 0,
                textAlign: "left",
                cursor: "pointer",
                alignItems: "center",
                color: "inherit",
                transition: "background var(--dur-fast) var(--ease)",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  color: "var(--ink-soft)",
                  transform: abierto ? "rotate(90deg)" : "none",
                  transition: "transform var(--dur-fast) var(--ease)",
                }}
              >
                {Icon.chevR(16)}
              </span>
              <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ font: "800 16px/1.2 var(--f-sans)", color: "var(--ink)" }}>
                    {g.nombre}
                  </span>
                  {c?.containerNo && (
                    <span
                      style={{
                        font: "700 12px/1 var(--f-mono)",
                        overflowWrap: "anywhere",
                        color: "var(--ink)",
                        letterSpacing: "0.02em",
                      }}
                    >
                      {c.containerNo}
                    </span>
                  )}
                  {facturado && (
                    <span data-testid="encabezado-facturado">
                      <Badge tone="success" size="sm">
                        Facturado
                      </Badge>
                    </span>
                  )}
                  {g.alertas > 0 && (
                    <Badge tone="danger" size="sm">
                      {g.alertas} alerta{g.alertas === 1 ? "" : "s"}
                    </Badge>
                  )}
                  {estado && (
                    <Badge tone={estado.tone} size="sm">
                      {estado.label}
                    </Badge>
                  )}
                </span>
                {c ? (
                  <span
                    style={{
                      font: "500 12px/1.3 var(--f-sans)",
                      color: "var(--ink-soft)",
                      display: "flex",
                      gap: "var(--s-3)",
                      flexWrap: "wrap",
                    }}
                  >
                    <span>{c.naviera ?? "Sin naviera"}</span>
                    <span>ETA {c.eta ? formatFecha(c.eta) : "sin fecha"}</span>
                    <span style={{ font: "500 11.5px/1.3 var(--f-mono)" }}>{c.ref}</span>
                  </span>
                ) : (
                  <span style={{ font: "500 12px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                    Embarques que no van en ningún contenedor.
                  </span>
                )}
              </span>
              <span className="emb-metricas">
                <span>{fmtNumero(nClientes)} {nClientes === 1 ? "cliente" : "clientes"}</span>
                <span>{fmtNumero(g.embarques)} {g.embarques === 1 ? "envío" : "envíos"}</span>
                <span>{g.cajas == null ? "— cajas" : textoCajas(g.cajas)}</span>
                <span>{g.completo.enviosSinPeso === g.completo.envios.length ? "Sin peso" : textoPeso(g.completo.pesoKg)}</span>
                <span>{formatCbm(g.totalCbm)} m³</span>
              </span>
            </button>
            {c && dinero && (
              estimadoVisible ? (
                <MontoOculto
                  etiqueta="Estimado"
                  texto={fmtUsd(estimadoVisible.montoUsd)}
                  sinMonto={textoSinMonto(dinero, facturado)}
                  contenedor={g.nombre}
                  testId="estimado-contenedor"
                />
              ) : (
                <MontoOculto
                  texto={dinero.sinFacturarUsd > 0 ? fmtUsd(dinero.sinFacturarUsd) : null}
                  sinMonto={textoSinMonto(dinero, facturado)}
                  contenedor={g.nombre}
                />
              )
            )}
            </div>
            {abierto && (
              <div
                id={cuerpoId}
                style={{
                  padding: "var(--s-3)",
                  borderTop: "1px solid var(--border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--s-3)",
                }}
              >
                {c && (
                  <div className="studio-tabs" role="group" aria-label={`Vista de ${g.nombre}`}>
                    {opciones.map(nombre => (
                      <button key={nombre} type="button" className="studio-tab"
                        aria-pressed={vista === nombre} data-activa={vista === nombre ? "true" : undefined}
                        onClick={() => cambiarVista(nombre)}>{nombre}</button>
                    ))}
                  </div>
                )}
                <div key={vista} className="emb-panel" role="region" aria-label={`${vista} de ${g.nombre}`} tabIndex={0}>
                  {vista === "Clientes" && (
                    <>
                      <FranjaDeTotales grupo={g} montos={montos} estimados={estimados} />
                      <DetallePorCliente grupo={g} montos={montos} estimados={estimados} onAbrirCliente={cliente => {
                        if (cliente.shipments.length > 1) cambiarVista("Envíos");
                        onAbrirCliente(cliente);
                      }} />
                    </>
                  )}
                  {vista === "Facturación" && c && facturacion?.estado === "lista" && (
                    <FacturarContenedor grupo={g} facturados={facturacion.facturados[c.id] ?? {}}
                      preordenes={preordenesDeGrupo(g, montos)} />
                  )}
                  {vista === "Envíos" && renderClientes(g)}
                </div>
              </div>
            )}
          </section>
        );
      })}
      <style>{`
        .emb-cont-header { background: transparent; }
        .emb-panel { max-height: 56dvh; overflow: auto; display: grid; grid-template-columns: minmax(0,1fr); gap: var(--s-3); }
        .emb-cont-heading-row { container-type: inline-size; }
        .emb-cont-heading-row > [data-testid="total-sin-facturar"],
        .emb-cont-heading-row > [data-testid="estimado-contenedor"] { flex: 0 0 252px; }
        @media (min-width: 641px) {
          .emb-cont-heading-row[data-reserva-monto]::after { content: ""; flex: 0 0 252px; }
        }
        .emb-metricas { display: grid; grid-template-columns: 90px 86px 90px 112px 98px;
          align-items: center; justify-items: end; gap: var(--s-1); font-variant-numeric: tabular-nums;
          font-family: var(--f-sans); font-size: var(--t-cuerpo-compacto); font-weight: 700; color: var(--ink); }
        .emb-metricas > span { white-space: nowrap; }
        @container (max-width: 1080px) {
          .emb-cont-header { grid-template-columns: 20px minmax(0,1fr) !important; }
          .emb-metricas { grid-column: 2; justify-items: end; grid-template-columns: repeat(auto-fit,minmax(min(108px,100%),1fr)); }
        }
        .emb-cont-header:hover { background: var(--bg-elevated); }
        .emb-cliente-link { all: unset; cursor: pointer; border-radius: var(--r-sm); display: inline-flex; align-items: center; min-height: 32px; }
        .emb-doc-link { color: var(--accion-text); font-weight: 700; text-decoration: none; border-radius: var(--r-sm); display: inline-flex; align-items: center; min-height: 32px; }
        .emb-doc-link:hover { text-decoration: underline; }
        .emb-doc-link:focus-visible { outline: 2px solid var(--accion); outline-offset: 2px; }
        .emb-detalle-scroll:focus-visible { outline: 2px solid var(--accion); outline-offset: -2px; }
        .emb-estimado { color: var(--ink-soft); font-weight: 600; }
        .emb-cliente-link:hover { text-decoration: underline; }
        .emb-ojo:hover { background: var(--bg-elevated) !important; }
        .emb-ojo:focus-visible { outline: 2px solid var(--accion); outline-offset: 2px; }
        .emb-cliente-link:focus-visible { outline: 2px solid var(--accion); outline-offset: 2px; }
        /* La tarjeta recorta lo que sale (overflow hidden): el foco va adentro. */
        .emb-cont-header:focus-visible { outline-offset: -3px; }
        @media (max-width: 640px) {
          .emb-cont-heading-row {
            flex-direction: column;
          }
          .emb-cont-heading-row > [data-testid="total-sin-facturar"],
          .emb-cont-heading-row > [data-testid="estimado-contenedor"] {
            align-self: stretch;
            flex-basis: auto;
            flex-wrap: wrap;
            padding: var(--s-2) var(--s-5);
          }
          .emb-cont-header {
            grid-template-columns: 24px minmax(0, 1fr) !important;
          }
          .emb-cont-header > :nth-child(3) {
            grid-column: 2;
            justify-content: flex-start !important;
          }
        }
      `}</style>
    </div>
  );
}

/** SDD-0689: cuánto se muestra el monto al oprimir el ojo. */
export const SEGUNDOS_MONTO_VISIBLE = 4;

/**
 * SDD-0689 → SDD-0690: qué dice el encabezado cuando no hay monto en USD que ocultar.
 *  - sin facturas: «Sin precios cargados»;
 *  - todos los clientes del contenedor con factura emitida viva (§3.5): «Facturado»;
 *  - sin pre-órdenes pero con algún cliente sin precio: «Clientes sin precio»;
 *  - con pre-órdenes que no suman en USD (otra moneda): «Sin monto en USD». Nunca «$0.00».
 */
function textoSinMonto(
  m: { facturas: number; borradores: number; otraMoneda: number },
  facturado: boolean,
): string {
  if (m.facturas === 0) return "Sin precios cargados";
  if (facturado) return "Facturado";
  if (m.borradores === 0) return "Clientes sin precio";
  // SDD-0690: pre-órdenes en USD que suman $0 no son «otra moneda».
  return m.otraMoneda > 0 ? "Sin monto en USD" : "Pre-orden sin monto";
}

/**
 * SDD-0690 · La pre-orden pendiente de cada cliente del contenedor ENTERO (sin filtro), por Shipping
 * Mark en MAYÚSCULAS, para «Facturar». Una pre-orden en $0 o en otra moneda también viaja (con
 * `totalUsd` null o 0): ese cliente no va al camino tecleado, se corrige en Facturación. Sale de los
 * mismos `montos` que decide la página: sin ellos, nada.
 */
function preordenesDeGrupo(
  g: GrupoContenedor,
  montos: MontosDeContenedores | undefined,
): Record<string, PreordenDeCliente> {
  const out: Record<string, PreordenDeCliente> = {};
  if (montos?.estado !== "lista") return out;
  for (const cl of g.completo.clientes) {
    const mb = (cl.clientMarkbox ?? "").trim().toUpperCase();
    if (!mb) continue;
    const pres = sumarMontos(cl.shipments, montos.porEmbarque).documentos.filter((d) => d.preorden);
    // La válida primero; si no hay, la inválida, para avisar en vez de ofrecer teclear.
    const po = pres.find((d) => d.totalUsd != null && d.totalUsd > 0) ?? pres[0];
    if (po) out[mb] = { invoiceId: po.invoiceId, invoiceCode: po.invoiceCode, totalUsd: po.totalUsd };
  }
  return out;
}

/**
 * SDD-0689 · «Total sin facturar» del encabezado, oculto por privacidad: la pantalla queda abierta en la
 * PC de la oficina (Sam, 2026-11-20: «la opción del ojito como lo hace QuickBooks»). El ojo lo muestra
 * {@link SEGUNDOS_MONTO_VISIBLE} segundos y vuelve a ocultarlo. Adentro, en la franja del contenedor, los
 * montos se ven completos. `texto` null = no hay monto en USD sin facturar: se muestra `sinMonto`.
 */
function MontoOculto({
  texto,
  sinMonto,
  contenedor,
  etiqueta = "Sin facturar",
  testId = "total-sin-facturar",
}: {
  texto: string | null;
  sinMonto: string;
  contenedor: string;
  /** SDD-0729: «Sin facturar» para pre-órdenes; «Estimado» para el precio público. */
  etiqueta?: string;
  testId?: string;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), SEGUNDOS_MONTO_VISIBLE * 1000);
    return () => clearTimeout(t);
  }, [visible]);
  const que = etiqueta === "Sin facturar" ? "el total sin facturar" : "el precio estimado";
  return (
    <span
      data-testid={testId}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--s-2)",
        paddingRight: "var(--s-5)",
        font: "600 11.5px/1 var(--f-mono)",
        color: "var(--ink-soft)",
        whiteSpace: "nowrap",
      }}
    >
      {texto == null ? (
        sinMonto
      ) : (
        <>
          {etiqueta}
          <span aria-live="polite" style={{ minWidth: 88, textAlign: "right" }}>
            {visible ? texto : <span aria-hidden="true">••••••</span>}
          </span>
          <button
            type="button"
            className="emb-ojo"
            aria-pressed={visible}
            aria-label={`Mostrar u ocultar ${que} de ${contenedor} (se oculta solo a los ${SEGUNDOS_MONTO_VISIBLE} segundos)`}
            onClick={() => setVisible((v) => !v)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 32,
              height: 32,
              padding: 0,
              border: "1px solid var(--border)",
              borderRadius: "var(--r-md)",
              background: "var(--bg-surface)",
              color: "var(--ink-soft)",
              cursor: "pointer",
            }}
          >
            {visible ? Icon.eyeOff(16) : Icon.eye(16)}
          </button>
        </>
      )}
    </span>
  );
}

/** SDD-0689: id del bloque de embarques de un cliente, para llevarlo a la vista. */
function idDeCliente(groupKey: string): string {
  return `emb-cli-${groupKey}`;
}

/** SDD-0661: «1 caja» · «1.234 cajas». */
function textoCajas(n: number): string {
  return `${fmtNumero(n)} ${n === 1 ? "caja" : "cajas"}`;
}

/** SDD-0661: cajas recibidas; sin recepción, «Sin recepción» (decisión de Sam: nunca 0). */
function textoRecibidas(n: number | null): string {
  return n == null ? "Sin recepción" : fmtNumero(n);
}

/** SDD-0665: «1.234,5 kg». */
function textoPeso(kg: number): string {
  return `${fmtNumero(kg)} kg`;
}

/** SDD-0665: el peso de un cliente; si ninguno de sus envíos lo tiene, «Sin peso» (no 0). */
function textoPesoCliente(c: ClienteDeContenedor): string {
  return c.enviosSinPeso === c.shipments.length ? "Sin peso" : textoPeso(c.stats.totalWeight);
}

/**
 * SDD-0690 · Versión B de Sam (2026-11-20): Total del embarque / Pagado / Saldo. Sin facturas ni
 * pre-órdenes no hay precio cargado: «Sin precio», nunca $0.00 inventado.
 */
type CampoDinero = "total" | "pagado" | "saldo";

function textoMonto(
  m: MontoAcumulado,
  campo: CampoDinero,
  estimado?: EstimadoAcumulado | null,
): string {
  if (m.facturas === 0) {
    // SDD-0729: sin factura ni pre-orden, el total puede ser un estimado; se
    // etiqueta para no confundirlo con un monto facturado. El saldo y lo
    // pagado quedan ocultos («—») hasta facturar.
    if (estimado && estimado.cantidad > 0) {
      return campo === "total" ? `Estimado ${fmtUsd(estimado.montoUsd)}` : "—";
    }
    return "Sin precio";
  }
  if (campo === "total") return fmtUsd(m.totalUsd);
  if (campo === "pagado") return fmtUsd(m.pagadoUsd);
  return fmtUsd(saldoUsd(m));
}

/**
 * SDD-0690 · El total en color lleva a su documento en Facturación: la factura si ya está emitida; si
 * no, la pre-orden. Ahí se edita, con el RBAC de Facturación.
 * SDD-0729: si además hay embarques sin factura con estimado, se muestra
 * aparte y con etiqueta «Estimado»; el monto real no se reemplaza.
 */
function MontoConEnlace({
  m,
  estimado,
}: {
  m: MontoAcumulado;
  estimado?: EstimadoAcumulado | null;
}) {
  const doc = documentoDeEnlace(m);
  const texto = textoMonto(m, "total", estimado);
  const estimadoAparte = m.facturas > 0 && estimado && estimado.cantidad > 0 ? estimado : null;
  const contenido = (
    <>
      {texto}
      {estimadoAparte && (
        <span
          className="emb-estimado"
          title="Precio estimado de embarques sin factura; no es un monto facturado"
        >
          {" "}
          · Estimado {fmtUsd(estimadoAparte.montoUsd)}
        </span>
      )}
    </>
  );
  if (!doc || m.facturas === 0) return contenido;
  const que = doc.preorden ? "la pre-orden" : "la factura";
  return (
    <Link
      href={`/studio/facturacion/${encodeURIComponent(doc.invoiceCode)}`}
      className="emb-doc-link"
      title={`Abrir ${que} ${doc.invoiceCode} en Facturación`}
    >
      {contenido}
    </Link>
  );
}

/** SDD-0661: franja de totales al abrir el contenedor. */
function FranjaDeTotales({
  grupo,
  montos,
  estimados,
}: {
  grupo: GrupoContenedor;
  montos?: MontosDeContenedores;
  estimados?: EstimadosDeContenedores;
}) {
  // SDD-0690: dinero y peso del contenedor entero, como el encabezado (no lo filtrado por la vista).
  const listaMontos = montos?.estado === "lista" ? montos.porEmbarque : undefined;
  const listaEstimados = estimados?.estado === "lista" ? estimados.porEmbarque : undefined;
  const total = listaMontos ? sumarMontos(grupo.completo.envios, listaMontos) : null;
  const estimado = listaMontos
    ? sumarEstimados(grupo.completo.envios, listaEstimados, listaMontos)
    : null;
  const hayEstimado = !!estimado && estimado.cantidad > 0;
  const totalSoloEstimado = !!total && total.facturas === 0 && hayEstimado;
  const fichas: { etiqueta: string; valor: string; dinero?: boolean; detalle?: string }[] = [
    { etiqueta: "Clientes", valor: fmtNumero(grupo.clientes.length) },
    { etiqueta: "Cajas", valor: fmtNumero(grupo.cajas ?? 0) },
    { etiqueta: "Cajas recibidas", valor: textoRecibidas(grupo.recibidas) },
    { etiqueta: "CBM total", valor: `${formatCbm(grupo.totalCbm)} m³` },
    {
      etiqueta: "Peso total",
      valor:
        grupo.completo.enviosSinPeso === grupo.completo.envios.length
          ? "Sin peso"
          : textoPeso(grupo.completo.pesoKg),
    },
  ];
  if (montos) {
    const nd = "No disponible";
    fichas.push(
      {
        etiqueta: "Total del embarque",
        valor: total ? textoMonto(total, "total", estimado) : nd,
        dinero: true,
        // «Sin facturar» = las pre-órdenes, como desglose del total. Si no hay
        // facturas y el total es estimado, se dice que no es un monto facturado.
        detalle:
          total && total.borradores > 0
            ? `Sin facturar ${fmtUsd(total.sinFacturarUsd)}`
            : total && total.facturas > 0 && estimado && estimado.cantidad > 0
              ? `Estimado ${fmtUsd(estimado.montoUsd)}`
              : totalSoloEstimado
                ? "Precio estimado, no facturado"
                : undefined,
      },
      { etiqueta: "Pagado", valor: total ? textoMonto(total, "pagado", estimado) : nd, dinero: true },
      { etiqueta: "Saldo", valor: total ? textoMonto(total, "saldo", estimado) : nd, dinero: true },
    );
  }
  return (
    <div>
      <dl
        aria-label={`Totales de ${grupo.nombre}`}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "var(--s-2)",
          margin: 0,
        }}
      >
        {fichas.map((f) => (
          <div
            key={f.etiqueta}
            style={{
              background: f.dinero ? "var(--warning-bg)" : "var(--bg-elevated)",
              borderRadius: "var(--r-md)",
              padding: "var(--s-3)",
              minWidth: 0,
            }}
          >
            <dt style={{ font: "600 12px/1.2 var(--f-sans)", color: "var(--ink-soft)" }}>
              {f.etiqueta}
            </dt>
            <dd
              style={{
                margin: "var(--s-1) 0 0",
                font: "800 18px/1.2 var(--f-sans)",
                color: "var(--ink)",
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
              }}
            >
              {f.valor}
            </dd>
            {f.detalle && (
              <dd
                style={{
                  margin: "var(--s-1) 0 0",
                  font: "600 12px/1.2 var(--f-mono)",
                  color: "var(--ink-soft)",
                  whiteSpace: "nowrap",
                }}
              >
                {f.detalle}
              </dd>
            )}
          </div>
        ))}
      </dl>
      {grupo.completo.enviosSinPeso > 0 &&
        grupo.completo.enviosSinPeso < grupo.completo.envios.length && (
        <p
          style={{
            margin: "var(--s-2) 0 0",
            font: "500 12px/1.3 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          {grupo.completo.enviosSinPeso} {grupo.completo.enviosSinPeso === 1 ? "envío" : "envíos"} sin
          peso cargado: el peso total no los incluye.
        </p>
      )}
      {total && total.otraMoneda > 0 && (
        <p
          style={{
            margin: "var(--s-2) 0 0",
            font: "500 12px/1.3 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          {total.otraMoneda} {total.otraMoneda === 1 ? "factura está" : "facturas están"} en otra
          moneda y no se suman.
        </p>
      )}
    </div>
  );
}

const TH_DETALLE = {
  font: "700 11px/1 var(--f-sans)",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
  color: "var(--ink-soft)",
  textAlign: "right" as const,
  padding: "var(--s-2)",
  whiteSpace: "nowrap" as const,
};

const TD_DETALLE = {
  font: "500 13px/1.3 var(--f-mono)",
  color: "var(--ink)",
  textAlign: "right" as const,
  padding: "var(--s-2)",
  borderTop: "1px solid var(--border)",
  whiteSpace: "nowrap" as const,
};

const PIE_DETALLE = { ...TD_DETALLE, fontWeight: 700, borderTop: "2px solid var(--ink-soft)" };

/** SDD-0661: el detalle por cliente como en el Excel, con la fila de total. */
function DetallePorCliente({
  grupo,
  montos,
  estimados,
  onAbrirCliente,
}: {
  grupo: GrupoContenedor;
  montos?: MontosDeContenedores;
  estimados?: EstimadosDeContenedores;
  onAbrirCliente: (c: ClienteDeContenedor) => void;
}) {
  const lista = montos?.estado === "lista" ? montos.porEmbarque : null;
  const listaEstimados = estimados?.estado === "lista" ? estimados.porEmbarque : undefined;
  const celdaDinero = (filas: readonly ShipmentListRow[], campo: CampoDinero) => {
    if (!lista) return "—";
    const m = sumarMontos(filas, lista);
    const est = sumarEstimados(filas, listaEstimados, lista);
    return campo === "total" ? (
      <MontoConEnlace m={m} estimado={est} />
    ) : (
      textoMonto(m, campo, est)
    );
  };
  // SDD-0690: la fila «Total del contenedor» suma el contenedor entero en peso y dinero.
  const todas = grupo.completo.envios;
  return (
    <div
      className="emb-detalle-scroll"
      role="region"
      aria-label="Detalle por cliente"
      tabIndex={0}
      style={{ overflowX: "auto", overscrollBehaviorX: "contain" }}
    >
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontVariantNumeric: "tabular-nums",
          minWidth: montos ? 820 : 520,
        }}
      >
        <caption
          style={{
            textAlign: "left",
            font: "700 12px/1.2 var(--f-sans)",
            color: "var(--ink-soft)",
            padding: "0 var(--s-2) var(--s-1)",
          }}
        >
          Detalle por cliente
        </caption>
        <thead>
          <tr>
            <th scope="col" style={{ ...TH_DETALLE, textAlign: "left" }}>
              Cliente
            </th>
            <th scope="col" style={TH_DETALLE}>
              Envíos
            </th>
            <th scope="col" style={TH_DETALLE}>
              Cajas
            </th>
            <th scope="col" style={TH_DETALLE}>
              Recibidas
            </th>
            <th scope="col" style={TH_DETALLE}>
              m³
            </th>
            <th scope="col" style={TH_DETALLE}>
              kg
            </th>
            {montos && (
              <>
                <th scope="col" style={TH_DETALLE}>
                  Total
                </th>
                <th scope="col" style={TH_DETALLE}>
                  Pagado
                </th>
                <th scope="col" style={TH_DETALLE}>
                  Saldo
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {grupo.clientes.map((c) => (
            <tr key={c.groupKey}>
              <th
                scope="row"
                style={{
                  ...TD_DETALLE,
                  font: "600 13px/1.3 var(--f-sans)",
                  textAlign: "left",
                  whiteSpace: "normal",
                }}
              >
                <span className="emb-cliente-celda">
                  <button
                    type="button"
                    className="emb-cliente-link"
                    onClick={() => onAbrirCliente(c)}
                    title={c.shipments.length === 1 ? "Abrir la ficha del embarque" : "Ver sus embarques"}
                  >
                    {c.clientName}
                  </button>
                  {c.clientMarkbox && (
                    <Link href={`/studio/embarques/ficha-cliente/${encodeURIComponent(c.clientMarkbox)}`}
                      scroll={false}
                      onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
                      className="emb-ficha-link"
                      title="Ver ficha del cliente"
                      aria-label={`Ver ficha de ${c.clientName} · ${c.clientMarkbox}`}>
                      {c.clientMarkbox}
                      <span aria-hidden="true">{Icon.chevR(11)}</span>
                    </Link>
                  )}
                </span>
              </th>
              <td style={TD_DETALLE}>{fmtNumero(c.stats.count)}</td>
              <td style={TD_DETALLE}>{fmtNumero(c.cajas ?? 0)}</td>
              <td style={TD_DETALLE}>{textoRecibidas(c.recibidas)}</td>
              <td style={TD_DETALLE}>{formatCbm(c.stats.totalCbm)}</td>
              <td style={TD_DETALLE}>{textoPesoCliente(c)}</td>
              {montos && (
                <>
                  <td style={TD_DETALLE}>{celdaDinero(c.shipments, "total")}</td>
                  <td style={TD_DETALLE}>{celdaDinero(c.shipments, "pagado")}</td>
                  <td style={TD_DETALLE}>{celdaDinero(c.shipments, "saldo")}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th
              scope="row"
              style={{ ...PIE_DETALLE, font: "700 13px/1.3 var(--f-sans)", textAlign: "left" }}
            >
              Total del contenedor
            </th>
            <td style={PIE_DETALLE}>{fmtNumero(grupo.embarques)}</td>
            <td style={PIE_DETALLE}>{fmtNumero(grupo.cajas ?? 0)}</td>
            <td style={PIE_DETALLE}>{textoRecibidas(grupo.recibidas)}</td>
            <td style={PIE_DETALLE}>{formatCbm(grupo.totalCbm)}</td>
            <td style={PIE_DETALLE}>
              {grupo.completo.enviosSinPeso === grupo.completo.envios.length
                ? "Sin peso"
                : textoPeso(grupo.completo.pesoKg)}
            </td>
            {montos && (
              <>
                <td style={PIE_DETALLE}>{celdaDinero(todas, "total")}</td>
                <td style={PIE_DETALLE}>{celdaDinero(todas, "pagado")}</td>
                <td style={PIE_DETALLE}>{celdaDinero(todas, "saldo")}</td>
              </>
            )}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function GroupedTable({
  groups,
  expanded,
  toggleGroup,
  onRowClick,
  onAsignarCliente,
  adjuntos,
  seleccionable,
}: {
  /** SDD-0661: dentro de un contenedor, cada cliente trae sus cajas. */
  groups: (ReturnType<typeof groupShipmentsByClient>[number] & Partial<Pick<ClienteDeContenedor, "cajas">>)[];
  expanded: Set<string>;
  toggleGroup: (key: string) => void;
  onRowClick: (shipmentId: string) => void;
  /** Asignación rápida: abre la ventana flotante. Sin ella, la fila enlaza al panel. */
  onAsignarCliente?: (shipmentId: string) => void;
  adjuntos: ConteosPorId<ConteoEmbarque>;
  /** SDD-0522: `null` = sin casillas (quien mira no puede eliminar). */
  seleccionable: Seleccionable | null;
}) {
  const groupPrefix = useId();
  const anchoMinimo = adjuntos === null ? 1098 : 1206;
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        overflow: "hidden",
        minWidth: 0,
      }}
    >
      {groups.map((group, gi) => {
        const isOpen = expanded.has(group.groupKey);
        const tableId = `${groupPrefix}-${encodeURIComponent(group.groupKey)}`;
        return (
          <div
            key={group.groupKey}
            id={idDeCliente(group.groupKey)}
            style={{
              borderTop: gi > 0 ? "1px solid var(--border)" : 0,
              scrollMarginTop: "var(--s-5)",
            }}
          >
            {/* Group header (clickeable como toggle).
                Desktop: grid horizontal 4 cols (chev / nombre / badges / m³).
                Mobile (<640px): areas en 2 filas — nombre arriba, badges+m³
                en la segunda. Nombre nunca colapsa a 0px gracias a min 0
                + reflujo del nombre y las insignias. */}
            <div className="emb-group-fila" data-abierto={isOpen}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={isOpen ? tableId : undefined}
              onClick={() => toggleGroup(group.groupKey)}
              className="emb-group-header"
              style={{
                flex: "1 1 0",
                minWidth: 0,
                display: "grid",
                gridTemplateColumns: "24px minmax(0, 1fr) auto auto",
                gap: "var(--s-3)",
                padding: "14px 20px",
                background: "transparent",
                border: 0,
                textAlign: "left",
                cursor: "pointer",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  color: "var(--ink-soft)",
                  transform: isOpen ? "rotate(90deg)" : "none",
                  transition: "transform var(--dur-fast) var(--ease)",
                }}
              >
                {Icon.chevR(14)}
              </span>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 10,
                  minWidth: 0,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    font: "700 14px/1.2 var(--f-sans)",
                    color: "var(--ink)",
                    overflowWrap: "anywhere",

                    whiteSpace: "normal",
                    minWidth: 0,
                  }}
                >
                  {group.clientName}
                </span>
              </div>
              <div
                style={{
                  display: "inline-flex",
                  flexWrap: "wrap",
                  gap: "var(--s-2)",
                  alignItems: "center",
                }}
              >
                {group.stats.alertCount > 0 && (
                  <Badge tone="danger" size="sm">
                    {group.stats.alertCount} alerta
                    {group.stats.alertCount === 1 ? "" : "s"}
                  </Badge>
                )}
                <Badge tone="neutral" size="sm">
                  {group.stats.count}{" "}
                  {group.stats.count === 1 ? "envío" : "envíos"}
                </Badge>
                {group.cajas != null && (
                  <Badge tone="neutral" size="sm">
                    {textoCajas(group.cajas)}
                  </Badge>
                )}
              </div>
              <span
                style={{
                  font: "600 11.5px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                  textAlign: "right",
                  minWidth: 90,
                }}
              >
                {formatCbm(group.stats.totalCbm)} m³
              </span>
            </button>

            {group.clientMarkbox && (
              <Link href={`/studio/embarques/ficha-cliente/${encodeURIComponent(group.clientMarkbox)}`}
                scroll={false}
                onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
                className="emb-ficha-link"
                title="Ver ficha del cliente"
                aria-label={`Ver ficha de ${group.clientName} · ${group.clientMarkbox}`}>
                {group.clientMarkbox}
                <span aria-hidden="true">{Icon.chevR(11)}</span>
              </Link>
            )}
            </div>

            {/* Children rows (cuando isOpen) */}
            {/* Tabla de lectura por cliente; el marco contiene el scroll y el
                texto auxiliar absoluto. Los controles siguen siendo independientes. */}
            {isOpen && (
              <TableFrame id={tableId} data-embarques-group-frame role="region"
                aria-label={`Embarques de ${group.clientName}`} tabIndex={0}
                style={{ minWidth: 0, boxSizing: "border-box", position: "relative" }}>
                <table className="studio-embarques-grupo-tabla" aria-label={`Embarques de ${group.clientName}`}
                  style={{ minWidth: anchoMinimo }}>
                  <colgroup>
                    <col style={{ width: 48 }} /><col style={{ width: 180 }} /><col style={{ width: 200 }} />
                    <col data-columna="servicio" style={{ width: 140 }} /><col data-columna="estado" style={{ width: 140 }} /><col style={{ width: 190 }} />
                    <col style={{ width: 90 }} />{adjuntos !== null && <col style={{ width: 108 }} />}
                    <col style={{ width: 110 }} />
                  </colgroup>
                <thead><tr>
                  <th scope="col">
                    <span className="studio-sr-only">Selección</span>
                    {seleccionable && (
                      <CasillaDeGrupo
                        clientName={group.clientName}
                        ids={group.shipments
                          .filter((s) => seleccionable.motivo(s.id) === null)
                          .map((s) => s.id)}
                        seleccionable={seleccionable}
                      />
                    )}
                  </th>
                  <th scope="col">Código</th>
                  <th scope="col">Ruta</th>
                  <th scope="col">Servicio</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Progreso</th>
                  <th scope="col" style={{ textAlign: "right" }}>CBM</th>
                  {adjuntos !== null && <th scope="col">Adjuntos</th>}
                  <th scope="col">Creado</th>
                </tr></thead>
                <tbody>
                {group.shipments.map((s) => {
                  const pct = computeProgress(s.status);
                  const svc = SERVICE_LABELS[s.shipment_service];
                  const motivo = seleccionable ? seleccionable.motivo(s.id) : null;
                  const elegido = seleccionable?.seleccion.has(s.id) === true;
                  const fondo = elegido ? "color-mix(in srgb, var(--ink) 8%, transparent)" : "transparent";
                  const motivoId = `emb-motivo-${s.id}`;
                  return (
                    <tr
                      key={s.id}
                      data-row-id={s.code}
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest("[data-fila-datos]")) onRowClick(s.id);
                      }}
                      style={{
                        background: fondo,
                        borderTop: "1px solid var(--border)",
                        alignItems: "center",
                        transition: "background var(--dur-fast) var(--ease)",
                      }}
                      onMouseEnter={(e) => {
                        if (!elegido) e.currentTarget.style.background = "var(--bg-elevated)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = fondo;
                      }}
                    >
                      <td>
                        {seleccionable && (
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar ${s.code}`}
                            checked={elegido}
                            aria-describedby={motivo !== null ? motivoId : undefined}
                            onChange={() => seleccionable.onToggle(s.id)}
                            style={{
                              accentColor: "var(--accion)",
                              cursor: "pointer",
                              width: 16,
                              height: 16,
                              margin: 0,
                            }}
                          />
                        )}
                      </td>
                      {/* SDD-0710: la fila entera sigue abriendo con el ratón, pero
                          el control de teclado y de lector es el código, que es
                          un botón con aspecto de enlace. La fila no es parada de
                          Tab ni lleva rol: no anida controles dentro de otro. */}
                      <td data-fila-datos>
                        <button
                          type="button"
                          className="studio-emb-codigo"
                          aria-label={`Abrir embarque ${s.code}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRowClick(s.id);
                          }}
                        >
                          {s.code}
                        </button>
                        {s.id && esSinCliente(s.client_markbox) && onAsignarCliente && (
                          <button type="button" className="studio-emb-rastrear"
                            style={{ minHeight: 44, background: "transparent", cursor: "pointer" }}
                            aria-label={`Asignar cliente del embarque ${s.code}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onAsignarCliente(s.id);
                            }}>
                            Asignar cliente
                          </button>
                        )}
                        {s.id && esSinCliente(s.client_markbox) && !onAsignarCliente && (
                          <Link href={s.client_markbox?.trim()
                            ? `/studio/embarques/ficha-cliente/${encodeURIComponent(s.client_markbox.trim())}?embarque=${encodeURIComponent(s.id)}`
                            : `/studio/tracking/${encodeURIComponent(s.id)}`}
                            target={s.client_markbox?.trim() ? undefined : "_blank"}
                            rel={s.client_markbox?.trim() ? undefined : "noopener"}
                            scroll={false} className="studio-emb-rastrear"
                            style={{ minHeight: 44 }}
                            aria-label={`Asignar cliente del embarque ${s.code}${s.client_markbox?.trim() ? "" : " en Tracking (otra pestaña)"}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              event.currentTarget.focus({ preventScroll: true });
                            }}>
                            Asignar cliente
                          </Link>
                        )}
                        {!s.client_markbox?.trim() && !onAsignarCliente && <span>Sin ficha vinculada. Tracking abre en otra pestaña.</span>}
                      </td>
                      <td data-fila-datos
                        style={{
                          font: "500 12px/1.3 var(--f-sans)",
                          color: "var(--ink-soft)",
                          overflowWrap: "anywhere",

                          whiteSpace: "normal",
                        }}
                      >
                        {s.origin ?? "?"} → {s.destination ?? "?"}
                      </td>
                      <td data-fila-datos style={{ minWidth: 0 }}>
                        <div
                          style={{
                            font: "600 11.5px/1.1 var(--f-sans)",
                            color: "var(--ink)",
                            overflowWrap: "anywhere",

                            whiteSpace: "normal",
                          }}
                        >
                          {svc.primary}
                        </div>
                        {svc.sub && (
                          <div
                            style={{
                              font: "500 10px/1.1 var(--f-sans)",
                              color: "var(--ink-soft)",
                              marginTop: 2,
                              overflowWrap: "anywhere",

                              whiteSpace: "normal",
                            }}
                          >
                            {svc.sub}
                          </div>
                        )}
                      </td>
                      <td data-fila-datos>
                        <Badge tone={statusBadgeTone(s.status)} size="sm">
                          {STATUS_LABELS[s.status]}
                        </Badge>
                      </td>
                      <td data-fila-datos><div className="studio-emb-progreso">
                        <ProgressBar pct={pct} status={s.status} />
                        <Link
                          href={`/studio/tracking/${s.id}`}
                          className="studio-emb-rastrear"
                          aria-label={`Rastrear embarque ${s.code}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {Icon.pin(12)}
                          Rastrear
                        </Link>
                        {motivo !== null && <span role="img" aria-label="No se puede eliminar"
                          aria-describedby={motivoId} title={motivo}
                          style={{ display: "inline-flex", color: "var(--ink-soft)" }}>{Icon.lock(12)}</span>}
                        {motivo !== null && <span id={motivoId} className="studio-sr-only">{motivo}</span>}
                      </div></td>
                      <td data-fila-datos
                        style={{
                          font: "600 12px/1 var(--f-mono)",
                          color: "var(--ink)",
                          textAlign: "right",
                        }}
                      >
                        {formatCbm(s.volume_m3)}
                      </td>
                      {adjuntos !== null && (
                        <td data-fila-datos>
                          <AdjuntosDeEmbarque conteo={adjuntos[s.id]} />
                        </td>
                      )}
                      <td data-fila-datos
                        style={{
                          font: "500 11px/1 var(--f-sans)",
                          color: "var(--ink-soft)",
                        }}
                      >
                        {formatDate(s.created_at)}
                      </td>

                    </tr>
                  );
                })}
                </tbody></table>
              </TableFrame>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * SDD-0522 · Elige o suelta, de una vez, los embarques del cliente que se
 * pueden eliminar. Los bloqueados no entran nunca.
 */
function CasillaDeGrupo({
  clientName,
  ids,
  seleccionable,
}: {
  clientName: string;
  ids: string[];
  seleccionable: Seleccionable;
}) {
  const todos = ids.length > 0 && ids.every((id) => seleccionable.seleccion.has(id));
  const alguno = ids.some((id) => seleccionable.seleccion.has(id));
  return (
    <input
      type="checkbox"
      aria-label={`Seleccionar los embarques de ${clientName} que se pueden eliminar`}
      checked={todos}
      disabled={ids.length === 0}
      ref={(el) => {
        if (el) el.indeterminate = alguno && !todos;
      }}
      onChange={() => seleccionable.onToggleGrupo(ids)}
      style={{
        accentColor: "var(--accion)",
        cursor: ids.length === 0 ? "not-allowed" : "pointer",
        width: 16,
        height: 16,
        margin: 0,
      }}
    />
  );
}

// ── ProgressBar ────────────────────────────────────────────────
// Mini barra horizontal con % numérico debajo. Color del fill por status,
// pero usando TOKENS CSS (no hex literal) para que respete dark mode.
// El mapa STATUS_COLORS del shipment-types.ts no se puede usar acá porque
// consumers como StatusBadge concatenan alpha (`${color}1F`) que requiere
// hex literal. Acá hacemos un mapa local equivalente con `var(--*)`.

const PROGRESS_FILL_TOKEN: Record<ShipmentStatus, string> = {
  draft: "var(--neutral)",
  in_warehouse: "var(--ink)",
  consolidating: "var(--ink)",
  shipped: "var(--ink)",
  in_transit: "var(--ink)",
  in_customs: "var(--warning)",
  arrived_destination: "var(--ink)",
  delayed_warehouse: "var(--warning)",
  out_for_delivery: "var(--ink)",
  last_mile: "var(--ink)",
  delivered: "var(--success)",
  exception: "var(--danger)",
  cancelled: "var(--neutral)",
};

function ProgressBar({
  pct,
  status,
}: {
  pct: number;
  status: ShipmentStatus;
}) {
  const fillColor = PROGRESS_FILL_TOKEN[status];
  const safePct = Math.max(0, Math.min(100, pct));
  return (
    <span style={{ display: "block", minWidth: 0 }}>
      <span
        style={{
          display: "block",
          height: 6,
          background: "var(--bg-elevated)",
          borderRadius: "var(--r-pill)",
          overflow: "hidden",
        }}
      >
        <span
          style={{
            display: "block",
            width: `${safePct}%`,
            height: "100%",
            background: fillColor,
            transition: "width var(--dur) var(--ease)",
          }}
        />
      </span>
      <span
        style={{
          display: "block",
          font: "600 10.5px/1 var(--f-mono)",
          color: "var(--ink-soft)",
          marginTop: "var(--s-1)",
        }}
      >
        {safePct}%
      </span>
    </span>
  );
}

/** Celda «Adjuntos» de un embarque. Sin entrada cuenta como cero (ver `pasaFiltroAdjuntos`). */
function AdjuntosDeEmbarque({ conteo }: { conteo: ConteoEmbarque | undefined }) {
  const c = conteo ?? { internos: 0, portal: 0, total: 0 };
  return <AdjuntosConteo total={c.total} desglose={desgloseEmbarque(c)} />;
}
