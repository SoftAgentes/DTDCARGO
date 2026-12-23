"use client";

/**
 * AlmacenCnClient — orquestador client del módulo Almacén CN (SDD-0016).
 *
 * - Toolbar con filtros (search debounced + hub + status) sincronizada con URL
 * - Tabla de recepciones con LangToggle aplicado al render
 * - Drawer "Nueva recepción" abierto vía estado local + ?view=create
 * - Empty state cuando no hay rows
 */

import { formatCbm } from "@/lib/shared/cbm";
import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import "./cn-paneles.css";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { hrefDeVista, statusDelSelector } from "@/lib/studio/almacen-cn-vistas";
import { nombreParaEtiqueta } from "@/lib/studio/almacen-cn-contenedores";
import { Icon } from "@/app/studio/_components/icons";
import {
  HUB_GROUPS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
  RECEIPT_STATUS_OPTIONS,
  RECEIPT_STATUS_LABEL_KEYS,
  isChinese,
  parseLangFromParam,
  pickBilingual,
  type LangDisplay,
  type WarehouseCN,
  type WarehouseReceiptItemSummary,
  type WarehouseReceiptRow,
  type WarehouseReceiptStatus,
} from "@/lib/studio/warehouse-cn-types";
import {
  useT,
  resolveErrorMessage,
  type I18nKey,
} from "@/lib/i18n";
import type { Client } from "@/lib/studio/client-types";
import type { DispatchCity } from "@/lib/studio/dispatch-routes-types";
import type { ReceiptFilters } from "@/lib/studio/warehouse-cn-queries";
import { ReceiptStatusBadge } from "./ReceiptStatusBadge";
import { ReceiptRowActions } from "./ReceiptRowActions";
import { NewReceiptDrawer } from "./NewReceiptDrawer";
import { ReceiptRateCell } from "./ReceiptRateCell";
import { RateSnapshotDrawer } from "./RateSnapshotDrawer";
import { freezePendingRatesAction } from "../rate-snapshot-actions";
import type { RateSnapshot } from "@/lib/studio/rate-snapshots/types";
import {
  bulkChangeReceiptPaymentStatusAction,
  bulkChangeReceiptStatusAction,
  deleteReceiptsAction,
} from "../actions";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import {
  CLAVE_BLOQUEO_RECEPCION,
  MAX_LOTE_BORRADO,
  receiptBoxesToRetire,
  receiptDeleteBlockers,
  type BloqueoContado,
  type BloqueoRecepcionVisible,
  type InfoBorradoRecepcion,
} from "@/lib/studio/borrado/reglas";

/**
 * SDD-0522 · Qué sabe la pantalla para ofrecer el borrado. `undefined` = quien
 * mira no puede eliminar: «Eliminar…» no aparece. `no_disponible` = no se pudo
 * leer qué bloquea cada recepción: se dice y no se ofrece borrar.
 */
export type EliminacionRecepciones =
  | { estado: "lista"; info: Record<string, InfoBorradoRecepcion> }
  | { estado: "no_disponible" };

interface Props {
  receipts: WarehouseReceiptRow[];
  warehouses: WarehouseCN[];
  clients: Client[];
  cities: DispatchCity[];
  filters: ReceiptFilters;
  /** shipment_ids con alerta de gastos activa → chip en la row consolidada. */
  alertShipmentIds?: string[];
  /** Si false (user region=cn no-admin), se oculta el toggle "Mostrar nombres"
   *  y el server ya redactó client_name. Default true (compat). */
  canSeeClientNames?: boolean;
  /** SDD-0522: ver `EliminacionRecepciones`. */
  eliminacion?: EliminacionRecepciones;
  /**
   * SDD-0571: la tarifa viva de cada recepción. `disponible: false` = la 0496
   * no está aplicada (la columna dice «No disponible»). Ausente = no se muestra.
   */
  tarifas?: TarifasCn;
  /** SDD-0571: puede congelar en lote (admin, operations, warehouse, accounting). */
  puedeCongelarTarifas?: boolean;
  /**
   * SDD-0682: recepciones consolidadas que la vista «En almacén» deja fuera.
   * `null`/ausente = no se contó (otra vista, o la cuenta falló): sin aviso.
   */
  consolidadasOcultas?: number | null;
}

/** SDD-0571 · Lo que la tabla sabe de las tarifas congeladas. */
export type TarifasCn = { disponible: boolean; porRecepcion: Record<string, RateSnapshot> };

type FilterValues = {
  q?: string;
  hub?: string;
  status?: string;
};

