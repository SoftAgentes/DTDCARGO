---
sdd: "0760"
title: "Centro de Reportes: catálogo único y visor común"
status: in-progress
author: "Worker (Orca, Sam)"
created: 2026-12-26
updated: 2026-12-26
supersedes: null
superseded_by: null
related: ["0557", "0572", "0614", "0687", "0736", "0737", "0738", "0748", "0749", "0750", "0751", "0752", "0753", "0754", "0755", "0756", "0757", "0444"]
confidencialidad: interno
---

# SDD-0760 — Centro de Reportes: catálogo único y visor común

## 1. Objetivo y alcance

Aplicar el UX aprobado de **Centro de Reportes** (HTML «DTD Reportes - Propuesta»
y requerimientos aprobados 1, 4 y 5, más la aprobación adicional de Sam):

- catálogo único agrupado por áreas;
- búsqueda instantánea dentro del catálogo (sin acentos, por título, área,
  descripción y palabras clave);
- favoritos y recientes **por usuario**;
- acceso directo al resultado (sin segundo clic «Abrir»);
- reutilización del visor existente: filtros compactos, tabla y gráfico cuando
  corresponde, metodología bajo demanda y detalle al documento original;
- aviso de **reporte desactualizado** que actualiza sin perder los filtros;
- personalización por usuario (favoritos y recientes persistidos por usuario).

Conserva **los 24 reportes formales y los 11 análisis existentes**, sus
fórmulas, contratos, rutas compatibles, permisos y exportaciones.

**Fuera de alcance de este constructor:** buscador universal (Ctrl+K) y botón
Buscar de la cabecera; reportes memorizados (vistas guardadas); alertas Radar;
cambios en motor de cálculo, migraciones, RLS, PDF/CSV o permisos. Esos frentes
van en otro worktree y consumen el catálogo publicado aquí sin editarlo.

Sin migraciones, sin cambios de DB/RLS/rol/permisos, sin integración externa,
sin publicación.

## 2. Contrato compartido — `lib/studio/reportes/catalogo-reportes.ts`

Módulo **puro** (sin `"use client"`, sin `"server-only"`, sin Supabase): lo
importan servidor, cliente, pruebas y el otro constructor.

```ts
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

export type TipoReporte = "formal" | "analisis";
export type PermisoReporte = "reports" | "reports.lectura-dinero";

export type ReporteDef = {
  id: string;                       // estable, único en el catálogo
  titulo: string;                   // nombre visible aprobado
  area: AreaReporte;
  ruta: string;                     // ruta interna compatible que abre el resultado
  tipo: TipoReporte;                // formal (24) | analisis (11)
  permisos: readonly PermisoReporte[];
  metodologia: string;              // siempre presente: bajo demanda en drawer
  descripcion?: string;
  palabrasClave?: readonly string[];
};

export type AccesoReportes = {
  moduloReports: boolean;           // canAccessModule(role, "reports", overrides, grants)
  leeDinero: boolean;               // role === "accounting" || role === "admin"
};

export function listarReportes(): ReporteDef[];                 // copia de las 35 entradas
export function reportePorId(id: string): ReporteDef | undefined;
export function puedeVerReporte(r: ReporteDef, a: AccesoReportes): boolean; // fail-closed
export function listarReportesVisibles(a: AccesoReportes): ReporteDef[];
export function AREAS_REPORTES: readonly AreaReporte[];         // orden de áreas del HTML
export function normalizarTextoReporte(texto: string): string;  // sin acentos, minúsculas
export function buscarReportes(texto: string, reportes?: readonly ReporteDef[]): ReporteDef[];
```

**Permisos.** Hoy todos los reportes y análisis exigen `["reports",
"reports.lectura-dinero"]`: la central ya rechaza roles no contables con
`denegacionLecturaReportesContables` (SDD-0736) y la RLS de dinero
(`studio_can_read_money()`) solo habilita a Contabilidad y Administración. El
otro constructor debe llamar `puedeVerReporte` (o `listarReportesVisibles`)
antes de mostrar cualquier entrada; nunca mostrar rutas fuera del permiso
vigente. El contrato admite permisos más finos en el futuro sin cambiar la
forma.

