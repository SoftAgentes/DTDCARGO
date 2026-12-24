"use client";

/**
 * SDD-0753 · Captura e importación del presupuesto (Fase 4).
 *
 * Captura manual de una línea por versión, cuenta, mes, monto, moneda/tasa,
 * responsable y versión; importación CSV con validación línea a línea y lista
 * de líneas existentes con borrado confirmado. Las acciones server validan de
 * nuevo y exigen el gate de edición de Contabilidad (accounting/admin).
 */

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { downloadTextFile } from "@/app/studio/_components/ui/download";
import { Icon } from "@/app/studio/_components/icons";
import {
  eliminarPresupuestoLineaAction,
  guardarPresupuestoLineaAction,
  importarPresupuestoCsvAction,
  type PresupuestoActionState,
} from "../actions";
import {
  etiquetaMesCorta,
  plantillaCsvPresupuesto,
  type PresupuestoLineaInput,
  type VersionPresupuesto,
} from "@/lib/studio/reports/contables/presupuesto";
import {
  MONEDAS_REPORTE,
  type MonedaReporte,
} from "@/lib/studio/reports/contables/types";
import { fmtMonto } from "@/lib/shared/cifras";

type CuentaCaptura = {
  id: string;
  code: string;
  name: string;
  type: "A" | "P" | "PT" | "I" | "CGS" | "G";
};

const INICIAL: PresupuestoActionState = {};

