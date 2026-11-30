"use client";

/**
 * QrQueueClient — orquestador de la cola QR (SDD-0033).
 *
 * Tabs cola / historial · filtros warehouse + priority · selección
 * múltiple · botón "Asignar impresora" → drawer · marca impresa/entregada
 * inline · cancelar con drawer.
 *
 * Auto-refresh cada 30s via router.refresh() (polling V1; Realtime V2).
 */

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { QrQueueKpis } from "./QrQueueKpis";
import { QrQueueTable } from "./QrQueueTable";
import { BatchPrintDrawer } from "./BatchPrintDrawer";
import type { QrOrder, QrQueueFilters } from "@/lib/studio/qr-queue-types";
import type { QrQueueKpis as KpisData } from "@/lib/studio/qr-queue-queries";

const POLL_INTERVAL_MS = 30_000;

interface Props {
  orders: QrOrder[];
  kpis: KpisData;
  filters: QrQueueFilters;
  warehouses: Array<{ id: string; code: string; city: string }>;
}

export function QrQueueClient({ orders, kpis, filters, warehouses }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();

  const scope = JSON.stringify([filters.tab, filters.warehouse ?? "", filters.priority ?? "all", filters.search ?? ""]);
  const [selection, setSelection] = useState({ scope, ids: new Set<string>() });
  const selectAllRef = useRef<HTMLInputElement>(null);
  const warehouseRef = useRef<HTMLSelectElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerWasOpen = useRef(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const selectableIds = filters.tab === "cola"
    ? orders.filter((o) => o.status === "pendiente").map((o) => o.id)
    : [];
  const selectedIds = new Set(selectableIds.filter((id) => selection.scope === scope && selection.ids.has(id)));
  // Ajustar antes del commit evita un render/payload con IDs retirados y que
  // reaparezcan seleccionados si un refresh posterior devuelve la misma fila.
  if (selection.scope !== scope || selection.ids.size !== selectedIds.size) {
    setSelection({ scope, ids: selectedIds });
  }
  if (drawerOpen && selectedIds.size === 0) setDrawerOpen(false);
  const setSelectedIds = (ids: Set<string>) => setSelection({ scope, ids });
  const focusSelection = () => (selectAllRef.current ?? warehouseRef.current)?.focus();

  useEffect(() => {
    if (drawerWasOpen.current && !drawerOpen && selectedIds.size === 0 && document.activeElement === document.body) {
      (selectAllRef.current ?? warehouseRef.current)?.focus();
    }
    drawerWasOpen.current = drawerOpen;
  }, [drawerOpen, selectedIds.size]);

  // Auto-refresh polling
  useEffect(() => {
    const interval = setInterval(() => {
      router.refresh();
      setLastRefresh(new Date());
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [router]);

  const changeTab = (tab: "cola" | "historial") => {
    const sp = new URLSearchParams(params.toString());
    if (tab === "cola") sp.delete("tab");
    else sp.set("tab", tab);
    setSelectedIds(new Set());
    setDrawerOpen(false);
    startTransition(() => {
      router.replace(sp.toString() ? `${pathname}?${sp.toString()}` : pathname, {
        scroll: false,
      });
    });
  };

  const changeFilter = (key: "warehouse" | "priority", value: string) => {
    const sp = new URLSearchParams(params.toString());
    if (!value || value === "all") sp.delete(key);
    else sp.set(key, value);
    setSelectedIds(new Set());
    setDrawerOpen(false);
    startTransition(() => {
      router.replace(sp.toString() ? `${pathname}?${sp.toString()}` : pathname, {
        scroll: false,
      });
    });
  };

  const toggleSelect = (id: string) => {
    if (!selectableIds.includes(id)) return;
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleSelectAll = () => {
    if (selectableIds.length > 0 && selectableIds.every((id) => selectedIds.has(id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableIds));
    }
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    focusSelection();
  };

  const onAfterAction = () => {
    setSelectedIds(new Set());
    setDrawerOpen(false);
    router.refresh();
    setLastRefresh(new Date());
  };

  const tabsConfig: { value: "cola" | "historial"; label: string }[] = [
    { value: "cola", label: "Cola activa" },
    { value: "historial", label: "Historial" },
  ];

  return (
    <>
      <QrQueueKpis kpis={kpis} />

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Secciones de la cola de QR"
        className="studio-tabs"
        style={{ marginTop: "var(--s-5)", marginBottom: 14 }}
      >
        {tabsConfig.map((t) => {
          const active = filters.tab === t.value;
          return (
            <button
              key={t.value}
              role="tab"
              type="button"
              aria-selected={active}
              data-activa={active ? "true" : undefined}
              onClick={() => changeTab(t.value)}
              className="studio-tab"
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          padding: "var(--s-3)",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-md)",
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <select
          ref={warehouseRef}
          aria-label="Almacén"
          className="studio-input"
          value={filters.warehouse ?? ""}
          onChange={(e) => changeFilter("warehouse", e.target.value)}
          style={{ width: 200, height: 36 }}
        >
          <option value="">Todos los almacenes</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} · {w.city}
            </option>
          ))}
        </select>

        {filters.tab === "cola" && (
          <select
            aria-label="Prioridad"
            className="studio-input"
            value={filters.priority ?? "all"}
            onChange={(e) => changeFilter("priority", e.target.value)}
            style={{ width: 200, height: 36 }}
          >
            <option value="all">Todas las prioridades</option>
            <option value="urgent">Solo urgentes</option>
            <option value="normal">Solo normales</option>
          </select>
        )}

        <div style={{ flex: 1 }} />

        <span
          style={{
            font: "500 11px/1 var(--f-mono)",
            color: "var(--ink-soft)",
          }}
        >
          Refrescado {formatTime(lastRefresh)}
        </span>
        <button
          type="button"
          onClick={() => {
            router.refresh();
            setLastRefresh(new Date());
          }}
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          Refrescar
        </button>
      </div>

      {/* Bulk actions bar (solo cola activa) */}
      {filters.tab === "cola" && selectedIds.size > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "var(--s-3)",
            padding: "var(--s-3)",
            background: "color-mix(in srgb, var(--ink) 8%, transparent)",
            border: "1px solid var(--ink)",
            borderRadius: "var(--r-md)",
            marginBottom: 14,
          }}
        >
          <span role="status" aria-label="Selección de órdenes QR">
            <Badge tone="neutral" size="md">
              {selectedIds.size} seleccionada{selectedIds.size === 1 ? "" : "s"}
            </Badge>
          </span>
          <div style={{ flex: 1 }} />
          <button
            type="button"
            onClick={clearSelection}
            className="studio-btn studio-btn-ghost studio-btn-sm"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="studio-btn studio-btn-primary studio-btn-sm"
          >
            Asignar impresora
          </button>
        </div>
      )}

      {/* Tabla */}
      <QrQueueTable
        orders={orders}
        tab={filters.tab}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onToggleSelectAll={toggleSelectAll}
        selectableIds={selectableIds}
        selectAllRef={selectAllRef}
        onAfterAction={onAfterAction}
      />

      {/* Drawer asignar impresora */}
      {drawerOpen && selectedIds.size > 0 && (
        <BatchPrintDrawer
          ids={Array.from(selectedIds)}
          onClose={() => setDrawerOpen(false)}
          onSuccess={onAfterAction}
        />
      )}
    </>
  );
}

function formatTime(d: Date): string {
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}
