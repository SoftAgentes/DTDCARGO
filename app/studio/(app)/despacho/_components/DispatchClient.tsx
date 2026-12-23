"use client";

/**
 * DispatchClient — orquestador de la Vista 1 (SDD-0029).
 *
 * Layout: KPIs row · filtros + tabla cola · panel lateral ODs activas.
 * Drawers via ?view=create-od|cancel-od|detail&od=<id>.
 * Selección de packages via state local (Set<id>).
 */

import { useActionState, useEffect, useOptimistic, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { DispatchKpis } from "./DispatchKpis";
import { DispatchQueueTable } from "./DispatchQueueTable";
import "./despacho-paneles.css";
import { ActiveOdsPanel } from "./ActiveOdsPanel";
import { CreateOdDrawer, ResultadoCreacionOd } from "./CreateOdDrawer";
import { CancelOdDrawer } from "./CancelOdDrawer";
import { RealtimeIndicator } from "@/app/studio/_components/ui/RealtimeIndicator";
import { createDispatchOrderAction } from "../actions";
import { useRealtimeRefresh } from "@/lib/studio/hooks/use-realtime-refresh";
import type {
  DispatchFilters,
  DispatchHub,
  DispatchOrderRow,
  EligiblePackage,
  DispatchActionState,
} from "@/lib/studio/dispatch-types";
import { DISPATCH_HUB_OPTIONS } from "@/lib/studio/dispatch-types";
import type { DispatchRoute } from "@/lib/studio/dispatch-routes-types";
import type { DispatchRules } from "@/lib/studio/dispatch-rules-types";
import type { DispatchKpis as KpisData } from "@/lib/studio/dispatch-queries";
import type { TmsDriver, TmsTruck } from "@/lib/studio/tms-types";

interface Props {
  queue: EligiblePackage[];
  activeOds: DispatchOrderRow[];
  rules: DispatchRules;
  kpis: KpisData;
  routes: DispatchRoute[];
  availableTrucks: TmsTruck[];
  availableDrivers: TmsDriver[];
  filters: DispatchFilters;
  tenantId: string | null;
}

type DispatchSubmission = { packages: EligiblePackage[]; shipped: Map<string, number> };
/** Resultado de la acción, marcado con el envío al que pertenece. */
type ResultadoEnvio = DispatchActionState & { envio?: number };

export function DispatchClient({
  queue,
  activeOds,
  rules,
  kpis,
  routes,
  availableTrucks,
  availableDrivers,
  filters,
  tenantId,
}: Props) {
  // Realtime: refresh server data ante cualquier change en dispatch_orders
  // o warehouse_receipts_cn del tenant. Server recomputa joins + scoring.
  const odsRealtime = useRealtimeRefresh({
    table: "dispatch_orders",
    filter: tenantId ? `tenant_id=eq.${tenantId}` : undefined,
    disabled: !tenantId,
  });
  const inboxRealtime = useRealtimeRefresh({
    table: "warehouse_receipts_cn",
    filter: tenantId ? `tenant_id=eq.${tenantId}` : undefined,
    disabled: !tenantId,
  });
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();

  const view = params.get("view");
  const odId = params.get("od");

  // Selection state: packages elegidos para una OD nueva
  const [selection, setSelection] = useState<Map<string, number>>(new Map());
  // La cola ya aplica la elegibilidad de negocio en servidor. La selección y
  // sus cantidades solo pueden referirse a paquetes que siguen en esa cola.
  const selectedPackages = queue.filter((p) => selection.has(p.id) && p.boxes_total > 0);
  const shippedMap = new Map(selectedPackages.map((p) => [
    p.id, Math.min(p.boxes_total, Math.max(1, selection.get(p.id) ?? p.boxes_total)),
  ]));
  const selectedIds = new Set(shippedMap.keys());
  if (selection.size !== shippedMap.size || [...shippedMap].some(([id, n]) => selection.get(id) !== n)) {
    setSelection(shippedMap);
  }

  // Clave del envío actual: cambia al abrir el panel o al empezar a cambiar la
  // selección. Un resultado con otra clave es de un lote anterior y no se pinta.
  const [envio, setEnvio] = useState(0);
  // El dueño de la petición no se desmonta al perder filas o cerrar la ruta.
  const [submitted, setSubmitted] = useState<DispatchSubmission | null>(null);
  // El snapshot debe verse mientras la transición espera, no solo al completar.
  const [visibleSubmission, showSubmission] = useOptimistic(submitted);
  const [createState, createAction, createPending] = useActionState(async (
    prev: ResultadoEnvio, fd: FormData,
  ): Promise<ResultadoEnvio> => {
    const currentSelection = selection;
    const deEsteEnvio = envio;
    let payload: { package_id: string; boxes_shipped: number }[];
    try {
      payload = JSON.parse(String(fd.get("packages") ?? "[]"));
    } catch {
      // Falló antes de llamar al servidor: no hay nada que confirmar.
      return { error: "No se pudo leer la selección; no se envió nada. Vuelve a intentarlo.", envio: deEsteEnvio };
    }
    try {
      if (!selectedPackages.length || !Array.isArray(payload) ||
        JSON.stringify(payload.map((p) => [p.package_id, p.boxes_shipped])) !==
        JSON.stringify(selectedPackages.map((p) => [p.id, shippedMap.get(p.id)]))) {
        return { error: "La selección cambió. Revisa los paquetes antes de crear la OD.", envio: deEsteEnvio };
      }
      const snapshot = { packages: selectedPackages.map((p) => ({ ...p })), shipped: new Map(shippedMap) };
      showSubmission(snapshot);
      setSubmitted(snapshot);
      const result = await createDispatchOrderAction(prev, fd);
      if (result.ok) {
        setSelection((current) => current === currentSelection ? new Map() : current);
        router.refresh();
      }
      return { ...result, envio: deEsteEnvio };
    } catch {
      return { error: "No se pudo confirmar la creación de la OD. Revisa el resultado antes de reintentar.", envio: deEsteEnvio };
    }
  }, {});
  // Solo el resultado del envío actual; uno viejo no reaparece al abrir otro lote.
  const resultadoVigente: ResultadoEnvio = createState.envio === envio ? createState : {};
  // Un cambio de selección hecho por el usuario empieza otro envío, salvo con
  // uno en curso: ese resultado todavía tiene que verse cuando llegue.
  const nuevoEnvio = () => { if (!createPending) setEnvio((n) => n + 1); };

  const search = params.toString();
  useEffect(() => {
    if (view !== "create-od" || selectedIds.size > 0 || createPending) return;
    const sp = new URLSearchParams(search);
    sp.delete("view"); sp.delete("od");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [view, selectedIds.size, createPending, search, pathname, router]);

  const toggleSelect = (pkg: EligiblePackage) => {
    const visible = queue.find((p) => p.id === pkg.id && p.boxes_total > 0);
    if (!visible) return;
    nuevoEnvio();
    setSelection((prev) => {
      const next = new Map(prev);
      if (next.has(pkg.id)) {
        next.delete(pkg.id);
      } else {
        next.set(pkg.id, visible.boxes_total);
      }
      return next;
    });
  };

  const clearSelection = () => {
    nuevoEnvio();
    setSelection(new Map());
  };

  const openCreate = () => {
    if (selectedIds.size === 0 || createPending) return;
    nuevoEnvio();
    const sp = new URLSearchParams(params.toString());
    sp.set("view", "create-od");
    startTransition(() => {
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    });
  };

  const openCancel = (id: string) => {
    const sp = new URLSearchParams(params.toString());
    sp.set("view", "cancel-od");
    sp.set("od", id);
    startTransition(() => {
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    });
  };

  const closeDrawer = () => {
    const sp = new URLSearchParams(params.toString());
    sp.delete("view");
    sp.delete("od");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    router.refresh();
  };

  const changeHub = (hub: DispatchHub | "all") => {
    const sp = new URLSearchParams(params.toString());
    if (hub === "all") sp.delete("hub");
    else sp.set("hub", hub);
    startTransition(() => {
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    });
  };

  const odToCancel = activeOds.find((o) => o.id === odId);
  const createDrawerVisible = view === "create-od" && (selectedPackages.length > 0 || createPending);
  const createError = resultadoVigente.error ?? (resultadoVigente.fieldErrors ? Object.values(resultadoVigente.fieldErrors).join(" ") : null);
  const createResultado = {
    pending: createPending,
    error: createError,
    ok: resultadoVigente.ok,
    paquetes: visibleSubmission?.packages.map((p) => ({
      markbox: p.markbox,
      cajas: visibleSubmission.shipped.get(p.id),
    })) ?? [],
  };

  // Worst status entre los 2 channels (si uno está error, mostrar error)
  const worstStatus =
    odsRealtime.status === "error" || inboxRealtime.status === "error"
      ? "error"
      : odsRealtime.status === "connected" && inboxRealtime.status === "connected"
        ? "connected"
        : odsRealtime.status === "connecting" || inboxRealtime.status === "connecting"
          ? "connecting"
          : odsRealtime.status;

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 12,
        }}
      >
        <RealtimeIndicator status={worstStatus} />
      </div>
      <DispatchKpis kpis={kpis} />

      <div className="desp-main-grid">
        {/* Main column: queue */}
        <div style={{ minWidth: 0 }}>
          {/* Filters bar */}
          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "wrap",
              padding: 12,
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--r-md)",
              marginBottom: 14,
            }}
          >
            <label
              className="studio-label"
              style={{ marginRight: 4, font: "700 10.5px/1 var(--f-sans)" }}
            >
              Hub
            </label>
            <select
              className="studio-input"
              value={filters.hub ?? "all"}
              onChange={(e) => changeHub(e.target.value as DispatchHub | "all")}
              style={{ width: 180, height: 36 }}
            >
              <option value="all">Todos los hubs</option>
              {DISPATCH_HUB_OPTIONS.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>

            <div style={{ flex: 1 }} />

            {selectedIds.size > 0 ? (
              <>
                <span style={{ font: "600 12px/1 var(--f-sans)", color: "var(--ink-soft)" }}>
                  {selectedIds.size} {selectedIds.size === 1 ? "paquete" : "paquetes"} seleccionados
                </span>
                <button
                  type="button"
                  className="studio-btn studio-btn-ghost studio-btn-sm"
                  onClick={clearSelection}
                >
                  Limpiar
                </button>
                <button
                  type="button"
                  className="studio-btn studio-btn-primary studio-btn-sm"
                  disabled={createPending}
                  onClick={openCreate}
                >
                  Crear OD
                </button>
              </>
            ) : (
              <span style={{ font: "500 12px/1 var(--f-sans)", color: "var(--ink-soft)" }}>
                Selecciona paquetes para armar una OD
              </span>
            )}
          </div>

          {/* Queue table */}
          <DispatchQueueTable
            queue={queue}
            rules={rules}
            selectedIds={selectedIds}
            shippedMap={shippedMap}
            onToggle={toggleSelect}
            onChangeShipped={(id, n) => {
              const p = selectedPackages.find((p) => p.id === id);
              if (!p) return;
              nuevoEnvio();
              const cantidad = Number.isFinite(n) ? Math.trunc(n) : 1;
              setSelection((m) => new Map(m).set(id, Math.min(p.boxes_total, Math.max(1, cantidad))));
            }}
          />
        </div>

        {/* Right column: active ODs */}
        <ActiveOdsPanel ods={activeOds} onCancel={openCancel} />
      </div>

      {/* Drawers */}
      {!createDrawerVisible && <ResultadoCreacionOd {...createResultado} />}
      {createDrawerVisible && (
        <CreateOdDrawer
          selectedPackages={createPending && visibleSubmission ? visibleSubmission.packages : selectedPackages}
          shippedMap={createPending && visibleSubmission ? visibleSubmission.shipped : shippedMap}
          routes={routes}
          availableTrucks={availableTrucks}
          availableDrivers={availableDrivers}
          onClose={closeDrawer}
          formAction={createAction}
          isPending={createPending}
          resultado={createResultado}
        />
      )}

      {view === "cancel-od" && odToCancel && (
        <CancelOdDrawer od={odToCancel} onClose={closeDrawer} />
      )}
    </>
  );
}