**Interface para el otro constructor:** consumir `listarReportes()` /
`listarReportesVisibles(acceso)` para el grupo de reportes del buscador universal y
para validar el reporte base de los memorizados; `id` es la clave estable (no
las etiquetas ni las rutas), `ruta` es el destino real y `area` el filtro por
área. No editar este archivo.

## 3. Inventario de reportes actuales (conservado)

### 3.1 Los 24 reportes formales

Todos: permiso `reports` + `reports.lectura-dinero`, moneda USD canónica
(VES/CNY solo con tasa explícita > 0), excluyen borradores/anulados/borrados,
respetan RLS y exportan CSV/PDF con marca. Páginas en
`app/studio/(app)/reportes/<slug>/page.tsx`; registro
`lib/studio/reports/contables/registry.ts` (`REPORTES_CONTABLES`, 24
disponibles). El catálogo reutiliza exactamente el `href` del registro.

| # | id catálogo | Título del catálogo | Área | Ruta compatible | Motor / contrato vigente | Exportación |
|---|---|---|---|---|---|---|
| 1 | `estado-resultados` | Estado de resultados | Estados financieros | `/studio/reportes/estado-resultados` | `contables/estados.ts` · detalle por cuenta, ingreso oficial vs cuenta 4.5, comparación | CSV (`buildEstadoResultadosCsv`), PDF (`buildEstadoResultadosPdf`) |
| 2 | `balance-general` | Balance general | Estados financieros | `/studio/reportes/balance-general` | `contables/estados.ts` · corte, activo/pasivo/patrimonio, resultado sin cierre contra 3.4, cuadre | CSV/PDF (`buildBalanceGeneralCsv/Pdf`) |
| 3 | `balance-comprobacion` | Balance de comprobación | Estados financieros | `/studio/reportes/balance-comprobacion` | `contables/estados.ts` · debe, haber y saldos al corte, cuadre y comparativo | CSV/PDF (`buildBalanceComprobacionCsv/Pdf`) |
| 4 | `estado-flujos-efectivo` | Estado de flujos de efectivo (3 secciones) | Estados financieros | `/studio/reportes/estado-flujos-efectivo` | `contables/flujo-efectivo.ts` · clasificación por contraparte (operación/inversión/financiamiento), no clasificadas visibles, conciliación contra Balance | CSV/PDF (`buildEstadoFlujosCsv/Pdf`) |
| 5 | `presupuesto-vs-real` | Presupuesto vs real | Estados financieros | `/studio/reportes/presupuesto-vs-real` | `contables/presupuesto.ts` · presupuesto por cuenta/mes vs real del P&L, variación y cumplimiento | CSV/PDF |
| 6 | `flujo-caja` | Flujo de caja directo | Tesorería y bancos | `/studio/reportes/flujo-caja` | `contables/flujo.ts` · cuentas de efectivo (Bank o 1.1.1.*), saldo inicial/final, transferencias neteadas, conciliación contra Balance | CSV/PDF (`buildFlujoCajaCsv/Pdf`) |
| 7 | `conciliacion-bancaria` | Conciliación bancaria | Tesorería y bancos | `/studio/reportes/conciliacion-bancaria` | `contables/conciliacion.ts` · matched+manual / pending / ignored, diferencia contra extracto, comparativo | CSV/PDF (`export-conciliacion.ts`) |
| 8 | `aging` | Aging CxC/CxP detallado | Cobros y pagos | `/studio/reportes/aging` | `contables/types.ts` + `aging-tramos.ts` · 5 tramos, saldos vivos, pagos, drill-down | CSV/PDF (`buildAgingCsv/Pdf`) |
| 9 | `aging-cxc` | Aging CxC | Cobros y pagos | `/studio/reportes/aging?lado=cxc` | mismo motor del Aging (lado por cobrar), sin segundo cálculo | CSV/PDF del lado CxC |
| 10 | `aging-cxp` | Aging CxP | Cobros y pagos | `/studio/reportes/aging?lado=cxp` | mismo motor del Aging (lado por pagar), sin segundo cálculo | CSV/PDF del lado CxP |
| 11 | `saldos-cliente` | Saldos por cliente | Cobros y pagos | `/studio/reportes/saldos-cliente` | `contables/saldos.ts` derivado del Aging CxC, comparativo de corte, clientes fusionados | CSV/PDF |
| 12 | `saldos-proveedor` | Saldos por proveedor | Cobros y pagos | `/studio/reportes/saldos-proveedor` | `contables/saldos.ts` derivado del Aging CxP, comparativo de corte | CSV/PDF |
| 13 | `facturado-contra-cobrado` | Facturado contra cobrado | Cobros y pagos | `/studio/reportes/facturado-contra-cobrado` | `contables/facturado.ts` · serie mensual facturado con IVA vs cobrado en USD, saldos vivos | CSV/PDF |
| 14 | `ventas-cliente` | Ventas por cliente | Ventas y clientes | `/studio/reportes/ventas-cliente` | `contables/ventas.ts` · base sin IVA, IVA informativo, cobrado y saldo | CSV/PDF (`buildVentasClienteCsv/Pdf`) |
| 15 | `ingresos-cliente` | Ingresos por cliente | Ventas y clientes | `/studio/reportes/ingresos-cliente` | `contables/ventas.ts` · base sin IVA conciliada con P&L y «Sin cliente» | CSV/PDF (`buildIngresosClienteCsv/Pdf`) |
| 16 | `ventas-producto` | Ventas por producto | Ventas y clientes | `/studio/reportes/ventas-producto` | `contables/ventas.ts` · ítem de catálogo, «Sin ítem», descuentos | CSV/PDF (`buildVentasProductoCsv/Pdf`) |
| 17 | `gastos-proveedor` | Gastos por proveedor | Compras y gastos | `/studio/reportes/gastos-proveedor` | `contables/gastos.ts` · causado CxP, pagado y directo con deduplicación | CSV/PDF (`buildGastosProveedorCsv/Pdf`) |
| 18 | `gastos-cuenta` | Gastos por cuenta | Compras y gastos | `/studio/reportes/gastos-cuenta` | `contables/gastos.ts` · jerarquía de cuentas y categorías | CSV/PDF (`buildGastosCuentaCsv/Pdf`) |
| 19 | `compras-proveedor` | Compras por proveedor | Compras y gastos | `/studio/reportes/compras-proveedor` | `contables/compras.ts` · OC, CxP, pagado, pendiente y directo sin doble conteo | CSV/PDF (`buildComprasProveedorCsv/Pdf`) |
| 20 | `compras-producto` | Compras por producto | Compras y gastos | `/studio/reportes/compras-producto` | `contables/compras.ts` · agrupación por descripción de OC, «Sin producto» | CSV/PDF (`buildComprasProductoCsv/Pdf`) |
| 21 | `libro-mayor` | Libro mayor | Contabilidad y fiscal | `/studio/reportes/libro-mayor` | `contables/libros.ts` · saldo inicial, movimientos con saldo corrido y final | CSV/PDF (`buildLibroMayorCsv/Pdf`) |
| 22 | `libro-diario` | Libro diario | Contabilidad y fiscal | `/studio/reportes/libro-diario` | `contables/libros.ts` · asientos vivos con líneas, totales debe/haber | CSV/PDF (`buildLibroDiarioCsv/Pdf`) |
| 23 | `posicion-iva` | Posición IVA | Contabilidad y fiscal | `/studio/reportes/posicion-iva` | `contables/iva.ts` · ventas emitidas y compras por emisión, débito/crédito/cuota; sin normalizar monedas (avisa) | CSV/PDF |
| 24 | `pl-contenedor` | P&L por contenedor | Logística y rentabilidad | `/studio/reportes/pl-contenedor` | `contables/queries.ts` + `export.ts` · ingresos sin IVA, costos sin doble conteo, utilidad y margen | CSV/PDF (`buildPlContenedorCsv/Pdf`) |

