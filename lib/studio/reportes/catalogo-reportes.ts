/**
 * SDD-0760 · Catálogo único de reportes del Studio (contrato compartido).
 *
 * Define las 24 definiciones formales y los 11 análisis existentes con su área,
 * ruta compatible, tipo, permisos y metodología. Es la fuente única para el
 * Centro de Reportes y para el buscador universal / reportes memorizados, que
 * lo consumen SIN editarlo.
 *
 * Módulo PURO (sin `"use client"`, sin `"server-only"`, sin Supabase): lo
 * importan el servidor, el cliente y las pruebas.
 *
 * Rutas compatibles:
 *  - Los 24 reportes formales usan su página propia (`/studio/reportes/<slug>`)
 *    tal como la publica `lib/studio/reports/contables/registry.ts`.
 *  - Los 11 análisis usan la central existente con `?cat=op|com|mix&rep=...`,
 *    que se conserva sin cambios.
 *
 * Permisos:
 *  - `reports`: ver el módulo Reportes (matriz + overrides + accesos por
 *    persona, SDD-0085/SDD-0622).
 *  - `reports.lectura-dinero`: perfil Contabilidad o Administración. Hoy es la
 *    puerta vigente para TODOS los reportes y análisis (la central ya rechaza
 *    roles no contables con `denegacionLecturaReportesContables`, y la RLS de
 *    dinero solo habilita a esos roles).
 */

export type AreaReporte =
  | "Estados financieros"
  | "Tesorería y bancos"
  | "Cobros y pagos"
  | "Ventas y clientes"
  | "Compras y gastos"
  | "Contabilidad y fiscal"
  | "Logística y rentabilidad"
  | "Analítica operacional"
  | "Analítica comercial";

export const AREAS_REPORTES: readonly AreaReporte[] = [
  "Estados financieros",
  "Tesorería y bancos",
  "Cobros y pagos",
  "Ventas y clientes",
  "Compras y gastos",
  "Contabilidad y fiscal",
  "Logística y rentabilidad",
  "Analítica operacional",
  "Analítica comercial",
];

export type TipoReporte = "formal" | "analisis";

export type PermisoReporte = "reports" | "reports.lectura-dinero";

export type ReporteDef = {
  /** Identificador estable del catálogo (no cambia entre versiones). */
  id: string;
  /** Nombre visible aprobado en el Centro de Reportes. */
  titulo: string;
  /** Área del catálogo único. */
  area: AreaReporte;
  /** Ruta interna del Studio que abre el resultado directamente. */
  ruta: string;
  tipo: TipoReporte;
  /** Permisos exigidos; consumir con `puedeVerReporte`. */
  permisos: readonly PermisoReporte[];
  /** Explicación de metodología, fuente, moneda, período y exportación. */
  metodologia: string;
  /** Descripción corta para búsqueda y fichas. */
  descripcion?: string;
  /** Palabras clave adicionales para la búsqueda instantánea. */
  palabrasClave?: readonly string[];
};

/** Acceso resuelto del usuario para filtrar el catálogo (nunca abre de más). */
export type AccesoReportes = {
  /** Resultado de `canAccessModule(role, "reports", overrides, grants)`. */
  moduloReports: boolean;
  /** `role === "accounting" || role === "admin"` (lectura de dinero). */
  leeDinero: boolean;
};

const TODOS_LOS_PERMISOS: readonly PermisoReporte[] = [
  "reports",
  "reports.lectura-dinero",
];

