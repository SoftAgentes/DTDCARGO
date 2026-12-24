/**
 * SDD-0736 · Registro de reportes contables del módulo.
 *
 * La Fase 1 publica P&L por contenedor y Aging CxC/CxP con drill-down. La
 * Fase 2A (SDD-0748) publica estado de resultados del período, balance general
 * y balance de comprobación. Las fases siguientes (libro mayor y diario)
 * reutilizan el mismo motor puro (`types.ts` / `estados.ts`), las consultas
 * (`queries.ts`), las exportaciones (`export.ts`) y el PDF genérico
 * (`lib/studio/pdf`).
 */

export type ReporteContableItem = {
  id:
    | "pl-contenedor"
    | "aging"
    | "aging-cxc"
    | "aging-cxp"
    | "saldos-cliente"
    | "saldos-proveedor"
    | "pl"
    | "balance"
    | "comprobacion"
    | "posicion-iva"
    | "facturado-contra-cobrado"
    | "ventas-cliente"
    | "ingresos-cliente"
    | "ventas-producto"
    | "gastos-proveedor"
    | "gastos-cuenta"
    | "libro-mayor"
    | "diario"
    | "flujo-caja"
    | "estado-flujos-efectivo"
    | "conciliacion-bancaria"
    | "presupuesto-vs-real"
    | "compras-proveedor"
    | "compras-producto";
  titulo: string;
  descripcion: string;
  categoria:
    | "Contabilidad operativa"
    | "Estados financieros"
    | "Ventas y clientes"
    | "Compras y gastos"
    | "Libros contables"
    | "Tesorería";
  fase: 1 | 2 | 3 | 4;
  estado: "disponible" | "planificado";
  href?: string;
};