Todas las páginas formales conservan el gate `requireModuleView("reports")` +
`denegacionLecturaReportesContables`, sus PDF (`.../pdf/route.ts`) y sus
detalles de origen (`[id]`, `[cliente]`, `[proveedor]`, etc.).

### 3.2 Los 11 análisis existentes

Viven en la central `/studio/reportes?cat=op|com|mix&rep=...` (componente
`ReportesClient`), motor en `lib/studio/reports/queries.ts` + `types.ts`,
exportación CSV con `lib/studio/reports/export-csv.ts` (`buildViewCsv`).
Todos exigen `reports` + `reports.lectura-dinero`.

| # | id catálogo | Título | Área | Ruta compatible (`cat`/`rep`) | Cálculo / contrato | Exportación |
|---|---|---|---|---|---|---|
| 25 | `analisis-overview` | Overview operacional | Analítica operacional | `/studio/reportes?cat=op&rep=overview` | `operationalOverview` · embarques, CBM, revenue USD, activos, split destino, tránsito; on-time omitido | CSV vista activa |
| 26 | `analisis-por-ruta` | Por ruta | Analítica operacional | `/studio/reportes?cat=op&rep=routes` | `reportByRoute` · conteo, CBM, tránsito, revenue y tarifa por corredor | CSV vista activa |
| 27 | `analisis-por-naviera` | Por naviera | Analítica operacional | `/studio/reportes?cat=op&rep=carriers` | `reportByCarrier` · bookings e itinerarios por naviera | CSV vista activa |
| 28 | `analisis-por-servicio` | Por servicio | Analítica operacional | `/studio/reportes?cat=op&rep=services` | `reportByService` · mix LCL/FCL/etc., donut y revenue | CSV vista activa |
| 29 | `analisis-por-cliente` | Por cliente | Analítica comercial | `/studio/reportes?cat=com&rep=by-client` | `commercialByClient` · trailing 12m, facturación anual y conversión | CSV vista activa |
| 30 | `analisis-por-agente` | Por agente | Analítica comercial | `/studio/reportes?cat=com&rep=by-agent` | `commercialByAgent` · oculto a propósito (SDD-0614): no lee Kommo ni pinta tabla; CSV vacío | CSV vista activa (vacío) |
| 31 | `analisis-recompra` | Recompra | Analítica comercial | `/studio/reportes?cat=com&rep=repurchase` | `commercialRepurchase` · reciente/ventana 30–45/vencida | CSV vista activa |
| 32 | `analisis-pipeline` | Pipeline | Analítica comercial | `/studio/reportes?cat=com&rep=pipeline` | `commercialPipeline` · embudo de cotizaciones por período | CSV vista activa |
| 33 | `analisis-rentabilidad-ruta` | Rentabilidad por ruta | Logística y rentabilidad | `/studio/reportes?cat=mix&rep=rent-route` | `combinedReport` (Costing real) · ingreso, costo y margen por ruta; no fabrica costo | CSV vista activa |
| 34 | `analisis-margen-cliente` | Margen por cliente | Logística y rentabilidad | `/studio/reportes?cat=mix&rep=margin-client` | `combinedReport` · margen por cliente con cobertura de costos | CSV vista activa |
| 35 | `analisis-costo-cbm` | Costo por CBM | Logística y rentabilidad | `/studio/reportes?cat=mix&rep=cost-cbm` | `combinedReport` · ingreso y costo por CBM por ruta | CSV vista activa |

