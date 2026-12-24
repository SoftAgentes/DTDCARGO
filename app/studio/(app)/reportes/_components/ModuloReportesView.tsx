"use client";

/**
 * SDD-0736 / SDD-0748 · Vista de la categoría «Módulo Reportes» en la central.
 * Registra los reportes disponibles de la Fase 1 (P&L por contenedor y Aging)
 * y de la Fase 2A (estado de resultados, balance general y balance de
 * comprobación) y enlaza a sus páginas propias con filtros y drill-down.
 */

import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import {
  REPORTES_CONTABLES,
  type ReporteContableItem,
} from "@/lib/studio/reports/contables/registry";

const REP_A_ID: Record<string, ReporteContableItem["id"]> = {
  "pl-contenedor": "pl-contenedor",
  aging: "aging",
  "aging-cxc": "aging-cxc",
  "aging-cxp": "aging-cxp",
  "saldos-cliente": "saldos-cliente",
  "saldos-proveedor": "saldos-proveedor",
  "estado-resultados": "pl",
  "balance-general": "balance",
  "balance-comprobacion": "comprobacion",
  "posicion-iva": "posicion-iva",
  "facturado-contra-cobrado": "facturado-contra-cobrado",
  "ventas-cliente": "ventas-cliente",
  "ingresos-cliente": "ingresos-cliente",
  "ventas-producto": "ventas-producto",
  "gastos-proveedor": "gastos-proveedor",
  "gastos-cuenta": "gastos-cuenta",
  "libro-mayor": "libro-mayor",
  "libro-diario": "diario",
  "flujo-caja": "flujo-caja",
  "estado-flujos-efectivo": "estado-flujos-efectivo",
  "conciliacion-bancaria": "conciliacion-bancaria",
  "presupuesto-vs-real": "presupuesto-vs-real",
  "compras-proveedor": "compras-proveedor",
  "compras-producto": "compras-producto",
};

const TEXTO_BOTON: Partial<Record<ReporteContableItem["id"], string>> = {
  "pl-contenedor": "Abrir P&L por contenedor →",
  aging: "Abrir aging detallado →",
  "saldos-cliente": "Abrir saldos por cliente →",
  "saldos-proveedor": "Abrir saldos por proveedor →",
  "aging-cxc": "Abrir Aging CxC →",
  "aging-cxp": "Abrir Aging CxP →",
  pl: "Abrir estado de resultados →",
  balance: "Abrir balance general →",
  comprobacion: "Abrir balance de comprobación →",
  "posicion-iva": "Abrir Posición IVA →",
  "facturado-contra-cobrado": "Abrir facturado contra cobrado →",
  "ventas-cliente": "Abrir ventas por cliente →",
  "ingresos-cliente": "Abrir ingresos por cliente →",
  "ventas-producto": "Abrir ventas por producto →",
  "gastos-proveedor": "Abrir gastos por proveedor →",
  "gastos-cuenta": "Abrir gastos por cuenta →",
  "libro-mayor": "Abrir libro mayor →",
  diario: "Abrir libro diario →",
  "flujo-caja": "Abrir flujo de caja directo →",
  "estado-flujos-efectivo": "Abrir estado de flujos de efectivo →",
  "conciliacion-bancaria": "Abrir conciliación bancaria →",
  "presupuesto-vs-real": "Abrir presupuesto vs real →",
  "compras-proveedor": "Abrir compras por proveedor →",
  "compras-producto": "Abrir compras por producto →",
};

function Tarjeta({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        padding: "18px 20px",
      }}
    >
      <div
        style={{
          font: "700 10px/1 var(--f-sans)",
          color: "var(--ink-soft)",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
        }}
      >
        {eyebrow}
      </div>
      <div
        style={{
          font: "900 16px/1.1 var(--f-display)",
          color: "var(--ink)",
          margin: "6px 0 16px",
        }}
      >
        {title}
      </div>
      {children}
    </div>
  );
}