export const REPORTES_CONTABLES: readonly ReporteContableItem[] = [
  {
    id: "pl-contenedor",
    titulo: "P&L por contenedor",
    descripcion:
      "Ingresos sin IVA, costos sin doble conteo, utilidad y margen por contenedor; gasto externo mensual aparte.",
    categoria: "Contabilidad operativa",
    fase: 1,
    estado: "disponible",
    href: "/studio/reportes/pl-contenedor",
  },
  {
    id: "aging",
    titulo: "Aging CxC / CxP detallado",
    descripcion:
      "Resumen y detalle por cliente y proveedor con tramos, pagos, asiento y documento origen.",
    categoria: "Contabilidad operativa",
    fase: 1,
    estado: "disponible",
    href: "/studio/reportes/aging",
  },
  {
    id: "aging-cxc",
    titulo: "Aging CxC (cuentas por cobrar)",
    descripcion:
      "Entrada propia del lado por cobrar: mismo cálculo del Aging detallado, solo navegación y exportación CxC.",
    categoria: "Contabilidad operativa",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/aging?lado=cxc",
  },
  {
    id: "aging-cxp",
    titulo: "Aging CxP (cuentas por pagar)",
    descripcion:
      "Entrada propia del lado por pagar: mismo cálculo del Aging detallado, solo navegación y exportación CxP.",
    categoria: "Contabilidad operativa",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/aging?lado=cxp",
  },
  {
    id: "saldos-cliente",
    titulo: "Saldos por cliente",
    descripcion:
      "Saldo por cobrar a una fecha de corte derivado del Aging CxC, con comparativo contra el corte anterior, clientes fusionados resueltos, documentos sin tasa aparte y drill-down a documento y asiento.",
    categoria: "Contabilidad operativa",
    fase: 4,
    estado: "disponible",
    href: "/studio/reportes/saldos-cliente",
  },
  {
    id: "saldos-proveedor",
    titulo: "Saldos por proveedor",
    descripcion:
      "Saldo por pagar a una fecha de corte derivado del Aging CxP, con comparativo contra el corte anterior, documentos sin tasa aparte y drill-down a documento y asiento.",
    categoria: "Contabilidad operativa",
    fase: 4,
    estado: "disponible",
    href: "/studio/reportes/saldos-proveedor",
  },
  {
    id: "pl",
    titulo: "Estado de resultados (P&L) del período",
    descripcion:
      "Detalle por cuenta con jerarquía, ingreso oficial contra 4.5, comparación y drill-down al mayor.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/estado-resultados",
  },
  {
    id: "balance",
    titulo: "Balance general a una fecha",
    descripcion:
      "Activo, pasivo, patrimonio y resultado acumulado con verificación, comparación y detalle por cuenta.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/balance-general",
  },
  {
    id: "comprobacion",
    titulo: "Balance de comprobación al corte",
    descripcion:
      "Debe, haber y saldos por cuenta con cuadre, comparativo opcional y enlace al diario CSV.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/balance-comprobacion",
  },
  {
    id: "posicion-iva",
    titulo: "Posición IVA",
    descripcion:
      "Débito fiscal de ventas y crédito fiscal de compras del período, cuota tributaria, bases y aviso de mezcla de monedas; sin normalizar monedas (V1) y con retenciones en 0.",
    categoria: "Contabilidad operativa",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/posicion-iva",
  },
  {
    id: "facturado-contra-cobrado",
    titulo: "Facturado contra cobrado",
    descripcion:
      "Serie mensual de facturado con IVA contra cobrado normalizados a USD, saldos vivos por cobrar y vencido y documentos sin tasa aparte; no es un estado de flujos de efectivo.",
    categoria: "Contabilidad operativa",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/facturado-contra-cobrado",
  },
  {
    id: "ventas-cliente",
    titulo: "Ventas por cliente",
    descripcion:
      "Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar; comparativo, clientes fusionados y drill-down a factura y recibo.",
    categoria: "Ventas y clientes",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/ventas-cliente",
  },
  {
    id: "ingresos-cliente",
    titulo: "Ingresos por cliente",
    descripcion:
      "Base sin IVA por cliente conciliada contra el ingreso del P&L, con «Sin cliente / no atribuible».",
    categoria: "Ventas y clientes",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/ingresos-cliente",
  },
  {
    id: "ventas-producto",
    titulo: "Ventas por producto / servicio",
    descripcion:
      "Agrupación por ítem de catálogo, «Sin ítem / descripción libre» y descuentos separados; reconciliación con base_amount.",
    categoria: "Ventas y clientes",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/ventas-producto",
  },
  {
    id: "gastos-proveedor",
    titulo: "Gastos por proveedor",
    descripcion:
      "Causado (CxP), pagado (pagos) y gasto directo separados; deduplicación gasto–CxP y drill-down a documento.",
    categoria: "Compras y gastos",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/gastos-proveedor",
  },
  {
    id: "gastos-cuenta",
    titulo: "Gastos por cuenta / categoría",
    descripcion:
      "Gastos por cuenta con jerarquía, respaldo por categoría y la misma deduplicación gasto–CxP.",
    categoria: "Compras y gastos",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/gastos-cuenta",
  },
  {
    id: "libro-mayor",
    titulo: "Libro mayor por cuenta",
    descripcion:
      "Saldo inicial, movimientos del rango con saldo corrido, saldo final y enlaces al asiento y al documento origen.",
    categoria: "Libros contables",
    fase: 3,
    estado: "disponible",
    href: "/studio/reportes/libro-mayor",
  },
  {
    id: "diario",
    titulo: "Libro diario / lista de transacciones",
    descripcion:
      "Asientos asentados y vivos con sus líneas, filtros de fecha, cuenta y origen, totales de debe y haber y exportación con marca.",
    categoria: "Libros contables",
    fase: 3,
    estado: "disponible",
    href: "/studio/reportes/libro-diario",
  },
  {
    id: "flujo-caja",
    titulo: "Flujo de caja directo (cuentas de efectivo)",
    descripcion:
      "Saldo inicial, entradas y salidas por cuenta, categoría y contraparte, transferencias internas neteadas, saldo final y conciliación del cambio neto contra el Balance; comparativo, CSV/PDF y drill-down a asiento y documento.",
    categoria: "Tesorería",
    fase: 3,
    estado: "disponible",
    href: "/studio/reportes/flujo-caja",
  },
  {
    id: "estado-flujos-efectivo",
    titulo: "Estado de flujos de efectivo (3 secciones)",
    descripcion:
      "Operación, inversión y financiamiento clasificados por cuenta contraparte sobre el flujo directo; partidas no clasificadas visibles, suma de secciones conciliada contra el cambio neto y el Balance, transferencias internas neteadas, comparativo, CSV/PDF y drill-down.",
    categoria: "Tesorería",
    fase: 3,
    estado: "disponible",
    href: "/studio/reportes/estado-flujos-efectivo",
  },
  {
    id: "conciliacion-bancaria",
    titulo: "Reporte de conciliación bancaria",
    descripcion:
      "Movimientos conciliados, pendientes e ignorados por cuenta y período con la diferencia contra el extracto en voz alta, comparativo, CSV/PDF y drill-down al movimiento y al asiento.",
    categoria: "Tesorería",
    fase: 4,
    estado: "disponible",
    href: "/studio/reportes/conciliacion-bancaria",
  },
  {
    id: "presupuesto-vs-real",
    titulo: "Presupuesto vs real",
    descripcion:
      "Presupuesto por cuenta y mes contra el real del P&L por cuenta: variación en monto y porcentaje, % de cumplimiento, comparativo contra el período anterior, filtros de período, cuenta y moneda, CSV/PDF y drill-down a la cuenta; sin presupuesto muestra estado vacío honesto.",
    categoria: "Estados financieros",
    fase: 4,
    estado: "disponible",
    href: "/studio/reportes/presupuesto-vs-real",
  },
  {
    id: "compras-proveedor",
    titulo: "Compras por proveedor",
    descripcion:
      "OC, causado (CxP), pagado, pendiente y gasto directo conciliados por proveedor y producto, sin doble conteo; comparativo, CSV/PDF y drill-down a orden, CxP, gasto y asiento.",
    categoria: "Compras y gastos",
    fase: 4,
    estado: "disponible",
    href: "/studio/reportes/compras-proveedor",
  },
  {
    id: "compras-producto",
    titulo: "Compras por producto / servicio",
    descripcion:
      "Compras agrupadas por la descripción de las líneas de OC, con «Sin producto» para CxP sin orden y gastos directos; mismo cálculo, comparativo, CSV/PDF y drill-down.",
    categoria: "Compras y gastos",
    fase: 4,
    estado: "disponible",
    href: "/studio/reportes/compras-producto",
  },
];

export function reporteContablePorId(id: ReporteContableItem["id"]): ReporteContableItem | undefined {
  return REPORTES_CONTABLES.find((r) => r.id === id);
}