## 4. Implementación del Centro y decisiones

### 4.1 Superficie y archivos

- `lib/studio/reportes/catalogo-reportes.ts` — catálogo y helpers (contrato §2).
- `lib/studio/reportes/catalogo-reportes.test.ts` — inventario, rutas,
  permisos, búsqueda y equivalencia de moneda/período/exportación.
- `app/studio/(app)/reportes/page.tsx` — `/studio/reportes` sin parámetros
  heredados pinta `<CentroReportes>`. Con `?cat=`, `?rep=`, `?period=`,
  `?src=`, `?desde=`, `?hasta=` o `?moneda=` conserva intacta la central
  anterior. `?cat=con` sigue redirigiendo (SDD-0757). `generateMetadata` solo
  usa el título «Centro de reportes» en la portada limpia; la central heredada
  conserva el título previo «Reportes & Analytics».
- `app/studio/(app)/reportes/layout.tsx` — mantiene el gate `reports` y monta
  `ChromeReportes` (volver al centro, metodología, aviso de desactualizado y
  registro de recientes) con el catálogo ya filtrado por permiso. Si el
  catálogo permitido viene vacío, `ChromeReportes` no resuelve reporte activo,
  no pinta metodología ni chrome y no escribe recientes; nunca cae al catálogo
  completo. La sanitización de favoritos/recientes usa solo los ids del
  catálogo permitido recibido.
- `app/studio/(app)/reportes/_components/CentroReportes.tsx` y
  `CentroReportes.module.css` — catálogo por áreas, buscador instantáneo,
  tabs Todos/Favoritos/Recientes, sidebar de áreas con conteo, quick access de
  los 3 reportes núcleo (flujos de efectivo, balance general, estado de
  resultados), enlace directo y botón de metodología.
