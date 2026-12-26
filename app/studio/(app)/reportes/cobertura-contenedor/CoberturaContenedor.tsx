"use client";
import { useState } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { COBERTURAS, COBERTURA_LABEL, ORIGEN_LABEL, filtrarCobertura, resumirCobertura, siguientePasoCobertura, cotejarPadron, type FiltrosCobertura } from "@/lib/studio/reports/container-coverage";
import type { ConsultaCobertura } from "@/lib/studio/reports/container-coverage-queries";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";

const MARCAS = { con_marca: "Con marca", provisional: "Provisional", sin_marca: "Sin marca" };
export function CoberturaContenedor({ datos, puedeEmbarques }: { datos: ConsultaCobertura; puedeEmbarques: boolean }) {
  const [filtros, setFiltros] = useState<FiltrosCobertura>({});
  const [error, setError] = useState<string | null>(null);
  const [padronTexto, setPadronTexto] = useState("");
  const [padron, setPadron] = useState<ReturnType<typeof cotejarPadron> | null>(null);
  const [padronError, setPadronError] = useState<string | null>(null);
  const filas = filtrarCobertura(padron?.filas ?? datos.filas, filtros);
  const resumen = resumirCobertura(filas);
  const clientes = [...new Map(datos.filas.filter((f) => f.marca === "con_marca" && f.markbox).map((f) => [f.markbox!, `${f.client ?? "Sin nombre visible"} · ${f.markbox}`])).entries()].sort(([a], [b]) => a.localeCompare(b));
  const campo = (label: string, key: keyof FiltrosCobertura, opciones: Record<string, string>) => <label style={{ display: "grid", gap: "var(--s-1)" }}>
    {label}<select className="studio-input" value={filtros[key] ?? ""} onChange={(e) => setFiltros({ ...filtros, [key]: e.target.value })}>
      <option value="">Todos</option>{Object.entries(opciones).map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
    </select></label>;
  async function descargar() {
    setError(null);
    const { exportContainerReportXlsx } = await import("@/lib/studio/reports/container-report-xlsx");
    const generadoEn = datos.extraidoEn;
    const contenido = await exportContainerReportXlsx({
      fechaCorte: fechaCaracas(new Date(generadoEn)), generadoEn,
      resumen: { columns: [{ key: "estado", label: "Cobertura", type: "text" }, { key: "cantidad", label: "Embarques", type: "number" }],
        rows: COBERTURAS.map((c) => ({ estado: COBERTURA_LABEL[c], cantidad: resumen[c] })), totals: { estado: "Total filtrado", cantidad: resumen.total } },
      detalle: { columns: [{ key: "id", label: "ID embarque", type: "text" }, { key: "embarque", label: "Embarque", type: "text" },
        { key: "marca", label: "Shipping Mark", type: "text" }, { key: "cliente", label: "Cliente", type: "text" },
        { key: "origen", label: "Origen", type: "text" }, { key: "tipoMarca", label: "Estado de marca", type: "text" },
        { key: "cobertura", label: "Cobertura", type: "text" }, { key: "documentos", label: "Documentos", type: "text" }, { key: "siguiente", label: "Siguiente paso", type: "text" }],
        rows: filas.map((f) => ({ id: f.shipmentId, embarque: f.shipmentCode, marca: f.markbox, cliente: f.client,
          origen: ORIGEN_LABEL[f.origen], tipoMarca: MARCAS[f.marca], cobertura: COBERTURA_LABEL[f.cobertura], documentos: f.documentos.map((d) => `${d.code} (${d.status})`).join("; "), siguiente: siguientePasoCobertura(f) })) },
      filtros: [{ label: "Contenedor", value: `${datos.seleccionado?.nombre ?? ""}${datos.seleccionado?.container_no ? ` · ${datos.seleccionado.container_no}` : ""}` },
        ...Object.entries(filtros).map(([label, value]) => ({ label, value: value || "Todos" }))],
      criterios: [{ label: "Unidad", value: "Una fila por embarque" }, { label: "Período efectivo", value: "Estado actual al extraer; no es un corte histórico reproducible" },
        { label: "Padrón", value: padron ? "Aportado manualmente por quien consulta; cotejo local sin certificación documental" : "No disponible; origen sin cotejar" },
        ...(padron ? [{ label: "Originales esperados", value: String(padron.esperados) }, { label: "Originales ausentes del conjunto observado", value: String(padron.ausentes) }, { label: "Originales cubiertos documentalmente", value: padron.cubiertos === null ? "No verificable" : String(padron.cubiertos) }, { label: "Adicionales observados", value: String(padron.adicionales) }] : []),
        { label: "Cobertura", value: "Vínculo directo, líneas por código y vínculo canónico de lote; deduplicados por documento. Anulados y borrados excluidos." },
        { label: "Provisional", value: "Shipping Mark DTD-0000. Con marca no verifica que la asignación sea correcta. Provisionales es un contador transversal." }],
      advertencias: datos.advertencias,
    });
    const url = URL.createObjectURL(new Blob([new Uint8Array(contenido)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a"); a.href = url; a.download = `cobertura-contenedor-${fechaCaracas(new Date(generadoEn))}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <form action="/studio/reportes/cobertura-contenedor" style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: "var(--s-3)" }}>
      <label style={{ display: "grid", gap: "var(--s-1)", flex: "1 1 16rem" }}>Contenedor
        <select className="studio-input" name="contenedor" defaultValue={datos.seleccionado?.id ?? ""} required>
          <option value="">Selecciona un contenedor</option>
          {datos.contenedores.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.container_no ? ` · ${c.container_no}` : ""}</option>)}
        </select>
      </label><button type="submit" className="studio-btn studio-btn-primary">Consultar contenedor</button>
    </form>
    {datos.advertencias.map((aviso) => <Aviso key={aviso} tono="atencion">{aviso}</Aviso>)}
    {!datos.seleccionado ? <EmptyState title="Selecciona el contenedor que quieres consultar" description="Los clientes y los estados se filtran después de elegir un contenedor de tu empresa." /> : <>
      <details><summary>Cotejar con un padrón de códigos aportado por ti</summary>
        <p>Solo códigos, uno por línea. Este cotejo se hace en tu navegador, sin guardarlos ni enviarlos al servidor. No certifica el documento de origen. Cambiar de contenedor lo retira.</p>
        <label style={{ display: "grid", gap: "var(--s-2)" }}>Códigos originales del contenedor
          <textarea className="studio-input" rows={5} maxLength={250000} value={padronTexto} onChange={(e) => setPadronTexto(e.target.value)} />
        </label>
        <button type="button" className="studio-btn studio-btn-ghost" disabled={!datos.completo} onClick={() => {
          try { setPadron(cotejarPadron(datos.filas, padronTexto, datos.documentosCompletos)); setPadronError(null); setFiltros({}); }
          catch (e) { setPadronError(e instanceof Error ? e.message : "Revisa los códigos del padrón."); }
        }}>Aplicar padrón</button>
        <button type="button" className="studio-btn studio-btn-ghost" onClick={() => { setPadron(null); setPadronTexto(""); setPadronError(null); setFiltros({}); }}>Retirar padrón</button>
        {!datos.completo && <p>Completa la lectura del contenedor antes de cotejar el padrón.</p>}
        {padronError && <Aviso tono="error">{padronError}</Aviso>}
      </details>
      {padron && <Aviso tono="info">Padrón manual de quien consulta: {padron.esperados} originales esperados · {padron.cubiertos ?? "No verificable:"} originales cubiertos documentalmente · {padron.ausentes} originales ausentes del conjunto observado · {padron.adicionales} adicionales observados. Sin certificación documental; no se inventan filas para los ausentes.</Aviso>}
      <p>Extraído: {new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Caracas" }).format(new Date(datos.extraidoEn))} (Caracas). Estado actual; no es un corte histórico.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-3)" }}>
        {campo("Grupo de origen", "origen", ORIGEN_LABEL)}{campo("Cobertura", "cobertura", COBERTURA_LABEL)}
        {campo("Estado de marca", "marca", MARCAS)}{campo("Cliente (nombre y Shipping Mark)", "cliente", Object.fromEntries(clientes))}
        <button className="studio-btn studio-btn-ghost" onClick={() => setFiltros({})}>Limpiar filtros</button>
      </div>
      <p role="status">{resumen.total} de {datos.filas.length} embarques observados · {resumen.provisionales} provisionales dentro del resultado. Este contador se cruza con la cobertura; no se suma. Con marca no confirma que la asignación sea correcta.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))", gap: "var(--s-3)" }}>
        {COBERTURAS.map((c) => <KpiCard key={c} value={String(resumen[c])} label={COBERTURA_LABEL[c]} sub={datos.completo && datos.documentosCompletos ? "Resultado filtrado" : "Parte observada; sin total concluyente"} />)}
      </div>
      <ActionButton idleLabel="Descargar Excel filtrado" loadingLabel="Preparando Excel…" successLabel={null} onAction={descargar} onError={() => setError("No se pudo generar el Excel. Conservamos los filtros; vuelve a intentarlo.")} />
      {error && <Aviso tono="error">{error}</Aviso>}
      {filas.length === 0 ? <EmptyState title={datos.filas.length ? "Sin coincidencias para estos filtros" : datos.completo ? "Sin embarques elegibles observados" : "Sin filas en la lectura incompleta"} description="Una lectura incompleta no permite concluir que no existan embarques pendientes." /> :
        <div role="region" aria-label="Detalle de cobertura por embarque" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}><caption>{resumen.total} embarques · mismo conjunto del resumen y Excel</caption>
            <thead><tr>{["Embarque", "Shipping Mark", "Cliente", "Origen", "Estado de marca", "Cobertura", "Documentos", "Siguiente paso"].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{filas.map((f) => <tr key={f.shipmentId}>
              <td>{puedeEmbarques ? <Link href={`/studio/tracking/${encodeURIComponent(f.shipmentId)}`}>{f.shipmentCode}</Link> : f.shipmentCode}</td>
              <td>{f.markbox ?? "Sin marca"}</td><td>{f.client ?? "Sin cliente identificado"}</td><td>{ORIGEN_LABEL[f.origen]}</td><td>{MARCAS[f.marca]}</td><td>{COBERTURA_LABEL[f.cobertura]}</td>
              <td>{f.documentos.length ? f.documentos.map((d) => <span key={d.id} style={{ display: "block" }}><Link href={`/studio/facturacion/${encodeURIComponent(d.code)}`}>{d.code}</Link> ({d.status})</span>) : "—"}</td>
              <td>{siguientePasoCobertura(f)}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      <Link className="studio-btn studio-btn-ghost" href="/studio/reportes/embarques-sin-facturar">Revisar recepciones y tarifa congelada</Link>
    </>}
  </>;
}