const REPORTES: readonly ReporteDef[] = [
  // ── Estados financieros ──────────────────────────────────────────────────
  {
    id: "estado-resultados",
    titulo: "Estado de resultados",
    area: "Estados financieros",
    ruta: "/studio/reportes/estado-resultados",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Detalle por cuenta con jerarquía, ingreso oficial contra la cuenta 4.5, comparación y drill-down al mayor.",
    metodologia:
      "Detalle por cuenta con jerarquía. Muestra aparte la cifra oficial de ingreso del período (el mismo bloque de Contabilidad) y su control contra la cuenta 4.5. Moneda USD; comparación contra el período anterior con variación en monto y % (sin % si la base es 0). Excluye borradores, anulados y borrados, respeta RLS y el permiso de Reportes. Exporta CSV y PDF con marca y filtros aplicados; cada importe enlaza al mayor y a la cuenta de origen.",
    palabrasClave: ["p&l", "resultados", "utilidad", "ingresos", "gastos", "pl"],
  },
  {
    id: "balance-general",
    titulo: "Balance general",
    area: "Estados financieros",
    ruta: "/studio/reportes/balance-general",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Activo, pasivo, patrimonio y resultado acumulado con verificación, comparación y detalle por cuenta.",
    metodologia:
      "Corte a una fecha: activo, pasivo, patrimonio y resultado acumulado sin cierre contra la cuenta 3.4, con verificación de cuadre, comparación contra el corte anterior y detalle por cuenta. Enlaza con Estado de resultados y Balance de comprobación conservando el período o corte. Moneda USD; excluye borradores, anulados y borrados. CSV y PDF con marca.",
    palabrasClave: ["activo", "pasivo", "patrimonio", "balance", "corte"],
  },
  {
    id: "balance-comprobacion",
    titulo: "Balance de comprobación",
    area: "Estados financieros",
    ruta: "/studio/reportes/balance-comprobacion",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Debe, haber y saldos por cuenta con cuadre, comparativo opcional y enlace al diario CSV.",
    metodologia:
      "Debe, haber y saldos por cuenta al corte con verificación de cuadre, comparativo opcional contra el corte anterior y enlace al diario en CSV. Moneda USD; excluye borradores, anulados y borrados. CSV y PDF con marca.",
    palabrasClave: ["comprobación", "trial balance", "debe", "haber", "cuadre"],
  },
  {
    id: "estado-flujos-efectivo",
    titulo: "Estado de flujos de efectivo (3 secciones)",
    area: "Estados financieros",
    ruta: "/studio/reportes/estado-flujos-efectivo",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Operación, inversión y financiamiento clasificados por cuenta contraparte, con partidas no clasificadas visibles y conciliación contra el Balance.",
    metodologia:
      "Clasifica cada movimiento de efectivo por su cuenta contraparte: operación (resultado, activo corriente y pasivo corriente operativo, incluidas comisiones bancarias), inversión (activo fijo 1.2.* / Fixed Assets) y financiamiento (patrimonio PT y pasivo no corriente o préstamos 2.2.* / Long Term Liabilities). Las partidas sin contraparte o con cuenta sin regla se muestran en «Partidas no clasificadas»; la suma de las tres secciones se concilia contra el cambio neto de efectivo y contra la diferencia de saldos de efectivo del Balance. Transferencias internas neteadas; comparativo, CSV/PDF y drill-down a asiento y documento.",
    palabrasClave: ["flujo", "efectivo", "caja", "operación", "inversión", "financiamiento"],
  },
  {
    id: "presupuesto-vs-real",
    titulo: "Presupuesto vs real",
    area: "Estados financieros",
    ruta: "/studio/reportes/presupuesto-vs-real",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Presupuesto por cuenta y mes contra el real del P&L, con variación en monto y porcentaje, % de cumplimiento y comparativo.",
    metodologia:
      "Presupuesto por cuenta y mes contra el real del P&L por cuenta: variación en monto y porcentaje, % de cumplimiento y comparativo contra el período anterior. Filtros de período, cuenta y moneda con tasa explícita; CSV/PDF con los mismos filtros y drill-down a la cuenta. Sin presupuesto cargado muestra estado vacío honesto.",
    palabrasClave: ["presupuesto", "budget", "real", "variación", "cumplimiento"],
  },

  // ── Tesorería y bancos ───────────────────────────────────────────────────
  {
    id: "flujo-caja",
    titulo: "Flujo de caja directo",
    area: "Tesorería y bancos",
    ruta: "/studio/reportes/flujo-caja",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Saldo inicial, entradas y salidas por cuenta, categoría y contraparte, transferencias internas neteadas, saldo final y conciliación contra el Balance.",
    metodologia:
      "Cuentas de efectivo postables (qbo_type Bank o código 1.1.1.*): saldo inicial, entradas y salidas por cuenta, categoría y contraparte, transferencias internas neteadas, saldo final y conciliación del cambio neto contra la diferencia de saldos del Balance. No cubre conciliación bancaria. Comparativo, CSV/PDF y drill-down a asiento y documento.",
    palabrasClave: ["flujo", "caja", "tesorería", "banco", "efectivo"],
  },
  {
    id: "conciliacion-bancaria",
    titulo: "Conciliación bancaria",
    area: "Tesorería y bancos",
    ruta: "/studio/reportes/conciliacion-bancaria",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Movimientos conciliados, pendientes e ignorados por cuenta y período con la diferencia contra el extracto en voz alta.",
    metodologia:
      "Agrupa los movimientos del extracto por cuenta y período (conciliados = matched + manual, pendientes = pending, ignorados = ignored), muestra la diferencia contra el extracto en voz alta (cierre declarado − saldo conciliado) y la tira de saldos, compara contra el período anterior y enlaza al movimiento en Contabilidad › Conciliación y al asiento. No modifica las reglas de conciliación existentes. CSV y PDF con marca.",
    palabrasClave: ["conciliación", "banco", "extracto", "pendiente", "matched"],
  },

  // ── Cobros y pagos ───────────────────────────────────────────────────────
  {
    id: "aging",
    titulo: "Aging CxC/CxP detallado",
    area: "Cobros y pagos",
    ruta: "/studio/reportes/aging",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Resumen y detalle por cliente y proveedor con tramos, pagos, asiento y documento origen.",
    metodologia:
      "Saldos vivos por cobrar y por pagar a la fecha de corte, clasificados en cinco tramos de antigüedad (sin vencer, 1–30, 31–60, 61–90 y más de 90 días), con pagos aplicados, resumen y detalle por cliente y proveedor, comparativo y drill-down a documento y asiento. Moneda USD con tasa explícita para mostrar en VES/CNY; documentos sin tasa aparte. CSV y PDF con marca.",
    palabrasClave: ["aging", "cxc", "cxp", "cartera", "vencimiento", "cobrar", "pagar"],
  },
  {
    id: "aging-cxc",
    titulo: "Aging CxC",
    area: "Cobros y pagos",
    ruta: "/studio/reportes/aging?lado=cxc",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Entrada propia del lado por cobrar: mismo cálculo del Aging detallado, solo navegación y exportación CxC.",
    metodologia:
      "Entrada propia del lado por cobrar: reutiliza el mismo cálculo del Aging detallado a la fecha de corte, con navegación y exportación limitadas a CxC. No hay un segundo motor de cálculo. CSV y PDF con marca.",
    palabrasClave: ["aging", "cxc", "cuentas por cobrar", "cartera"],
  },
  {
    id: "aging-cxp",
    titulo: "Aging CxP",
    area: "Cobros y pagos",
    ruta: "/studio/reportes/aging?lado=cxp",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Entrada propia del lado por pagar: mismo cálculo del Aging detallado, solo navegación y exportación CxP.",
    metodologia:
      "Entrada propia del lado por pagar: reutiliza el mismo cálculo del Aging detallado a la fecha de corte, con navegación y exportación limitadas a CxP. No hay un segundo motor de cálculo. CSV y PDF con marca.",
    palabrasClave: ["aging", "cxp", "cuentas por pagar", "proveedores"],
  },
  {
    id: "saldos-cliente",
    titulo: "Saldos por cliente",
    area: "Cobros y pagos",
    ruta: "/studio/reportes/saldos-cliente",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Saldo por cobrar a una fecha de corte derivado del Aging CxC, con comparativo contra el corte anterior y clientes fusionados resueltos.",
    metodologia:
      "Saldo por cobrar a una fecha de corte derivado del Aging CxC (no recalcula el motor del Aging), con comparativo contra el corte anterior, clientes fusionados resueltos, documentos sin tasa aparte y drill-down a documento y asiento. CSV y PDF con marca.",
    palabrasClave: ["saldos", "cliente", "cartera", "corte", "cxc"],
  },
  {
    id: "saldos-proveedor",
    titulo: "Saldos por proveedor",
    area: "Cobros y pagos",
    ruta: "/studio/reportes/saldos-proveedor",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Saldo por pagar a una fecha de corte derivado del Aging CxP, con comparativo contra el corte anterior y documentos sin tasa aparte.",
    metodologia:
      "Saldo por pagar a una fecha de corte derivado del Aging CxP (no recalcula el motor del Aging), con comparativo contra el corte anterior, documentos sin tasa aparte y drill-down a documento y asiento. CSV y PDF con marca.",
    palabrasClave: ["saldos", "proveedor", "corte", "cxp"],
  },
  {
    id: "facturado-contra-cobrado",
    titulo: "Facturado contra cobrado",
    area: "Cobros y pagos",
    ruta: "/studio/reportes/facturado-contra-cobrado",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Serie mensual de facturado con IVA contra cobrado normalizados a USD, saldos vivos por cobrar y vencido.",
    metodologia:
      "Serie mensual de facturado con IVA contra cobrado normalizados a USD (fecha de referencia issued_at ?? created_at; recibos por received_at), saldos vivos por cobrar y vencido; documentos sin tasa fuera de totales y contados aparte. No es un estado de flujos de efectivo. Filtros de período y moneda con tasa explícita; CSV/PDF con marca y drill-down a documento.",
    palabrasClave: ["facturado", "cobrado", "cobranza", "cxc", "vencido"],
  },

  // ── Ventas y clientes ────────────────────────────────────────────────────
  {
    id: "ventas-cliente",
    titulo: "Ventas por cliente",
    area: "Ventas y clientes",
    ruta: "/studio/reportes/ventas-cliente",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar; comparativo, clientes fusionados y drill-down a factura y recibo.",
    metodologia:
      "Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar por cliente; comparativo contra el período anterior, clientes fusionados resueltos y drill-down a factura y recibo. Moneda USD con tasa explícita para mostrar; documentos sin tasa aparte. CSV/PDF con marca.",
    palabrasClave: ["ventas", "cliente", "facturación", "facturado", "ingresos"],
  },
  {
    id: "ingresos-cliente",
    titulo: "Ingresos por cliente",
    area: "Ventas y clientes",
    ruta: "/studio/reportes/ingresos-cliente",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Base sin IVA por cliente conciliada contra el ingreso del P&L, con «Sin cliente / no atribuible».",
    metodologia:
      "Base sin IVA por cliente conciliada contra el ingreso del P&L, con partida «Sin cliente / no atribuible» visible para no ocultar diferencias. Filtros de período y moneda con tasa explícita; CSV/PDF con marca y drill-down a factura.",
    palabrasClave: ["ingresos", "cliente", "p&l", "base", "conciliación"],
  },
  {
    id: "ventas-producto",
    titulo: "Ventas por producto",
    area: "Ventas y clientes",
    ruta: "/studio/reportes/ventas-producto",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Agrupación por ítem de catálogo, «Sin ítem / descripción libre» y descuentos separados; reconciliación con base_amount.",
    metodologia:
      "Agrupación por ítem de catálogo con «Sin ítem / descripción libre» y descuentos separados; reconciliación con base_amount. Comparativo, moneda con tasa explícita, CSV/PDF con marca y drill-down a factura.",
    palabrasClave: ["ventas", "producto", "servicio", "ítem", "catálogo"],
  },

  // ── Compras y gastos ─────────────────────────────────────────────────────
  {
    id: "gastos-proveedor",
    titulo: "Gastos por proveedor",
    area: "Compras y gastos",
    ruta: "/studio/reportes/gastos-proveedor",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Causado (CxP), pagado (pagos) y gasto directo separados; deduplicación gasto–CxP y drill-down a documento.",
    metodologia:
      "Causado (CxP), pagado (pagos) y gasto directo separados por proveedor; una CxP vinculada a un gasto no se suma dos veces (deduplicación gasto–CxP). Comparativo, moneda con tasa explícita, CSV/PDF con marca y drill-down a documento, CxP y asiento.",
    palabrasClave: ["gastos", "proveedor", "cxp", "pagado", "causado"],
  },
  {
    id: "gastos-cuenta",
    titulo: "Gastos por cuenta",
    area: "Compras y gastos",
    ruta: "/studio/reportes/gastos-cuenta",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Gastos por cuenta con jerarquía, respaldo por categoría y la misma deduplicación gasto–CxP.",
    metodologia:
      "Gastos por cuenta con jerarquía, respaldo por categoría y la misma deduplicación gasto–CxP. Comparativo, moneda con tasa explícita, CSV/PDF con marca y drill-down a documento y asiento.",
    palabrasClave: ["gastos", "cuenta", "categoría", "cxp"],
  },
  {
    id: "compras-proveedor",
    titulo: "Compras por proveedor",
    area: "Compras y gastos",
    ruta: "/studio/reportes/compras-proveedor",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "OC, causado (CxP), pagado, pendiente y gasto directo conciliados por proveedor y producto, sin doble conteo.",
    metodologia:
      "Ordenado (OC), causado (CxP), pagado, pendiente y gasto directo por proveedor y producto, sin doble conteo: una CxP vinculada a una OC se atribuye al proveedor y a los productos de esa orden sin sumar dos veces el mismo costo; lo ordenado es compromiso y no se suma al costo. Comparativo, CSV/PDF con marca y drill-down a orden, CxP, gasto y asiento.",
    palabrasClave: ["compras", "proveedor", "orden", "oc", "pagado", "pendiente"],
  },
  {
    id: "compras-producto",
    titulo: "Compras por producto",
    area: "Compras y gastos",
    ruta: "/studio/reportes/compras-producto",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Compras agrupadas por la descripción de las líneas de OC, con «Sin producto» para CxP sin orden y gastos directos.",
    metodologia:
      "Compras agrupadas por la descripción de las líneas de OC, con «Sin producto» para CxP sin orden y gastos directos; mismo cálculo sin doble conteo que Compras por proveedor. Comparativo, CSV/PDF con marca y drill-down.",
    palabrasClave: ["compras", "producto", "servicio", "oc", "cxp"],
  },

  // ── Contabilidad y fiscal ────────────────────────────────────────────────
  {
    id: "libro-mayor",
    titulo: "Libro mayor",
    area: "Contabilidad y fiscal",
    ruta: "/studio/reportes/libro-mayor",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Saldo inicial, movimientos del rango con saldo corrido, saldo final y enlaces al asiento y al documento origen.",
    metodologia:
      "Por cuenta (incluye subcuentas por código): saldo inicial, movimientos del rango con saldo corrido, saldo final y enlaces al asiento y al documento origen. Moneda USD; filtra asientos asentados y vivos. CSV/PDF con marca y drill-down.",
    palabrasClave: ["libro", "mayor", "cuenta", "saldo", "movimientos"],
  },
  {
    id: "libro-diario",
    titulo: "Libro diario",
    area: "Contabilidad y fiscal",
    ruta: "/studio/reportes/libro-diario",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Asientos asentados y vivos con sus líneas, filtros de fecha, cuenta y origen, totales de debe y haber y exportación con marca.",
    metodologia:
      "Lista de transacciones: asientos asentados y vivos con sus líneas, filtros de fecha, cuenta y origen, totales de debe y haber y todas las líneas incluidas en CSV/PDF. Enlaces al asiento y al documento origen.",
    palabrasClave: ["libro", "diario", "asiento", "transacciones", "debe", "haber"],
  },
  {
    id: "posicion-iva",
    titulo: "Posición IVA",
    area: "Contabilidad y fiscal",
    ruta: "/studio/reportes/posicion-iva",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Débito fiscal de ventas y crédito fiscal de compras del período, cuota tributaria, bases y aviso de mezcla de monedas.",
    metodologia:
      "Reutiliza la clasificación fiscal publicada: ventas emitidas del rango (por fecha de emisión/creación) y compras por fecha de emisión; débito fiscal, crédito fiscal, cuota tributaria y bases. V1 sin discriminar IVA en compras, retenciones en 0 y sin normalizar monedas (avisa si mezcla). CSV/PDF con marca.",
    palabrasClave: ["iva", "fiscal", "débito", "crédito", "tributaria", "seniat"],
  },

  // ── Logística y rentabilidad ─────────────────────────────────────────────
  {
    id: "pl-contenedor",
    titulo: "P&L por contenedor",
    area: "Logística y rentabilidad",
    ruta: "/studio/reportes/pl-contenedor",
    tipo: "formal",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Ingresos sin IVA, costos sin doble conteo, utilidad y margen por contenedor; gasto externo mensual aparte.",
    metodologia:
      "Ingresos sin IVA, costos sin doble conteo, utilidad y margen por contenedor; gasto externo mensual aparte. Cruza facturación y costos vinculados por embarque/contenedor (nunca fabrica costo); filtros de período, cliente, contenedor y moneda con tasa explícita; CSV/PDF con marca y drill-down al detalle del contenedor.",
    palabrasClave: ["p&l", "contenedor", "rentabilidad", "margen", "utilidad"],
  },

  // ── Logística y rentabilidad (análisis) ──────────────────────────────────
  {
    id: "analisis-rentabilidad-ruta",
    titulo: "Rentabilidad por ruta",
    area: "Logística y rentabilidad",
    ruta: "/studio/reportes?cat=mix&rep=rent-route",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Ingreso, costo real de shipment_costs y margen por ruta; nunca fabrica costo.",
    metodologia:
      "Rentabilidad real del período sobre Costing: ingreso facturado y costo real de shipping_costs por ruta. Si falta costo no se fabrica margen; los embarques sin tasa se informan aparte. Gráfico y tabla; exporta CSV de la vista activa.",
    palabrasClave: ["rentabilidad", "ruta", "margen", "costos", "costing"],
  },
  {
    id: "analisis-margen-cliente",
    titulo: "Margen por cliente",
    area: "Logística y rentabilidad",
    ruta: "/studio/reportes?cat=mix&rep=margin-client",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion: "Ingreso, costo real y margen por cliente; cobertura de costos visible.",
    metodologia:
      "Rentabilidad real del período sobre Costing por cliente: ingreso facturado, costo real de shipping_costs y margen. Muestra la cobertura de costos y embarques sin tasa; nunca fabrica costo. Exporta CSV de la vista activa.",
    palabrasClave: ["margen", "cliente", "rentabilidad", "costos"],
  },
  {
    id: "analisis-costo-cbm",
    titulo: "Costo por CBM",
    area: "Logística y rentabilidad",
    ruta: "/studio/reportes?cat=mix&rep=cost-cbm",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion: "Ingreso y costo por CBM por ruta, con margen solo cuando hay costo y volumen reales.",
    metodologia:
      "Rentabilidad real del período sobre Costing: ingreso por CBM y costo por CBM por ruta, margen por CBM solo cuando hay costo y volumen reales; nunca fabrica costo. Exporta CSV de la vista activa.",
    palabrasClave: ["cbm", "costo", "ruta", "margen", "rentabilidad"],
  },

  // ── Analítica operacional (11 análisis existentes) ───────────────────────
  {
    id: "analisis-overview",
    titulo: "Overview operacional",
    area: "Analítica operacional",
    ruta: "/studio/reportes?cat=op&rep=overview",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "KPIs de embarques, CBM, revenue facturado, activos, volumen mensual, destinos y tránsito promedio.",
    metodologia:
      "Agregados reales del período: embarques, CBM movido, revenue facturado en USD (cruce con facturas), embarques activos, volumen mensual, split por destino y días de tránsito promedio. Omite on-time (sin campo ETA/SLA); lo no atribuible o sin tasa se muestra aparte. Exporta CSV de la vista activa.",
    palabrasClave: ["overview", "operaciones", "kpi", "embarques", "cbm"],
  },
  {
    id: "analisis-por-ruta",
    titulo: "Por ruta",
    area: "Analítica operacional",
    ruta: "/studio/reportes?cat=op&rep=routes",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Embarques, CBM, días de tránsito, revenue y tarifa por corredor origen → destino.",
    metodologia:
      "Agrupa embarques del período por origen → destino: envíos, CBM, días de tránsito promedio, revenue facturado en USD y tarifa por CBM. Facturas sin tasa quedan como subtotal conocido y fuera del cálculo de tarifa. Exporta CSV de la vista activa.",
    palabrasClave: ["ruta", "corredor", "origen", "destino", "tarifa"],
  },
  {
    id: "analisis-por-naviera",
    titulo: "Por naviera",
    area: "Analítica operacional",
    ruta: "/studio/reportes?cat=op&rep=carriers",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion: "Volumen, bookings e itinerarios por naviera del período.",
    metodologia:
      "Cuenta bookings e itinerarios por naviera en el período y compara el volumen relativo. Métrica real, limitada hasta que haya volumen en Naviera & Consolidación. Exporta CSV de la vista activa.",
    palabrasClave: ["naviera", "carrier", "booking", "itinerario"],
  },
  {
    id: "analisis-por-servicio",
    titulo: "Por servicio",
    area: "Analítica operacional",
    ruta: "/studio/reportes?cat=op&rep=services",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Mix de servicios, revenue y CBM por tipo de servicio con gráfico de dona y barras.",
    metodologia:
      "Agrupa embarques por tipo de servicio (consolidado LCL, FCL, etc.): mix con gráfico de dona, revenue facturado en USD, embarques, CBM y tránsito promedio; facturas sin tasa aparte. Exporta CSV de la vista activa.",
    palabrasClave: ["servicio", "mix", "lcl", "fcl", "ddp"],
  },

  // ── Analítica comercial ──────────────────────────────────────────────────
  {
    id: "analisis-por-cliente",
    titulo: "Por cliente",
    area: "Analítica comercial",
    ruta: "/studio/reportes?cat=com&rep=by-client",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Ranking de clientes por revenue facturado, facturación anual y estado de conversión.",
    metodologia:
      "Ranking trailing 12 meses a hoy por cliente con revenue facturado en USD, facturación anual y estado de conversión (completo, sin tasa o por revisar). Respeta clientes fusionados. Exporta CSV de la vista activa.",
    palabrasClave: ["cliente", "comercial", "ranking", "revenue", "ventas"],
  },
  {
    id: "analisis-por-agente",
    titulo: "Por agente",
    area: "Analítica comercial",
    ruta: "/studio/reportes?cat=com&rep=by-agent",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Desempeño por asesor comercial; en pausa mientras migra al CRM propio del Studio.",
    metodologia:
      "El desempeño por asesor se está pasando al CRM del Studio. Hasta completar esa migración la vista no lee el espejo de Kommo ni muestra tabla; el CSV de la vista sale vacío. El acceso se conserva para cuando el CRM propio la llene.",
    palabrasClave: ["agente", "asesor", "comercial", "crm", "kommo"],
  },
  {
    id: "analisis-recompra",
    titulo: "Recompra",
    area: "Analítica comercial",
    ruta: "/studio/reportes?cat=com&rep=repurchase",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion:
      "Clientes por cadencia de recompra: reciente, ventana de 30–45 días y vencida.",
    metodologia:
      "Snapshot por embarque a hoy: clasifica clientes por días desde su último embarque (reciente < 30, ventana 30–45, vencida ≥ 45) para detectar oportunidades de recompra. Exporta CSV de la vista activa.",
    palabrasClave: ["recompra", "cadencia", "cliente", "retención"],
  },
  {
    id: "analisis-pipeline",
    titulo: "Pipeline",
    area: "Analítica comercial",
    ruta: "/studio/reportes?cat=com&rep=pipeline",
    tipo: "analisis",
    permisos: TODOS_LOS_PERMISOS,
    descripcion: "Embudos y cotizaciones del período por etapa comercial.",
    metodologia:
      "Filtra cotizaciones y estimados por período y agrupa por etapa del embudo comercial. Respeta RLS y permisos del módulo Reportes. Exporta CSV de la vista activa.",
    palabrasClave: ["pipeline", "embudo", "cotizaciones", "comercial", "estimados"],
  },

];