- `app/studio/(app)/reportes/_components/MetodologiaDrawer.tsx` — drawer de
  metodología con `DrawerShell` (no hay cálculo ni métrica nueva).
- `app/studio/(app)/reportes/_components/AvisoReporteDesactualizado.tsx` —
  aviso tras 5 min sin recargar (o al volver a la pestaña); «Actualizar datos»
  llama `router.refresh()` sin cambiar la URL: conserva todos los filtros.
- `app/studio/(app)/reportes/_components/ChromeReportes.tsx` — resuelve el
  reporte activo (página formal o central `?cat=&rep=`), muestra volver +
  metodología, registra recientes y monta el aviso.
- `app/studio/(app)/reportes/_components/centro-reportes-preferencias.ts` —
  favoritos y recientes por usuario en `localStorage` con clave
  `dtd-reportes-centro-v1:<huella FNV-1a del userId>` (no guarda el id crudo);
  sanitiza ids desconocidos/duplicados, tope 20 recientes; sin usuario no
  persiste. Solo guarda ids del catálogo, nunca cifras ni datos de negocio.

### 4.2 Reutilización (no duplicar)

- **No se crea un segundo visor ni se copian vistas**: cada entrada enlaza a la
  página o vista existente. Filtros compactos (período/fechas/cuenta/moneda/
  tasa/comparar), tabla, gráficos (`volumeBars`, `Donut`, `Progress`),
  exportaciones CSV/PDF y drill-down al documento original siguen viviendo en
  los componentes actuales del módulo Reportes.
- **Metodología** se consulta bajo demanda en un drawer por reporte; no ocupa
  la pantalla inicial ni duplica el bloque estático «Cómo leer estos reportes»
  de `ModuloReportesView` (se conserva para la central heredada `cat=mod`).
- **Aviso de desactualizado** se implementa con el `<Aviso>` compartido
  (SDD-0628/0747) y `router.refresh()`; no se añade caché ni se reescribe la URL
  (los filtros quedan intactos).
- **Detalle al origen** se mantiene en cada vista existente (drill-down a
  factura, asiento, contenedor, movimiento o cuenta); el drawer de metodología
  lo documenta y no inventa enlaces nuevos.
- **Privacidad visual, menú compacto y panel de conversación** (otros patrones
  AKX) quedan solo como evaluación de brechas según la aprobación adicional;
  no se implementan aquí.

### 4.3 Permisos y aislamiento

- `/studio/reportes` mantiene `requireModuleView("reports")` y
  `denegacionLecturaReportesContables` antes de calcular o pintar.
- El catálogo que recibe la UI se filtra con `listarReportesVisibles` según el
  `getStudioAccess` real; si un rol no lee dinero, la lista visible es 0 aunque
  el módulo esté concedido (prueba explícita).
- El chrome común del layout también recibe solo el catálogo visible; no pinta
  metodología de reportes que el usuario no puede ver.
- Los favoritos/recientes se separan por `userId` de la sesión; en el mismo
  navegador dos usuarios no se mezclan.
- **Observación de verificación para la integración con SDD-0761:** en el
  contrato publicado `permisos` es una lista de permisos requeridos
  (`reports` y `reports.lectura-dinero`). Existe el riesgo de interpretarlos
  con semántica **OR de módulos** (conformarse con ver el módulo `reports`) en
  lugar de exigir además la lectura de dinero. Debe revisarse expresamente en
  la integración con SDD-0761 (buscador universal y memorizados) para no
  mostrar importes ni entradas de reportes a quien no tenga lectura de dinero:
  `puedeVerReporte` es AND fail-closed y las 35 entradas exigen
  `reports.lectura-dinero`, que hoy equivale a rol Contabilidad o
  Administración (`denegacionLecturaReportesContables` + RLS
  `studio_can_read_money()`).