export function ModuloReportesView({ rep }: { rep: string }) {
  const idActivo = REP_A_ID[rep] ?? (rep as ReporteContableItem["id"]);
  const activo = REPORTES_CONTABLES.find((r) => r.id === idActivo && r.estado === "disponible");
  const planificados = REPORTES_CONTABLES.filter((r) => r.estado === "planificado");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)" }}>
      <Aviso tono="info" compacto>
        Módulo Reportes · Fases 1, 2A, 2B, 3A, 3B inicial, 3C y 4: P&amp;L por
        contenedor, Aging CxC/CxP, saldos por cliente y por proveedor derivados
        del Aging, estados financieros base, Posición IVA y Facturado contra
        cobrado (unificados desde la central y Contabilidad), reportes de ventas
        y gastos (ventas por cliente, ingresos por cliente, ventas por producto/servicio,
        gastos por proveedor y por cuenta/categoría), libros contables (libro mayor
        por cuenta y libro diario / lista de transacciones), flujo de caja directo de
        cuentas de efectivo, estado de flujos de efectivo de 3 secciones (operación,
        inversión y financiamiento), presupuesto vs real por cuenta y mes y compras
        por proveedor y por producto (OC, CxP, pagos y gastos conciliados), con
        comparativos, drill-down a documento, asiento y cuenta. Exporta CSV y PDF
        con marca y filtros aplicados.
      </Aviso>
      <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12.5px/1.45 var(--f-sans)" }}>
        ¿Necesitas cargar o importar el presupuesto?{" "}
        <Link href="/studio/reportes/presupuesto" style={{ color: "var(--accion-text)", fontWeight: 600 }}>
          Ir a captura e importación de presupuesto →
        </Link>
      </p>
      {activo && (
        <Tarjeta
          eyebrow={`${activo.categoria} · Fase ${activo.fase}`}
          title={activo.titulo}
        >
          <p style={{ margin: "0 0 var(--s-3)", color: "var(--ink-soft)", maxWidth: "72ch" }}>
            {activo.descripcion}
          </p>
          <Link
            href={activo.href ?? "/studio/reportes"}
            className="studio-btn studio-btn-primary studio-btn-sm"
          >
            {TEXTO_BOTON[activo.id] ?? "Abrir reporte →"}
          </Link>
        </Tarjeta>
      )}
      <Tarjeta eyebrow="Filtros y exportación" title="Cómo leer estos reportes">
        <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-soft)", lineHeight: 1.6 }}>
          <li>Período o corte con comparación contra el período/corte anterior (variación en monto y %; sin % si la base es 0).</li>
          <li>Moneda USD canónica; VES/CNY solo con tasa explícita mayor que 0.</li>
          <li>Excluyen borradores, anulados y borrados, respetan RLS y el permiso de Reportes (solo quien ya ve dinero).</li>
          <li>Estado de resultados muestra aparte la cifra oficial de ingreso (el mismo bloque «Ingreso del período» de Contabilidad) y su control contra la cuenta 4.5.</li>
          <li>El balance general presenta el resultado acumulado sin cierre contra la cuenta 3.4; Estado de resultados, Balance general y Balance de comprobación enlazan entre sí conservando el período o corte.</li>
          <li>Posición IVA reutiliza la clasificación fiscal publicada: ventas emitidas del rango, compras por fecha de emisión, sin discriminar IVA en compras en V1 y sin normalizar monedas (avisa si mezcla).</li>
          <li>Facturado contra cobrado compara facturado con IVA contra cobrado en USD, con saldos vivos por cobrar y vencido; no es un estado de flujos de efectivo.</li>
          <li>Las URLs antiguas de la central «Contables &amp; financieros» y de Contabilidad › Reportes redirigen aquí conservando el período/corte.</li>
          <li>Ventas por cliente e ingresos usan base sin IVA e IVA informativo; los gastos separan causado (CxP), pagado y directo sin contar dos veces un gasto vinculado a CxP.</li>
          <li>Aging CxC y Aging CxP tienen entradas propias que abren el mismo cálculo del Aging detallado por lado.</li>
          <li>Saldos por cliente y por proveedor derivan del Aging a una fecha de corte con comparativo contra el corte anterior, clientes fusionados resueltos, documentos sin tasa aparte y drill-down a documento y asiento; no recalculan el motor del Aging.</li>
          <li>El libro mayor muestra saldo inicial, movimientos con saldo corrido y saldo final por cuenta (incluye subcuentas por código); el libro diario lista los asientos asentados y vivos con filtros de cuenta y origen, totales de debe y haber y todas las líneas en CSV/PDF.</li>
          <li>El flujo de caja directo de cuentas de efectivo (cuentas postables con qbo_type Bank o código 1.1.1.*) muestra saldo inicial, entradas y salidas por cuenta, categoría y contraparte, transferencias internas neteadas, saldo final y conciliación del cambio neto contra la diferencia de saldos del Balance; no cubre conciliación bancaria.</li>
          <li>El estado de flujos de efectivo (3 secciones) clasifica cada movimiento de efectivo por su cuenta contraparte: operación (resultado, activo corriente y pasivo corriente operativo, incluidas comisiones bancarias), inversión (activo fijo 1.2.* / Fixed Assets) y financiamiento (patrimonio PT y pasivo no corriente o préstamos 2.2.* / Long Term Liabilities). Las partidas sin contraparte o con cuenta sin regla se muestran en «Partidas no clasificadas»; la suma de las tres secciones se concilia contra el cambio neto de efectivo y contra la diferencia de saldos de efectivo del Balance.</li>
          <li>El reporte de conciliación bancaria agrupa los movimientos del extracto por cuenta y período (conciliados = matched + manual, pendientes = pending, ignorados = ignored), muestra la diferencia contra el extracto en voz alta (cierre declarado − saldo conciliado) y la tira de saldos, compara contra el período anterior y enlaza al movimiento en Contabilidad › Conciliación y al asiento. No modifica las reglas de conciliación existentes.</li>
          <li>Compras por proveedor y por producto separan ordenado (OC), causado (CxP), pagado, pendiente y gasto directo. Una CxP vinculada a una OC se atribuye al proveedor y a los productos de esa orden sin sumar dos veces el mismo costo; lo ordenado es compromiso y no se suma al costo.</li>
        </ul>
      </Tarjeta>
      {planificados.length > 0 && (
        <Tarjeta eyebrow="Hoja de ruta" title="Fases siguientes del módulo">
          <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: "var(--s-2)" }}>
            {planificados.map((r) => (
              <li key={r.id} style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
                <Badge tone="neutral" size="xs">Fase {r.fase}</Badge>
                <strong>{r.titulo}</strong>
                <span style={{ color: "var(--ink-soft)" }}>{r.descripcion}</span>
                <Badge tone="neutral" size="xs">Próximamente</Badge>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  );
}