/** Todos los reportes del catálogo (copia defensiva). Orden = áreas del HTML. */
export function listarReportes(): ReporteDef[] {
  return REPORTES.map((r) => ({ ...r }));
}

/** Busca un reporte por id estable. */
export function reportePorId(id: string): ReporteDef | undefined {
  const r = REPORTES.find((x) => x.id === id);
  return r ? { ...r } : undefined;
}

/** ¿El acceso alcanza para ver el reporte? Fail-closed por defecto. */
export function puedeVerReporte(reporte: ReporteDef, acceso: AccesoReportes): boolean {
  if (!acceso.moduloReports) return false;
  if (reporte.permisos.includes("reports") && !acceso.moduloReports) return false;
  if (reporte.permisos.includes("reports.lectura-dinero") && !acceso.leeDinero) return false;
  return true;
}

/** Reportes del catálogo que el acceso vigente permite ver. */
export function listarReportesVisibles(acceso: AccesoReportes): ReporteDef[] {
  return listarReportes().filter((r) => puedeVerReporte(r, acceso));
}

/** Texto normalizado (sin acentos, minúsculas) para búsqueda por descarte. */
export function normalizarTextoReporte(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Filtra reportes por texto libre (título, área, descripción y palabras clave). */
export function buscarReportes(
  texto: string,
  reportes: readonly ReporteDef[] = REPORTES,
): ReporteDef[] {
  const q = normalizarTextoReporte(texto);
  if (!q) return reportes.map((r) => ({ ...r }));
  const terminos = q.split(/\s+/).filter(Boolean);
  return reportes
    .filter((r) => {
      const heno = normalizarTextoReporte(
        [r.titulo, r.area, r.descripcion ?? "", ...(r.palabrasClave ?? [])].join(" "),
      );
      return terminos.every((t) => heno.includes(t));
    })
    .map((r) => ({ ...r }));
}