export function PresupuestoCapturaClient({
  cuentas,
  lineas,
  versiones,
  migracionPendiente,
  versionInicial,
  mesInicial,
  hoy,
}: {
  cuentas: CuentaCaptura[];
  lineas: PresupuestoLineaInput[];
  versiones: VersionPresupuesto[];
  migracionPendiente: boolean;
  versionInicial: string | null;
  mesInicial: string;
  hoy: string;
}) {
  const versionPorDefecto =
    versionInicial ?? versiones[0]?.version ?? `${hoy.slice(0, 4)}-v1`;
  const responsablePorDefecto =
    versiones.find((v) => v.version === versionPorDefecto)?.responsable ?? "";

  const [version, setVersion] = useState(versionPorDefecto);
  const [responsable, setResponsable] = useState(responsablePorDefecto);
  const [mes, setMes] = useState(mesInicial);
  const [cuenta, setCuenta] = useState(cuentas[0]?.id ?? "");
  const [monto, setMonto] = useState<number | null>(null);
  const [moneda, setMoneda] = useState<MonedaReporte>("USD");
  const [tasa, setTasa] = useState<number | null>(null);
  const [csv, setCsv] = useState("");
  const [versionTabla, setVersionTabla] = useState(versiones[0]?.version ?? versionPorDefecto);
  const [porBorrar, setPorBorrar] = useState<PresupuestoLineaInput | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const [mensajeBorrar, setMensajeBorrar] = useState<string | null>(null);

  const [guardarState, guardarAction, guardando] = useActionState(
    guardarPresupuestoLineaAction,
    INICIAL,
  );
  const [importState, importAction, importando] = useActionState(
    importarPresupuestoCsvAction,
    INICIAL,
  );

  const codigoPorCuenta = useMemo(
    () => new Map(cuentas.map((c) => [c.id, c.code])),
    [cuentas],
  );
  const lineasVersion = useMemo(
    () =>
      lineas
        .filter((l) => l.version === versionTabla)
        .slice()
        .sort((a, b) => {
          if (a.periodMonth !== b.periodMonth) return b.periodMonth.localeCompare(a.periodMonth);
          return (codigoPorCuenta.get(a.accountId) ?? "").localeCompare(
            codigoPorCuenta.get(b.accountId) ?? "",
            "es",
          );
        }),
    [lineas, versionTabla, codigoPorCuenta],
  );

  const confirmarBorrado = async () => {
    if (!porBorrar) return;
    setBorrando(true);
    setErrorBorrar(null);
    const res = await eliminarPresupuestoLineaAction({
      version: porBorrar.version,
      accountId: porBorrar.accountId,
      periodMonth: porBorrar.periodMonth,
    });
    setBorrando(false);
    if (res.error) {
      setErrorBorrar(res.error);
      return;
    }
    setPorBorrar(null);
    setMensajeBorrar(res.mensaje ?? "Línea eliminada.");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=presupuesto-vs-real"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 4 · Presupuesto</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          Captura e importación de presupuesto
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "82ch" }}>
          Carga el presupuesto mensual por cuenta de resultado (ingreso, costo de
          ventas o gasto) con responsable y versión. Puedes capturar una línea o
          importar un CSV; lo guardado se compara contra el real del estado de
          resultados en{" "}
          <Link href="/studio/reportes/presupuesto-vs-real" style={{ color: "var(--accion-text)", fontWeight: 600 }}>
            Presupuesto vs real
          </Link>
          .
        </p>
      </header>

      {migracionPendiente && (
        <Aviso tono="atencion" titulo="Migración de presupuesto pendiente">
          La tabla de presupuesto todavía no está disponible en esta base (migración 0605 pendiente de aplicar desde el runbook de producción). La captura y la importación se habilitan cuando Dirección la aplique.
        </Aviso>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))",
          gap: "var(--s-4)",
          alignItems: "start",
        }}
      >
        <section
          aria-label="Captura manual de presupuesto"
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            background: "var(--bg-surface)",
            padding: "var(--s-4)",
          }}
        >
          <h2 style={{ margin: "0 0 var(--s-3)", font: "900 18px/1.2 var(--f-display)" }}>
            Captura manual
          </h2>
          <form action={guardarAction} style={{ display: "grid", gap: "var(--s-3)" }}>
            <fieldset disabled={migracionPendiente || guardando} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: "var(--s-3)" }}>
              <div style={{ display: "grid", gap: 4 }}>
                <label className="studio-label" htmlFor="pp-version">Versión</label>
                <input
                  id="pp-version"
                  name="version"
                  className="studio-input"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  list="pp-versiones"
                  required
                  maxLength={60}
                  placeholder="2026-v1"
                />
                <datalist id="pp-versiones">
                  {versiones.map((v) => (
                    <option key={v.version} value={v.version} />
                  ))}
                </datalist>
              </div>
              <div style={{ display: "grid", gap: 4 }}>
                <label className="studio-label" htmlFor="pp-responsable">Responsable</label>
                <input
                  id="pp-responsable"
                  name="responsable"
                  className="studio-input"
                  value={responsable}
                  onChange={(e) => setResponsable(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="Nombre del responsable"
                />
              </div>
              <div style={{ display: "grid", gap: 4 }}>
                <label className="studio-label" htmlFor="pp-mes">Mes</label>
                <DateField
                  id="pp-mes"
                  name="mes"
                  mode="month"
                  value={mes}
                  onChange={setMes}
                  required
                  aria-label="Mes del presupuesto"
                />
              </div>
              <div style={{ display: "grid", gap: 4 }}>
                <label className="studio-label" htmlFor="pp-cuenta">Cuenta de resultado</label>
                <select
                  id="pp-cuenta"
                  name="cuenta"
                  className="studio-input"
                  value={cuenta}
                  onChange={(e) => setCuenta(e.target.value)}
                  required
                >
                  {cuentas.length === 0 && <option value="">Sin cuentas postables de resultado</option>}
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--s-3)" }}>
                <div style={{ display: "grid", gap: 4 }}>
                  <label className="studio-label" htmlFor="pp-monto">Monto</label>
                  <NumericInput
                    id="pp-monto"
                    name="monto"
                    type="decimal"
                    modo="dinero"
                    value={monto}
                    onChange={setMonto}
                    required
                    min={0}
                    aria-label="Monto del presupuesto"
                  />
                </div>
                <div style={{ display: "grid", gap: 4 }}>
                  <label className="studio-label" htmlFor="pp-moneda">Moneda</label>
                  <select
                    id="pp-moneda"
                    name="moneda"
                    className="studio-input"
                    value={moneda}
                    onChange={(e) => {
                      const m = e.target.value as MonedaReporte;
                      setMoneda(m);
                      if (m === "USD") setTasa(null);
                    }}
                  >
                    {MONEDAS_REPORTE.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              {moneda !== "USD" && (
                <div style={{ display: "grid", gap: 4 }}>
                  <label className="studio-label" htmlFor="pp-tasa">
                    Tasa explícita ({moneda} / USD)
                  </label>
                  <NumericInput
                    id="pp-tasa"
                    name="tasa"
                    type="decimal"
                    modo="tasa"
                    value={tasa}
                    onChange={setTasa}
                    required
                    min={0}
                    aria-label={`Tasa explícita ${moneda} por USD`}
                  />
                </div>
              )}
              {moneda === "USD" && <input type="hidden" name="tasa" value="" />}
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="submit"
                  className="studio-btn studio-btn-primary studio-btn-sm"
                  disabled={migracionPendiente || guardando || cuentas.length === 0}
                >
                  {guardando ? "Guardando…" : "Guardar línea"}
                </button>
              </div>
            </fieldset>
          </form>
          {guardarState.error && (
            <div style={{ marginTop: "var(--s-3)" }}>
              <Aviso tono="error" titulo="No se guardó">{guardarState.error}</Aviso>
            </div>
          )}
          {guardarState.ok && guardarState.mensaje && (
            <div style={{ marginTop: "var(--s-3)" }}>
              <Aviso tono="exito" titulo="Presupuesto guardado" compacto>{guardarState.mensaje}</Aviso>
            </div>
          )}
        </section>

        <section
          aria-label="Importación CSV de presupuesto"
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            background: "var(--bg-surface)",
            padding: "var(--s-4)",
          }}
        >
          <h2 style={{ margin: "0 0 var(--s-3)", font: "900 18px/1.2 var(--f-display)" }}>
            Importar CSV
          </h2>
          <p style={{ margin: "0 0 var(--s-3)", color: "var(--ink-soft)", fontSize: 13 }}>
            Encabezado: <code>cuenta,mes,monto,moneda,tasa,responsable,version</code>.
            La cuenta es el código del plan (hoja de resultado), el mes va en
            <code> AAAA-MM</code>, la tasa queda vacía en USD y es obligatoria en VES/CNY.
            Si hay errores no se guarda ninguna línea.
          </p>
          <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap", marginBottom: "var(--s-3)" }}>
            <ActionButton
              variant="ghost"
              size="sm"
              idleLabel="Descargar plantilla CSV"
              idleIcon={Icon.download(14)}
              successLabel="Descargada"
              successIcon={Icon.check(14)}
              onAction={async () => {
                downloadTextFile("plantilla-presupuesto.csv", plantillaCsvPresupuesto());
              }}
            />
          </div>
          <form action={importAction} style={{ display: "grid", gap: "var(--s-3)" }}>
            <fieldset disabled={migracionPendiente || importando} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: "var(--s-3)" }}>
              <div style={{ display: "grid", gap: 4 }}>
                <label className="studio-label" htmlFor="pp-csv">Contenido CSV</label>
                <textarea
                  id="pp-csv"
                  name="csv"
                  className="studio-input studio-input-mono"
                  value={csv}
                  onChange={(e) => setCsv(e.target.value)}
                  rows={8}
                  required
                  placeholder={"cuenta,mes,monto,moneda,tasa,responsable,version\n6.1.1,2026-01,1200.00,USD,,Ana Contadora,2026-v1"}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="submit"
                  className="studio-btn studio-btn-primary studio-btn-sm"
                  disabled={migracionPendiente || importando || !csv.trim()}
                >
                  {importando ? "Importando…" : "Importar presupuesto"}
                </button>
              </div>
            </fieldset>
          </form>
          {importState.error && (
            <div style={{ marginTop: "var(--s-3)", display: "grid", gap: "var(--s-2)" }}>
              <Aviso tono="error" titulo="No se importó">{importState.error}</Aviso>
              {importState.erroresCsv && importState.erroresCsv.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-soft)", fontSize: 12.5 }}>
                  {importState.erroresCsv.map((e) => (
                    <li key={`${e.linea}-${e.mensaje}`}>Línea {e.linea}: {e.mensaje}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {importState.ok && importState.mensaje && (
            <div style={{ marginTop: "var(--s-3)" }}>
              <Aviso tono="exito" titulo="Presupuesto importado" compacto>{importState.mensaje}</Aviso>
            </div>
          )}
        </section>
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <div style={{ display: "flex", gap: "var(--s-3)", alignItems: "flex-end", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
            Líneas cargadas
          </h2>
          <div style={{ display: "grid", gap: 4, minWidth: 220 }}>
            <label className="studio-label" htmlFor="pp-version-tabla">Versión</label>
            <select
              id="pp-version-tabla"
              className="studio-input"
              value={versionTabla}
              onChange={(e) => setVersionTabla(e.target.value)}
            >
              {versiones.length === 0 && <option value={versionTabla}>Sin versiones</option>}
              {versiones.map((v) => (
                <option key={v.version} value={v.version}>
                  {v.version} · {v.responsable} · {v.lineas} línea(s)
                </option>
              ))}
            </select>
          </div>
        </div>
        {mensajeBorrar && <Aviso tono="exito" compacto>{mensajeBorrar}</Aviso>}
        {errorBorrar && <Aviso tono="error" compacto>{errorBorrar}</Aviso>}
        {lineasVersion.length === 0 ? (
          <p style={{ color: "var(--ink-soft)", margin: 0 }}>
            No hay líneas de presupuesto para la versión seleccionada.
          </p>
        ) : (
          <div role="region" aria-label="Líneas de presupuesto cargadas" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Líneas guardadas de la versión {versionTabla} ({lineasVersion.length}). El monto se muestra en su moneda original.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Mes</th>
                  <th scope="col">Cuenta</th>
                  <th scope="col" style={{ textAlign: "right" }}>Monto</th>
                  <th scope="col">Moneda</th>
                  <th scope="col" style={{ textAlign: "right" }}>Tasa</th>
                  <th scope="col">Responsable</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>
              <tbody>
                {lineasVersion.map((l) => {
                  const cuentaInfo = cuentas.find((c) => c.id === l.accountId);
                  const m = (l.currency === "VES" || l.currency === "CNY" || l.currency === "USD"
                    ? l.currency
                    : "USD") as MonedaReporte;
                  const simbolo = m === "VES" ? "Bs." : m === "CNY" ? "¥" : "$";
                  return (
                    <tr key={`${l.version}|${l.accountId}|${l.periodMonth}`}>
                      <td style={{ whiteSpace: "nowrap" }}>{etiquetaMesCorta(l.periodMonth)}</td>
                      <td>
                        {cuentaInfo ? `${cuentaInfo.code} · ${cuentaInfo.name}` : l.accountId}
                      </td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        {fmtMonto(l.amount, { simbolo })}
                      </td>
                      <td>{l.currency}</td>
                      <td style={{ textAlign: "right" }}>{l.fxRate ?? "—"}</td>
                      <td>{l.responsible}</td>
                      <td>
                        <button
                          type="button"
                          className="studio-btn studio-btn-ghost studio-btn-xs"
                          onClick={() => {
                            setErrorBorrar(null);
                            setMensajeBorrar(null);
                            setPorBorrar(l);
                          }}
                        >
                          Borrar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={porBorrar !== null}
        danger
        title="Borrar línea de presupuesto"
        message={
          porBorrar
            ? `Se borrará el presupuesto de ${codigoPorCuenta.get(porBorrar.accountId) ?? porBorrar.accountId} para ${porBorrar.periodMonth.slice(0, 7)} de la versión ${porBorrar.version}.`
            : ""
        }
        confirmLabel="Borrar línea"
        pending={borrando}
        error={errorBorrar ?? undefined}
        onCancel={() => setPorBorrar(null)}
        onConfirm={() => {
          void confirmarBorrado();
        }}
      />
    </div>
  );
}