- **Integración SDD-0760 + SDD-0761 aplicada (`task_7416619b60ef`):** el
  buscador universal y los memorizados importan `ReporteDef` y
  `puedeVerReporte` directamente de este catálogo real (sin copias espejo en
  `lib/studio/busqueda/contrato-catalogo.ts`) y usan `listarReportes` en
  `app/studio/(app)/layout.tsx` y `app/studio/(app)/reportes-memorizados/page.tsx`.
  Un rol con vista a `reports` sin lectura de dinero no ve reportes, ni el
  item de navegación «Reportes memorizados», ni contenido/avisos de
  memorizados (fail-closed). Ver spec 0761 §2 y handoff
  `.agents/handoffs/task_7416619b60ef.md`.

### 4.4 Compatibilidad de rutas

- 24 rutas formales (`/studio/reportes/<slug>` y `/studio/reportes/aging?lado=...`)
  sin cambios; `REPORTES_CONTABLES[].href` idéntico al `ruta` del catálogo
  (verificado por prueba).
- 11 rutas de análisis (`/studio/reportes?cat=...&rep=...`) sin cambios.
- Enlaces existentes `?cat=mod&rep=...` (volver desde páginas formales),
  `?cat=con` (redirección SDD-0757) y `?cat=build` (Constructor) siguen
  funcionando; solo `/studio/reportes` limpio cambia a Centro.
- No se tocan `lib/studio/busqueda/`, `lib/studio/reportes-memorizados/` ni el
  botón Buscar de la cabecera (pertenecen al otro constructor).

## 5. Pruebas (datos ficticios)

- `lib/studio/reportes/catalogo-reportes.test.ts` — 24+11, 9 áreas con
  conteos, ids/rutas únicas, rutas iguales al registro, existencia de páginas
  reales, `cat/rep` válidos en `TABS_BY_CATEGORY`, ausencia de moneda/período
  incrustados, permisos fail-closed, búsqueda sin acentos y equivalencia de
  normalización de moneda/tasa/período y del CSV de la vista activa.
- `app/studio/(app)/reportes/__tests__/centro-reportes.test.tsx` — catálogo
  por áreas, quick access, enlaces directos, búsqueda instantánea, favoritos y
  recientes separados por usuario, persistencia, metodología en drawer.
- `.../centro-reportes-preferencias.test.ts` — claves por usuario, sanitización
  de ids/JSON corrupto, tope de recientes, alternancia de favoritos.
- `.../reporte-desactualizado.test.tsx` — aviso tras el umbral, actualización
  con `router.refresh()` sin `push/replace` y conservando los filtros de la
  URL; resolución de ubicación (formal, análisis, `?cat=mod` nulo), chrome con
  catálogo permitido vacío sin metodología y sanitización de favoritos/
  recientes contra el catálogo permitido (no el completo).
- `.../centro-reportes-page.test.tsx` — `/studio/reportes` sin permiso muestra
  aviso y no pinta catálogo; con acceso pinta 35; sin rol contable pinta 0;
  `?cat=op&rep=...`, `?period=` y `?cat=con` conservan el comportamiento previo;
  `generateMetadata` solo titula «Centro de reportes» la portada limpia.
- `.../reutilizacion-reportes.test.tsx` — el visor existente conserva filtro
  compacto de período, tabla, gráfico y exportación CSV.

## 6. Validación y evidencia

Se completa tras ejecutar la validación focal (ver handoff
`.agents/handoffs/task_ba84311b8834.md` para el resultado literal).

- `pnpm test` focal (catálogo + Centro + preferencias + aviso/chrome + página +
  reutilización + pruebas relacionadas del módulo Reportes): **PASÓ**.
- `pnpm typecheck`: ver handoff.
- ESLint focal de los archivos tocados: ver handoff.
- `pnpm sdd:check`, `pnpm docs:check`, `pnpm governance:check`,
  `git diff --check`: ver handoff.
- `pnpm verify` completo y e2e: **NO EJECUTADO** (cambio acotado con validación
  focal; el cierre canónico queda en CI/Dirección).

## 7. Clasificación de gobernanza

- **Cumplimiento:** reutiliza `<Aviso>`, `DrawerShell`, tokens `var(--*)`,
  componentes canónicos; textos en español venezolano con tuteo; no duplica
  cálculos ni exportaciones; sin secretos/PII/datos reales en pruebas.
- **No aplica:** migraciones/RLS; marketing; captura de datos personales
  (solo se guardan ids de catálogo en almacenamiento local del navegador, con
  alcance del propio usuario; no hay envío a terceros).
- **Excepción:** ninguna.
- **No conformidad:** ninguna detectada en el alcance propio.