export function buildReceiptFiltersUrl(
  pathname: string,
  params: URLSearchParams,
  next: FilterValues,
): string {
  const sp = new URLSearchParams(params.toString());
  sp.delete("q");
  sp.delete("hub");
  sp.delete("status");
  if (next.q?.trim()) sp.set("q", next.q.trim());
  if (next.hub) sp.set("hub", next.hub);
  if (next.status) sp.set("status", next.status);
  const qs = sp.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export function AlmacenCnClient(props: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const scope = params.toString();
  const [selection, setSelection] = useState({ scope, ids: new Set<string>() });
  const selected = new Set(props.receipts.filter((r) => selection.scope === scope && selection.ids.has(r.id)).map((r) => r.id));
  if (selection.scope !== scope || selected.size !== selection.ids.size) setSelection({ scope, ids: selected });
  // Cuenta las veces que el usuario empieza una selección desde cero. La barra
  // borra el aviso del lote anterior cuando cambia; los recortes del servidor no cuentan.
  const [nuevaSeleccion, setNuevaSeleccion] = useState(0);
  const marcarInicio = () => { if (selected.size === 0) setNuevaSeleccion((n) => n + 1); };
  const clearSelection = () => setSelection({ scope, ids: new Set() });
  const toggleOne = (id: string) => {
    if (!props.receipts.some((r) => r.id === id)) return;
    marcarInicio();
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelection({ scope, ids: next });
  };
  const toggleAll = () => {
    const ids = props.receipts.map((r) => r.id);
    marcarInicio();
    setSelection({ scope, ids: ids.every((id) => selected.has(id)) ? new Set() : new Set(ids) });
  };
  return <>
    <AlmacenCnView key={scope} {...props} selected={selected} toggleOne={toggleOne} toggleAll={toggleAll} />
    {/* Fuera de la vista con key: el resultado de un envío vive aunque cambie el filtro. */}
    <BulkBar count={selected.size} ids={Array.from(selected)} onClear={clearSelection}
      nuevaSeleccion={nuevaSeleccion}
      onAfter={() => {
        // La promesa captura esta selección, no la que exista al responder.
        setSelection((current) => current === selection ? { scope, ids: new Set() } : current);
        router.refresh();
      }}
      eliminacion={props.eliminacion}
      codigos={Object.fromEntries(props.receipts.map((r) => [r.id, r.receipt_code]))}
      congelarTarifas={Boolean(props.puedeCongelarTarifas && props.tarifas?.disponible)} />
  </>;
}

function AlmacenCnView({
  receipts,
  warehouses,
  clients,
  cities,
  alertShipmentIds = [],
  canSeeClientNames = true,
  eliminacion,
  tarifas,
  consolidadasOcultas = null,
  selected,
  toggleOne,
  toggleAll,
}: Props & { selected: Set<string>; toggleOne: (id: string) => void; toggleAll: () => void }) {
  const alertSet = new Set(alertShipmentIds);
  // SDD-0571: el cajón de la tarifa de una recepción.
  const [tarifaDe, setTarifaDe] = useState<{ id: string; code: string } | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const t = useT();

  const lang: LangDisplay = parseLangFromParam(params.get("lang"));
  const [drawerOpen, setDrawerOpen] = useState(params.get("view") === "create");

  // Privacidad: nombre del cliente oculto por defecto (operadores CN no deberían
  // ver el nombre real del importador VE — sólo el MARKBOX).
  // TODO: cuando user_tenants tenga `region`, gatear este toggle para que sólo
  // VE pueda activarlo y el server redacte client_name para region='cn'.
  const [showClientNames, setShowClientNames] = useState(false);

  // Filtros locales sincronizados con URL
  const [q, setQ] = useState(params.get("q") ?? "");
  const [hub, setHub] = useState(params.get("hub") ?? "");
  // SDD-0682: un `?status=` que no existe se lee como «En almacén», igual que el servidor.
  const [status, setStatus] = useState(statusDelSelector(params.get("status")));

  const pushFilters = useCallback(
    (next: FilterValues) => {
      const url = buildReceiptFiltersUrl(pathname, params, next);
      startTransition(() => {
        router.replace(url, { scroll: false });
      });
    },
    [params, pathname, router],
  );

  // Debounce search → URL
  useEffect(() => {
    const currentQ = params.get("q") ?? "";
    if (q === currentQ) return;
    const t = setTimeout(() => pushFilters({ q, hub, status }), 300);
    return () => clearTimeout(t);
  }, [hub, params, pushFilters, q, status]);

  const openDrawer = () => {
    setDrawerOpen(true);
    const sp = new URLSearchParams(params.toString());
    sp.set("view", "create");
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    const sp = new URLSearchParams(params.toString());
    sp.delete("view");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    router.refresh();
  };

  const hasActiveFilters = Boolean(q || hub || status);

  return (
    <>
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "flex-end",
          marginBottom: "var(--s-4)",
          flexWrap: "wrap",
          opacity: isPending ? 0.6 : 1,
          transition: "opacity var(--dur-fast) var(--ease)",
        }}
      >
        <div style={{ flex: "1 1 280px", minWidth: 0, maxWidth: "100%" }}>
          <label className="studio-label" htmlFor="cn-q">
            {t("warehouse_cn.filter.search_label")}
          </label>
          <input
            id="cn-q"
            type="search"
            className="studio-input"
            placeholder={t("warehouse_cn.filter.search_placeholder")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div style={{ flex: "0 1 180px", minWidth: 0, maxWidth: "100%" }}>
          <label className="studio-label" htmlFor="cn-hub">
            {t("warehouse_cn.filter.hub_label")}
          </label>
          <select
            id="cn-hub"
            className="studio-input"
            value={hub}
            onChange={(e) => {
              setHub(e.target.value);
              pushFilters({ q, hub: e.target.value, status });
            }}
          >
            <option value="">{t("warehouse_cn.filter.hub_all")}</option>
            {HUB_GROUPS.map((g) => (
              <option key={g.code} value={g.code}>
                {g.nameEs} · {g.nameCn}
              </option>
            ))}
          </select>
        </div>
        <div style={{ flex: "0 1 220px", minWidth: 0, maxWidth: "100%" }}>
          <label className="studio-label" htmlFor="cn-status">
            {t("warehouse_cn.filter.status_label")}
          </label>
          <select
            id="cn-status"
            className="studio-input"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              pushFilters({ q, hub, status: e.target.value });
            }}
          >
            {/* SDD-0682: sin estado en la URL = «En almacén» (pendiente + incidencia). */}
            <option value="">{t("warehouse_cn.filter.status_en_almacen")}</option>
            <option value="all">{t("warehouse_cn.filter.status_all")}</option>
            {RECEIPT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(RECEIPT_STATUS_LABEL_KEYS[opt.value])}
              </option>
            ))}
          </select>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-sm"
            style={{ height: 38 }}
            onClick={() => {
              setQ("");
              setHub("");
              setStatus("");
              pushFilters({});
            }}
          >
            {t("warehouse_cn.filter.clear")}
          </button>
        )}
        {/* Toggle "Mostrar nombres" · oculto para region=cn no-admin
            (el server ya redactó client_name — privacidad SDD-0039 B.9). */}
        {canSeeClientNames && (
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-sm"
            style={{
              height: 38,
              marginLeft: "auto",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              ...(showClientNames && {
                background: "color-mix(in srgb, var(--ink) 8%, transparent)",
                color: "var(--ink)",
                borderColor: "var(--ink)",
              }),
            }}
            onClick={() => setShowClientNames((v) => !v)}
            aria-pressed={showClientNames}
            title={
              showClientNames
                ? t("warehouse_cn.filter.hide_names")
                : t("warehouse_cn.filter.show_names")
            }
          >
            {showClientNames ? Icon.eyeOff(13) : Icon.eye(13)}
            <span>
              {showClientNames
                ? t("warehouse_cn.filter.hide_names")
                : t("warehouse_cn.filter.show_names")}
            </span>
          </button>
        )}
      </div>

      {/* SDD-0682: lo consolidado ya salió de la bodega; se dice y se ofrece dónde verlo. */}
      {!status && consolidadasOcultas !== null && consolidadasOcultas > 0 && (
        <div style={{ marginBottom: "var(--s-4)" }}>
          <Aviso
            tono="info"
            compacto
            accion={{
              etiqueta: t("warehouse_cn.view.hidden_link"),
              onClick: () =>
                router.push(
                  hrefDeVista(pathname, Object.fromEntries(params.entries()), "camino"),
                ),
            }}
          >
            {consolidadasOcultas === 1
              ? t("warehouse_cn.view.hidden_notice_one")
              : t("warehouse_cn.view.hidden_notice", { count: consolidadasOcultas })}
          </Aviso>
        </div>
      )}

      {/* Tabla o empty */}
      {receipts.length === 0 ? (
        <EmptyState
          eyebrow={
            hasActiveFilters
              ? t("chrome.empty.no_results")
              : t("warehouse_cn.view.en_almacen")
          }
          title={
            hasActiveFilters
              ? t("warehouse_cn.empty.filtered_title")
              : t("warehouse_cn.empty.en_almacen_title")
          }
          description={
            hasActiveFilters
              ? t("warehouse_cn.empty.filtered_description")
              : t("warehouse_cn.empty.en_almacen_description")
          }
          action={
            !hasActiveFilters ? (
              <button
                type="button"
                className="studio-btn studio-btn-primary"
                onClick={openDrawer}
              >
                {t("warehouse_cn.header.new_receipt")}
              </button>
            ) : null
          }
        />
      ) : (
        <ReceiptsTable
          rows={receipts}
          lang={lang}
          cities={cities}
          selected={selected}
          onToggleOne={toggleOne}
          onToggleAll={toggleAll}
          showClientNames={showClientNames}
          alertSet={alertSet}
          tarifas={tarifas}
          onOpenRate={(id, code) => setTarifaDe({ id, code })}
        />
      )}

      {tarifaDe && (
        <RateSnapshotDrawer
          receiptId={tarifaDe.id}
          receiptCode={tarifaDe.code}
          onClose={(changed) => {
            setTarifaDe(null);
            if (changed) router.refresh();
          }}
        />
      )}

      {drawerOpen && (
        <NewReceiptDrawer
          warehouses={warehouses}
          clients={clients}
          onClose={closeDrawer}
        />
      )}

      {eliminacion?.estado === "no_disponible" && (
        <p
          role="status"
          style={{
            margin: "var(--s-3) 0 0",
            font: "500 12.5px/1.4 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          {t("warehouse_cn.delete.unavailable")}
        </p>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Tabla de recepciones
// ─────────────────────────────────────────────────────────────

// Grid template compartido por header + rows (con checkbox 32px al inicio).
// La columna "Items" se ensancha (min 200px) porque ahora muestra descripciones.
// SDD-0571: «Tarifa» va después del peso (CBM real · tarifa · a facturar).
const RECEIPT_GRID_COLS =
  "32px 118px minmax(130px, 1.2fr) minmax(120px, 1.2fr) 76px 56px 70px 74px 104px minmax(150px, 1.6fr) 138px 44px";

function ReceiptsTable({
  rows,
  lang,
  cities,
  selected,
  onToggleOne,
  onToggleAll,
  showClientNames,
  alertSet,
  tarifas,
  onOpenRate,
}: {
  rows: WarehouseReceiptRow[];
  lang: LangDisplay;
  cities: DispatchCity[];
  selected: Set<string>;
  onToggleOne: (id: string) => void;
  onToggleAll: () => void;
  showClientNames: boolean;
  alertSet: Set<string>;
  tarifas?: TarifasCn;
  onOpenRate: (id: string, code: string) => void;
}) {
  const t = useT();
  const allVisibleSelected =
    rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someVisibleSelected =
    rows.some((r) => selected.has(r.id)) && !allVisibleSelected;

  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        overflow: "hidden",
      }}
    >
      <div
        className="studio-cn-table-scroll"
        role="region"
        aria-label="Recepciones de almacén China"
        tabIndex={0}
      >
      <div style={{ minWidth: 1280 }}>
      {/* Header */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: RECEIPT_GRID_COLS,
          gap: "var(--s-3)",
          padding: "12px 18px",
          background: "var(--bg-elevated)",
          borderBottom: "1px solid var(--border)",
          font: "700 10px/1 var(--f-sans)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--ink-soft)",
          alignItems: "center",
        }}
      >
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 32,
            height: 32,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            aria-label={t("warehouse_cn.bulk.clear_selection")}
            checked={allVisibleSelected}
            ref={(el) => {
              if (el) el.indeterminate = someVisibleSelected;
            }}
            onChange={onToggleAll}
            style={{
              accentColor: "var(--accion)",
              cursor: "pointer",
              width: 16,
              height: 16,
            }}
          />
        </label>
        <span>{t("warehouse_cn.table.col_receipt")}</span>
        <span>{t("warehouse_cn.table.col_client")}</span>
        <span>{t("warehouse_cn.table.col_supplier")}</span>
        <span>{t("warehouse_cn.table.col_hub")}</span>
        <span style={{ textAlign: "right" }}>{t("warehouse_cn.table.col_boxes")}</span>
        <span style={{ textAlign: "right" }}>{t("warehouse_cn.table.col_cbm")}</span>
        <span style={{ textAlign: "right" }}>{t("warehouse_cn.table.col_weight")}</span>
        <span style={{ textAlign: "right" }}>{t("warehouse_cn.table.col_rate")}</span>
        <span>{t("warehouse_cn.table.col_products")}</span>
        <span>{t("warehouse_cn.table.col_status")}</span>
        <span style={{ textAlign: "right" }}>·</span>
      </div>

      {rows.map((r, i) => (
        <ReceiptRow
          key={r.id}
          row={r}
          lang={lang}
          cities={cities}
          hasBorderTop={i > 0}
          selected={selected.has(r.id)}
          onToggle={() => onToggleOne(r.id)}
          showClientNames={showClientNames}
          hasAlert={r.shipment_id ? alertSet.has(r.shipment_id) : false}
          tarifas={tarifas}
          onOpenRate={onOpenRate}
        />
      ))}
      </div>
      </div>
    </div>
  );
}

function ReceiptRow({
  row,
  lang,
  cities,
  hasBorderTop,
  selected,
  onToggle,
  showClientNames,
  hasAlert,
  tarifas,
  onOpenRate,
}: {
  row: WarehouseReceiptRow;
  lang: LangDisplay;
  cities: DispatchCity[];
  hasBorderTop: boolean;
  selected: boolean;
  onToggle: () => void;
  showClientNames: boolean;
  hasAlert: boolean;
  tarifas?: TarifasCn;
  onOpenRate: (id: string, code: string) => void;
}) {
  const tRow = useT();
  // Supplier bilingual display
  const sup = pickBilingual(
    row.supplier_name,
    row.supplier_name_translated,
    lang,
  );

  // Hub label según lang
  const hubLabel =
    lang === "cn"
      ? row.warehouse.hub_name_cn
      : lang === "es"
        ? row.warehouse.hub_name_es
        : row.warehouse.code;

  const hubSub =
    lang === "cn"
      ? row.warehouse.code
      : lang === "es"
        ? row.warehouse.code
        : `${row.warehouse.hub_name_es} · ${row.warehouse.hub_name_cn}`;

  const cbmDisplay =
    formatCbm(row.total_cbm);

  const weightDisplay =
    row.total_weight_kg != null
      ? `${Number(row.total_weight_kg).toLocaleString("es-VE", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })} kg`
      : "—";

  const receivedDisplay = formatReceivedDate(row.received_at);

  return (
    <div
      className="studio-tracking-row"
      style={{
        display: "grid",
        gridTemplateColumns: RECEIPT_GRID_COLS,
        gap: "var(--s-3)",
        padding: "14px 18px",
        borderTop: hasBorderTop ? "1px solid var(--border)" : 0,
        alignItems: "center",
        background: selected ? "color-mix(in srgb, var(--ink) 8%, transparent)" : "transparent",
        transition: "background var(--dur-fast) var(--ease)",
      }}
    >
      <label
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 32,
          height: 32,
          cursor: "pointer",
        }}
      >
        <input
          type="checkbox"
          aria-label={`Seleccionar ${row.receipt_code}`}
          checked={selected}
          onChange={onToggle}
          style={{
            accentColor: "var(--accion)",
            cursor: "pointer",
            width: 16,
            height: 16,
          }}
        />
      </label>
      {/* Recepción code */}
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <code
          style={{
            font: "800 11.5px/1 var(--f-mono)",
            color: row.is_orphan ? "var(--warning)" : "var(--ink)",
            letterSpacing: "0.02em",
          }}
        >
          {row.receipt_code}
        </code>
        <span
          style={{
            font: "500 10.5px/1 var(--f-mono)",
            color: "var(--ink-soft)",
          }}
        >
          {receivedDisplay}
        </span>
      </div>

      {/* Cliente o huérfana */}
      <div style={{ minWidth: 0 }}>
        {row.is_orphan ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              minWidth: 0,
              maxWidth: "100%",
            }}
          >
            <span style={{ flexShrink: 0, display: "inline-flex" }}>
              <Badge tone="warning" size="sm">
                {Icon.box(10)} Huérfana
              </Badge>
            </span>
            {row.orphan_marks && (
              <span
                style={{
                  font: "500 11px/1.2 var(--f-sans)",
                  color: "var(--ink-soft)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  flex: "1 1 auto",
                  minWidth: 0,
                }}
                title={row.orphan_marks}
              >
                {row.orphan_marks}
              </span>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <span
              style={{
                font: "600 12.5px/1.2 var(--f-sans)",
                color: showClientNames ? "var(--ink)" : "var(--ink-soft)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                letterSpacing: showClientNames ? "normal" : "0.18em",
              }}
              title={
                showClientNames
                  ? row.client_name ?? undefined
                  : "Nombre oculto · activa el ojo en la toolbar para verlo"
              }
            >
              {showClientNames ? row.client_name ?? "—" : "••••••"}
            </span>
            {row.client_markbox && (
              <code
                style={{
                  font: "800 11px/1 var(--f-mono)",
                  // El Shipping Mark es un dato: va en tinta, también en la fila
                  // seleccionada (BD-076, regla 6).
                  color: "var(--ink)",
                }}
              >
                {row.client_markbox}
              </code>
            )}
          </div>
        )}
      </div>

      {/* Supplier bilingüe */}
      <div style={{ minWidth: 0 }}>
        {sup.primary ? (
          <>
            <div
              style={{
                font: `500 12.5px/1.3 ${isChinese(sup.primary) ? '"Noto Sans SC", var(--f-sans)' : "var(--f-sans)"}`,
                color: "var(--ink)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={sup.primary}
            >
              {sup.primary}
            </div>
            {sup.secondary && lang !== "original" && (
              <div
                style={{
                  font: `500 10.5px/1.3 ${isChinese(sup.secondary) ? '"Noto Sans SC", var(--f-sans)' : "var(--f-sans)"}`,
                  color: "var(--ink-soft)",
                  marginTop: 2,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={sup.secondary}
              >
                {sup.secondary}
              </div>
            )}
          </>
        ) : (
          <span style={{ color: "var(--ink-soft)" }}>—</span>
        )}
      </div>

      {/* Hub */}
      <div style={{ minWidth: 0 }}>
        <Badge tone="info" size="sm">
          <span
            style={{
              fontFamily:
                lang === "cn"
                  ? '"Noto Sans SC", var(--f-sans)'
                  : "var(--f-sans)",
            }}
          >
            {hubLabel}
          </span>
        </Badge>
        <div
          style={{
            font: `500 9.5px/1.3 ${lang === "original" ? '"Noto Sans SC", var(--f-sans)' : "var(--f-sans)"}`,
            color: "var(--ink-soft)",
            marginTop: 3,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={hubSub}
        >
          {hubSub}
        </div>
      </div>

      {/* Cajas */}
      <span
        className="mono"
        style={{
          font: "700 12.5px/1 var(--f-mono)",
          color: "var(--ink)",
          textAlign: "right",
        }}
      >
        {row.boxes}
      </span>

      {/* CBM */}
      <span
        className="mono"
        style={{
          font: "700 12.5px/1 var(--f-mono)",
          color: row.total_cbm != null ? "var(--ink)" : "var(--ink-soft)",
          textAlign: "right",
        }}
      >
        {cbmDisplay}
      </span>

      {/* Peso */}
      <span
        className="mono"
        style={{
          font: "500 11.5px/1 var(--f-mono)",
          color:
            row.total_weight_kg != null ? "var(--ink-soft)" : "var(--ink-soft)",
          textAlign: "right",
        }}
      >
        {weightDisplay}
      </span>

      {/* Tarifa congelada (SDD-0571) */}
      {tarifas ? (
        <ReceiptRateCell
          snapshot={tarifas.porRecepcion[row.id] ?? null}
          disponible={tarifas.disponible}
          currentCbm={row.total_cbm != null ? Number(row.total_cbm) : null}
          receiptCode={row.receipt_code}
          pendingMeasure={
            !tarifas.porRecepcion[row.id] &&
            !row.is_orphan &&
            Boolean(row.client_markbox?.trim()) &&
            (row.total_cbm == null || Number(row.total_cbm) <= 0 ||
              row.total_weight_kg == null || Number(row.total_weight_kg) <= 0)
          }
          onOpen={() => onOpenRate(row.id, row.receipt_code)}
        />
      ) : (
        <span aria-hidden />
      )}

      {/* Items · descripciones (packing list) */}
      <ItemsCell items={row.items} totalCount={row.items_count} lang={lang} />

      {/* Status + payment + destino · stacked */}
      <span style={{ display: "flex", flexDirection: "column", gap: "var(--s-1)", alignItems: "flex-start" }}>
        <ReceiptStatusBadge status={row.status} />
        {/* SDD-0682: consolidada, pero su contenedor aún no zarpa: sigue en la bodega. */}
        {row.contenedor_sin_zarpar && (
          <span
            data-testid="en-contenedor-sin-zarpar"
            style={{ font: "600 11px/1.25 var(--f-sans)", color: "var(--ink)" }}
          >
            {tRow("warehouse_cn.view.in_container_unsailed", {
              container: nombreParaEtiqueta(row.contenedor_sin_zarpar),
            })}
          </span>
        )}
        <Badge tone={PAYMENT_STATUS_TONES[row.payment_status]} size="sm">
          {PAYMENT_STATUS_LABELS[row.payment_status]}
        </Badge>
        {row.destination_city && (
          <span
            style={{
              font: "600 10.5px/1.2 var(--f-sans)",
              color: "var(--ink-soft)",
              letterSpacing: "0.02em",
            }}
            title={`Ciudad destino: ${row.destination_city}`}
          >
            → {row.destination_city}
          </span>
        )}
        {hasAlert && row.shipment_id && (
          <Link
            href={`/studio/gastos?scope=shipment&new_expense=${encodeURIComponent(row.shipment_id)}`}
            title={tRow("expenses.alert.load_btn")}
            style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", minHeight: 32 }}
          >
            <Badge tone="warning" size="sm">
              {Icon.bell(9)} {tRow("expenses.alert.chip")}
            </Badge>
          </Link>
        )}
      </span>

      {/* Actions */}
      <span style={{ textAlign: "right" }}>
        <ReceiptRowActions
          receiptId={row.id}
          currentStatus={row.status as WarehouseReceiptStatus}
          cities={cities}
          currentDestinationCity={row.destination_city ?? null}
          currentPaymentStatus={row.payment_status}
          invoiceVerifiedAt={row.invoice_verified_at ?? null}
        />
      </span>
    </div>
  );
}

function formatReceivedDate(iso: string): string {
  try {
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, (m ?? 1) - 1, d ?? 1);
    return date.toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
    });
  } catch {
    return iso;
  }
}

// ─────────────────────────────────────────────────────────────
// ItemsCell · descripciones de productos al estilo packing list
// ─────────────────────────────────────────────────────────────

/**
 * Muestra el primer item + "+N más" para que la tabla refleje qué hay
 * dentro de la caja sin abrir el detalle. Tooltip con la lista completa.
 * Bilingüe: si lang preferido es CN/ES, intenta usar description_translated.
 */
function ItemsCell({
  items,
  totalCount,
  lang,
}: {
  items: WarehouseReceiptItemSummary[];
  totalCount: number;
  lang: LangDisplay;
}) {
  if (items.length === 0) {
    return (
      <span
        style={{
          font: "500 11.5px/1 var(--f-sans)",
          color: "var(--ink-soft)",
        }}
      >
        {totalCount > 0 ? `${totalCount} item${totalCount === 1 ? "" : "s"}` : "—"}
      </span>
    );
  }

  const renderText = (it: WarehouseReceiptItemSummary): string => {
    const picked = pickBilingual(it.description, it.description_translated, lang);
    return picked.primary ?? it.description;
  };

  const first = items[0];
  const remaining = items.length - 1;
  const firstText = renderText(first);
  const firstIsCn = isChinese(firstText);

  // Tooltip = lista completa "1. Producto x 5 · 8517.12.10\n2. ..."
  const tooltip = items
    .map((it, i) => {
      const text = renderText(it);
      const qty = it.quantity != null ? ` × ${it.quantity}` : "";
      const hs = it.hs_code ? ` · ${it.hs_code}` : "";
      return `${i + 1}. ${text}${qty}${hs}`;
    })
    .join("\n");

  return (
    <div style={{ minWidth: 0 }} title={tooltip}>
      <div
        style={{
          font: `600 12px/1.3 ${firstIsCn ? '"Noto Sans SC", var(--f-sans)' : "var(--f-sans)"}`,
          color: "var(--ink)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          display: "flex",
          alignItems: "baseline",
          gap: 6,
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minWidth: 0,
            flex: 1,
          }}
        >
          {firstText}
        </span>
        {first.quantity != null && (
          <span
            style={{
              font: "700 10.5px/1 var(--f-mono)",
              color: "var(--ink-soft)",
              flexShrink: 0,
            }}
          >
            ×{first.quantity}
          </span>
        )}
      </div>
      {remaining > 0 && (
        <span
          style={{
            font: "600 10.5px/1.3 var(--f-sans)",
            // ink-soft (no wine) para no leer como CTA — el tooltip nativo
            // hace de revelación, no es clickeable.
            color: "var(--ink-soft)",
            cursor: "help",
            marginTop: 2,
            display: "inline-block",
          }}
        >
          +{remaining} más
        </span>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// BulkBar · barra inferior con acciones masivas
// ─────────────────────────────────────────────────────────────

type BulkAction =
  | "pay_paid"
  | "pay_partial"
  | "pay_pending"
  | "status_pending"
  | "status_incident";

const BULK_LABEL_KEYS: Record<BulkAction, I18nKey> = {
  pay_paid: "warehouse_cn.bulk.pay_paid",
  pay_partial: "warehouse_cn.bulk.pay_partial",
  pay_pending: "warehouse_cn.bulk.pay_pending",
  status_pending: "warehouse_cn.bulk.status_pending",
  status_incident: "warehouse_cn.bulk.status_incident",
};

const BULK_CONFIRM_THRESHOLD = 5;

/** Cuántas recepciones bloqueadas se nombran en la barra antes de «Y N más». */
const BLOQUEADAS_VISIBLES = 3;

function BulkBar({
  count,
  ids,
  onClear,
  onAfter,
  eliminacion,
  codigos,
  congelarTarifas = false,
  nuevaSeleccion = 0,
}: {
  count: number;
  ids: string[];
  onClear: () => void;
  /** Cambia cuando el usuario empieza una selección desde cero: el aviso viejo se borra. */
  nuevaSeleccion?: number;
  onAfter: () => void;
  /** SDD-0522: `undefined` = sin «Eliminar…» (quien mira no puede). */
  eliminacion?: EliminacionRecepciones;
  /** id → código de recepción, para nombrarlas en la barra y en el diálogo. */
  codigos: Record<string, string>;
  /** SDD-0571: muestra «Congelar tarifas pendientes». */
  congelarTarifas?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const routerBulk = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string | undefined>(undefined);
  const [borrando, startBorrado] = useTransition();
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [deletionIds, setDeletionIds] = useState<string | null>(null);
  const busy = pending || borrando;

  // SDD-0522 · La misma regla que decide el servidor: sin información, bloquea.
  const bloqueadas =
    eliminacion?.estado === "lista"
      ? ids
          .map((id) => ({
            id,
            code: codigos[id] ?? null,
            blockers: receiptDeleteBlockers(eliminacion.info[id]),
          }))
          .filter((b) => b.blockers.length > 0)
      : [];
  const excede = count > MAX_LOTE_BORRADO;
  const puedeEliminar = eliminacion?.estado === "lista" && bloqueadas.length === 0 && !excede;
  const motivos = (blockers: BloqueoContado<BloqueoRecepcionVisible>[]) =>
    blockers.map((b) => t(CLAVE_BLOQUEO_RECEPCION[b.kind])).join(", ");
  const filaBloqueada = (b: { code: string | null; blockers: BloqueoContado<BloqueoRecepcionVisible>[] }) =>
    t("warehouse_cn.delete.blocked_row", { code: b.code ?? "—", reasons: motivos(b.blockers) });
  const codigosElegidos = ids.map((id) => codigos[id] ?? id).sort().join(", ");
  const cajas =
    eliminacion?.estado === "lista" ? receiptBoxesToRetire(ids.map((id) => eliminacion.info[id])) : 0;

  const confirmar = (motivo: string) => {
    if (busy || !puedeEliminar || ids.length === 0) return;
    setDeletionIds(JSON.stringify(ids));
    setSubmitted(codigosElegidos);
    setFeedback(null);
    // Limpiar antes de reintentar: el diálogo reabre su candado cuando cambia
    // `error`, también si la acción repite el mismo mensaje.
    setErrorBorrado(undefined);
    startBorrado(async () => {
      try {
        const resultado = await deleteReceiptsAction(ids, motivo);
        if (resultado.ok) {
          setConfirmarBorrado(false);
          setFeedback({ kind: "ok", msg: resultado.deleted === 1
            ? t("warehouse_cn.delete.success_one")
            : t("warehouse_cn.delete.success_many", { count: resultado.deleted }) });
          toast.show({
            eventKey: "warehouse_receipts_cn:deleted",
            tone: "success",
            message:
              resultado.deleted === 1
                ? t("warehouse_cn.delete.success_one")
                : t("warehouse_cn.delete.success_many", { count: resultado.deleted }),
            priority: "normal",
            scope: "module",
            dedupeKey: `warehouse_receipts_cn:deleted:${resultado.codes.join(",")}`,
          });
          onAfter();
        } else {
          const base = resolveErrorMessage(t, resultado) ?? t("warehouse_cn.bulk.feedback_error_generic");
          const filas = (resultado.blocked ?? []).slice(0, BLOQUEADAS_VISIBLES).map(filaBloqueada);
          const mensaje = [base, ...filas].join(" ");
          setErrorBorrado(mensaje);
          setFeedback({ kind: "err", msg: mensaje });
        }
      } catch {
        setErrorBorrado(t("error.cn_delete_unconfirmed"));
        setFeedback({ kind: "err", msg: t("error.cn_delete_unconfirmed") });
      }
    });
  };
  const [confirmAction, setConfirmAction] = useState<BulkAction | null>(null);
  const [feedback, setFeedback] = useState<
    | { kind: "ok"; msg: string }
    | { kind: "err"; msg: string }
    | null
  >(null);
  // Una selección nueva borra el aviso del lote anterior. Durante un envío el
  // aviso ya está vacío, así que el resultado que llegue después sí se muestra.
  const [seleccionVista, setSeleccionVista] = useState(nuevaSeleccion);
  if (seleccionVista !== nuevaSeleccion) {
    setSeleccionVista(nuevaSeleccion);
    if (feedback) setFeedback(null);
  }

  const startBulk = (work: () => Promise<void>) => {
    if (busy || ids.length === 0) return;
    setSubmitted(codigosElegidos);
    setFeedback(null);
    startTransition(async () => {
      try { await work(); }
      catch { setFeedback({ kind: "err", msg: t("warehouse_cn.bulk.feedback_error_generic") }); }
    });
  };

  const runAction = (action: BulkAction) => {
    startBulk(async () => {
      let result: { ok?: boolean; updated?: number; error?: string };
      switch (action) {
        case "pay_paid":
          result = await bulkChangeReceiptPaymentStatusAction(ids, "pagado");
          break;
        case "pay_partial":
          result = await bulkChangeReceiptPaymentStatusAction(ids, "parcial");
          break;
        case "pay_pending":
          result = await bulkChangeReceiptPaymentStatusAction(ids, "pendiente");
          break;
        case "status_pending":
          result = await bulkChangeReceiptStatusAction(
            ids,
            "pendiente_consolidacion",
          );
          break;
        case "status_incident":
          result = await bulkChangeReceiptStatusAction(ids, "incidencia");
          break;
      }
      if (result.ok) {
        setFeedback({
          kind: "ok",
          msg: t("warehouse_cn.bulk.feedback_ok", { count: result.updated ?? 0 }),
        });
        setConfirmAction(null);
        onAfter();
      } else {
        const msg = resolveErrorMessage(t, result);
        setFeedback({
          kind: "err",
          msg: msg ?? t("warehouse_cn.bulk.feedback_error_generic"),
        });
      }
    });
  };

  // SDD-0571 · Congela las elegidas que no tienen tarifa, con la propuesta
  // automática. Las que no tienen propuesta se nombran con su motivo.
  const congelarPendientes = () => {
    startBulk(async () => {
      const r = await freezePendingRatesAction(ids);
      if (!r.ok) {
        const base = r.errorKey ? t(r.errorKey) : (r.error ?? t("warehouse_cn.bulk.feedback_error_generic"));
        const parcial = r.frozen ? ` ${t("warehouse_cn.rate.bulk.partial", { frozen: r.frozen })}` : "";
        setFeedback({ kind: "err", msg: base + parcial });
        if (r.frozen) routerBulk.refresh();
        return;
      }
      const omitidas = r.skipped
        .slice(0, BLOQUEADAS_VISIBLES)
        .map((x) => `${x.code}: ${t(x.reasonKey)}`)
        .join(" · ");
      const resto = r.skipped.length > BLOQUEADAS_VISIBLES
        ? ` ${t("warehouse_cn.rate.bulk.more", { count: r.skipped.length - BLOQUEADAS_VISIBLES })}`
        : "";
      const resumen = t("warehouse_cn.rate.bulk.done", {
        frozen: r.frozen,
        already: r.alreadyFrozen,
        skipped: r.skipped.length,
      });
      setFeedback({
        kind: r.skipped.length > 0 && r.frozen === 0 ? "err" : "ok",
        msg: omitidas ? `${resumen} ${omitidas}${resto}` : resumen,
      });
      if (r.frozen > 0 && r.skipped.length === 0) onAfter();
      // Con omitidas, la barra queda abierta para leerlas; la tabla igual se refresca.
      else if (r.frozen > 0) routerBulk.refresh();
    });
  };

  const handleClick = (action: BulkAction) => {
    if (busy || ids.length === 0) return;
    if (count >= BULK_CONFIRM_THRESHOLD) {
      setConfirmAction(action);
    } else {
      runAction(action);
    }
  };

  // Reserva el tamaño real de la barra, también cuando envuelve o cambia el resultado.
  const [bulkSpace, setBulkSpace] = useState(0);
  const measureBulkBar = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const measure = () => {
      const bottom = Number.parseFloat(getComputedStyle(node).bottom) || 0;
      setBulkSpace(node.getBoundingClientRect().height + bottom);
    };
    measure();
    // Sin ResizeObserver (jsdom, navegadores viejos) queda la medida inicial.
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  if (count === 0) {
    if (confirmAction) setConfirmAction(null);
    if (confirmarBorrado) setConfirmarBorrado(false);
  }
  if (confirmarBorrado && deletionIds !== null && deletionIds !== JSON.stringify(ids)) setConfirmarBorrado(false);
  if (count === 0 && !busy && !feedback) return null;

  return (
    <>
    <div aria-hidden style={{ height: bulkSpace }} />
    <div
      ref={measureBulkBar}
      role="region"
      aria-label={t("warehouse_cn.bulk.aria_region", { count })}
      style={{
        position: "fixed",
        bottom: 16,
        maxHeight: "calc(50dvh - 16px)",
        overflowY: "auto",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 70,
        maxWidth: "calc(100vw - 32px)",
        // Panel glass (BD-029→035). NO usar `--ink` de fondo: es el token del
        // TEXTO — en tema oscuro vale crema y la barra salía blanca sobre navy.
        // Los `--glass-*` ya traen su variante por tema, así que no se invierte.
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
      {count > 0 && <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            font: "700 12.5px/1 var(--f-sans)",
            color: "var(--glass-ink)",
            whiteSpace: "nowrap",
          }}
        >
          {t(
            count === 1
              ? "warehouse_cn.bulk.selected_count_singular"
              : "warehouse_cn.bulk.selected_count",
            { count },
          )}
        </div>
        <div
          style={{
            width: 1,
            height: 20,
            background: "var(--glass-border)",
          }}
        />
        {(
          ["pay_paid", "pay_partial", "pay_pending", "status_pending", "status_incident"] as BulkAction[]
        ).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => handleClick(a)}
            disabled={busy}
            style={{
              padding: "6px 10px",
              background: "transparent",
              color: "var(--glass-ink)",
              border: "1px solid var(--glass-border)",
              borderRadius: "var(--r-sm)",
              font: "600 11.5px/1 var(--f-sans)",
              cursor: pending ? "wait" : "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {t(BULK_LABEL_KEYS[a])}
          </button>
        ))}
        {congelarTarifas && (
          <button
            type="button"
            onClick={congelarPendientes}
            disabled={busy}
            style={{
              padding: "6px 10px",
              background: "transparent",
              color: "var(--glass-ink)",
              border: "1px solid var(--glass-border)",
              borderRadius: "var(--r-sm)",
              font: "600 11.5px/1 var(--f-sans)",
              cursor: pending ? "wait" : "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {t("warehouse_cn.rate.bulk.freeze_pending")}
          </button>
        )}
        <button
          type="button"
          onClick={onClear}
          disabled={busy}
          style={{
            padding: "6px 10px",
            background: "transparent",
            color: "var(--glass-ink)",
            opacity: 0.75,
            border: 0,
            font: "600 11.5px/1 var(--f-sans)",
            cursor: pending ? "wait" : "pointer",
          }}
        >
          {t("warehouse_cn.bulk.cancel_btn")}
        </button>
        {eliminacion && (
          <>
            {/* BTN-01 §4: la destructiva, al final y separada. */}
            <span aria-hidden style={{ width: 1, height: 20, background: "var(--glass-border)" }} />
            <button
              type="button"
              className="studio-btn studio-btn-danger studio-btn-sm"
              onClick={() => {
                setErrorBorrado(undefined);
                setDeletionIds(null);
                setConfirmarBorrado(true);
              }}
              disabled={pending || borrando || !puedeEliminar}
              aria-describedby={!puedeEliminar ? "cn-borrado-motivo" : undefined}
            >
              {t("warehouse_cn.bulk.delete")}
            </button>
          </>
        )}
      </div>}

      {busy && <div role="status">{t("warehouse_cn.bulk.processing")} {submitted}</div>}

      {/* BTN-01 §6: por qué «Eliminar…» está deshabilitado, a la vista. */}
      {count > 0 && eliminacion && !puedeEliminar && (
        <div
          id="cn-borrado-motivo"
          role="status"
          style={{ font: "600 11.5px/1.4 var(--f-sans)", color: "var(--glass-ink)", maxWidth: 640 }}
        >
          {eliminacion.estado === "no_disponible" ? (
            t("warehouse_cn.delete.unavailable")
          ) : excede ? (
            t("warehouse_cn.bulk.max_exceeded")
          ) : (
            <>
              <span>{t("warehouse_cn.delete.blocked_intro", { count: bloqueadas.length })}</span>
              {bloqueadas.slice(0, BLOQUEADAS_VISIBLES).map((b) => (
                <span key={b.id} style={{ display: "block", fontWeight: 500 }}>
                  {filaBloqueada(b)}
                </span>
              ))}
              {bloqueadas.length > BLOQUEADAS_VISIBLES && (
                <span style={{ display: "block", fontWeight: 500 }}>
                  {t("warehouse_cn.delete.blocked_more", { count: bloqueadas.length - BLOQUEADAS_VISIBLES })}
                </span>
              )}
            </>
          )}
        </div>
      )}

      {count > 0 && confirmAction && (
        <div
          style={{
            background: "var(--warning-bg)",
            color: "var(--ink)",
            padding: "8px 10px",
            borderRadius: "var(--r-sm)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            font: "600 11.5px/1.3 var(--f-sans)",
          }}
        >
          <span>
            {t("warehouse_cn.bulk.confirm_question", {
              action: t(BULK_LABEL_KEYS[confirmAction]),
              count,
            })}
            {" "}{codigosElegidos}
          </span>
          <button
            type="button"
            onClick={() => runAction(confirmAction)}
            disabled={busy}
            className="studio-btn studio-btn-primary studio-btn-xs"
          >
            {pending
              ? t("warehouse_cn.bulk.applying")
              : t("warehouse_cn.bulk.confirm_yes")}
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction(null)}
            disabled={busy}
            className="studio-btn studio-btn-ghost studio-btn-xs"
          >
            {t("warehouse_cn.bulk.confirm_no")}
          </button>
        </div>
      )}

      {feedback && !(confirmarBorrado && puedeEliminar && count > 0 && errorBorrado) && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            padding: "6px 6px 6px 10px",
            background:
              feedback.kind === "ok"
                ? "var(--success-bg)"
                : "var(--danger-bg)",
            color: feedback.kind === "ok" ? "var(--success)" : "var(--danger)",
            borderRadius: "var(--r-sm)",
            font: "600 11.5px/1.3 var(--f-sans)",
          }}
        >
          <div role={feedback.kind === "err" ? "alert" : "status"} style={{ flex: 1, alignSelf: "center" }}>
            {feedback.msg} {submitted}
          </div>
          {/* Sin cierre por tiempo: un error tiene que poder leerse. */}
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={t("warehouse_cn.bulk.dismiss_feedback")}
            title={t("warehouse_cn.bulk.dismiss_feedback")}
            style={{
              flex: "none",
              minWidth: 32,
              minHeight: 32,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              color: "inherit",
              border: 0,
              borderRadius: "var(--r-sm)",
              font: "600 16px/1 var(--f-sans)",
              cursor: "pointer",
            }}
          >
            <span aria-hidden>×</span>
          </button>
        </div>
      )}
    </div>

    {/* Fuera de la barra a propósito: la barra tiene transform y
        backdrop-filter, que vuelven a la barra el contenedor de cualquier
        hijo `position: fixed` y encerrarían el diálogo dentro de ella. */}
    <ConfirmDialog
      open={count > 0 && confirmarBorrado && puedeEliminar}
      danger
      reason
      reasonRequired
      reasonLabel={t("warehouse_cn.delete.reason_label")}
      reasonPlaceholder={t("warehouse_cn.delete.reason_placeholder")}
      title={count === 1 ? t("warehouse_cn.delete.title_one") : t("warehouse_cn.delete.title_many", { count })}
      message={[
        t("warehouse_cn.delete.message", { codes: codigosElegidos }),
        cajas === 0
          ? null
          : cajas === 1
            ? t("warehouse_cn.delete.warning_boxes_one")
            : t("warehouse_cn.delete.warning_boxes_many", { count: cajas }),
      ]
        .filter(Boolean)
        .join(" ")}
      confirmLabel={count === 1 ? t("warehouse_cn.delete.confirm_one") : t("warehouse_cn.delete.confirm_many")}
      cancelLabel={t("warehouse_cn.delete.cancel")}
      pending={borrando}
      error={errorBorrado}
      onCancel={() => {
        if (borrando) return;
        setConfirmarBorrado(false);
        setErrorBorrado(undefined);
      }}
      onConfirm={confirmar}
    />
    </>
  );
}
