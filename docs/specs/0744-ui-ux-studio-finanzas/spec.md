---
sdd: "0744"
title: "Auditoría visual y de accesibilidad de las pantallas financieras de Studio"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-23
updated: 2026-12-23
supersedes: null
superseded_by: null
related: ["0739", "0740", "0687", "0603", "0736"]
confidencialidad: interno
---

# SDD-0744 - Auditoría visual y de accesibilidad de las pantallas financieras de Studio

## Contexto

Sam pidió un chequeo general de UI y UX de la aplicación completa para corregir
detalles que no están cuadrados gráficamente. Esta tarea cubre la superficie
financiera de Studio: Facturación, Tesorería, Reportes, Gastos, Cobranzas,
Contabilidad, CxC/CxP, Fidelización, Fiscal y Financiero China, junto con sus
drawers, modales, tablas, tarjetas, filtros y estados vacíos.

La auditoría revisó escritorio 1440×900, tablet 768×1024, móvil 390×844 y
360×800, además de zoom al 200 %, teclado y overlays. Todo dato usado en
evidencias es sintético o ficticio.

## Alcance

Solo presentación: estilos, estructura visual, semántica ARIA, foco, teclado,
desbordes, alineación, densidad, responsive, contraste y affordances de la
superficie financiera de Studio.

- `app/studio/(app)/facturacion/**`
- `app/studio/(app)/tesoreria/**`
- `app/studio/(app)/reportes/**`
- `app/studio/(app)/gastos/**`
- `app/studio/(app)/cobranzas/**`
- `app/studio/(app)/contabilidad/**`
- `app/studio/(app)/fidelizacion/**`
- `app/studio/(app)/fiscal/**`
- `app/studio/(app)/financiero-china/**`
- `app/studio/(app)/_finanzas/**` (helpers exclusivamente visuales de estas rutas)
- `docs/specs/0744-ui-ux-studio-finanzas/spec.md`
- `.agents/handoffs/task_982d021871f2.md`

No se cambian consultas, cálculos, server actions, RPC, permisos, contratos,
montos, tasas, redondeos, estados ni asientos. No se tocan componentes
compartidos de `app/studio/_components`, layout, tokens, globals, sitio
público, portal, móvil ni migraciones.

## Hallazgos y correcciones

1. **Tablas densas recortadas en pantallas angostas.** Varias tablas de grilla
   fija usaban `overflow: hidden` sin desplazamiento horizontal propio
   (Facturación, Tesorería, Cobranzas, Gastos, Fidelización, Contabilidad y
   Financiero China). Se convierten en regiones desplazables con foco de
   teclado y ancho mínimo interior para leer todas las columnas sin recortes.
2. **Rejillas que desbordaban el viewport móvil.** Grillas con mínimos de
   300–380 px sin `min(100%, …)`, KPIs de Facturación en tres columnas fijas y
   pares 2:1 sin colapso en Reportes. Se vuelven adaptativas o colapsan a una
   columna en anchos angostos.
3. **Editores de líneas en drawers.** Las filas de líneas de Facturación,
   Contabilidad (asiento y extracto) y sus encabezados se comprimían hasta
   volverse inutilizables en 360–390 px. Se convierten en grillas responsivas
   que apilan descripción y controles manteniendo la misma información.
4. **Cabeceras de acciones sin salto de línea.** Cobranzas, Fidelización,
   Retenciones y Recibo tenían grupos de botones que podían exceder el ancho
   móvil. Se permite `flex-wrap`.
5. **Contraste en paneles oscuros.** En Contabilidad > Conciliación, el
   resumen del estado de cuenta de Financiero China y las tiras navy de los
   drawers contables (asiento, extracto y activo fijo), cifras y etiquetas
   sobre fondo navy usaban tokens que se invertían con el tema (ilegibles en
   oscuro o con contraste insuficiente en claro). Se usan los tokens
   `--ink-side*` y `--color-status-success-on-dark` definidos para superficies
   oscuras.
6. **Filas no clicables con flecha de apertura.** Gastos, Libro diario y Libro
   mayor usaban `studio-tracking-row` (que pinta chevron) sin abrir nada. Se
   cambian a `studio-row-hover`, que conserva el hover y el flash de
   trazabilidad sin prometer una acción inexistente.
7. **Semántica de tabs incompleta.** Financiero China, Reportes y el detalle
   de estado de cuenta usaban `role="tablist"`/`role="tab"` sin navegación por
   flechas ni `tabpanel`. Se alinean al patrón de grupo de botones con
   `aria-pressed` que ya usan Facturación, Tesorería, Contabilidad, Gastos y
   Fidelización.
8. **Accesibilidad del detalle de conciliación de estados.** Se elimina el rol
   de botón del contenedor con botones anidados, se ofrece un botón «Ver
   detalle» como parada de teclado de la fila, se etiqueta la búsqueda de match
   manual y se apilan las filas de movimientos/extractos en móvil.
9. **Indicadores y controles.** El selector de moneda de la cuenta corriente
   comunica su estado con `aria-pressed`; las regiones desplazables llevan
   nombre accesible y foco; se conserva el formato de montos existente.
10. **Entradas de foco/teclado y estados.** Las pruebas de regresión cubren
    atributos de región desplazable, grind adaptativa, tokens de contraste,
    semántica de tabs y ausencia de clases de fila clicable en filas pasivas.

## Fuera de alcance detectado

Los defectos que viven en componentes compartidos (`app/studio/_components`),
tokens globales, otras superficies o lógica financiera se registran en el
handoff como fuera de alcance, con ruta y línea, sin editarlos.

## Versionado diario

- `docs/actualizaciones/2026-12-23.json` — versión `2026.12.23.4` para
  SDD-0744 / PR #942 («Auditoría visual y de accesibilidad de finanzas en
  Studio», tipo `correccion`, módulo `Finanzas`, enlace `null`). Se conservan
  `2026.12.23.1` (#940), `2026.12.23.2` (#939) y `2026.12.23.3` (#941) sin
  alterar otros días.
- `lib/studio/actualizaciones/registro.ts` — import estático y entrada del
  archivo `2026-12-23.json`.
- Pruebas de menú y sección (`UltimasActualizaciones.menu.test.tsx`,
  `UltimasActualizaciones.test.tsx`) verifican `.1` a `.4` con localizadores
  fuertes por fila (`closest("li")`) dentro del `tabpanel`;
  `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts` valida el
  registro, el orden y las versiones del día.

## Validación

- Pruebas focales deterministas de DOM/estilo/ARIA de los componentes tocados.
- ESLint y TypeScript de los archivos tocados; `docs:check`, `sdd:check`,
  `components:check` y `governance:check` si aplica.
- Capturas sintéticas fuera del repositorio con datos ficticios. El set
  AFTER cubre 42 vistas en 1440×900, 768×1024, 390×844, 360×800 y zoom 200 %
  equivalente (720×450) para Facturación, en light/dark, tablas desplazadas,
  drawers y panel de detalle China. El set BEFORE es parcial (16 vistas en
  1440×900, 768×1024, 390×844 y 360×800, sin zoom 200 %); no se afirma
  paridad 1:1 entre ambos sets. Las capturas de scroll se tomaron con la región
  en su posición máxima de desplazamiento y diagnóstico en
  `after/scroll-evidence.json`; la captura del drawer de extracto muestra la
  tira navy completa con colores computados finales en
  `after/statement-drawer-contrast.json` (valores de éxito `rgb(110, 231, 168)`;
  etiquetas de filas `rgba(255, 255, 255, 0.88)` y «Cuadra» con
  `--ink-side-soft` `rgba(255, 255, 255, 0.5)`, ≈5,3:1 sobre navy, AA).
- Se registra PASÓ / FALLÓ / NO EJECUTADO / NO DISPONIBLE por comprobación.

## Allowlist

- `app/studio/(app)/_finanzas/finanzas.module.css` (nuevo)
- `app/studio/(app)/facturacion/_components/FacturacionClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceTitularPicker.tsx`
- `app/studio/(app)/facturacion/[code]/page.tsx`
- `app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.tsx`
- `app/studio/(app)/cobranzas/recibo/[code]/page.tsx`
- `app/studio/(app)/gastos/_components/GastosClient.tsx`
- `app/studio/(app)/fidelizacion/_components/FidelizacionClient.tsx`
- `app/studio/(app)/fiscal/_components/WithholdingsView.tsx`
- `app/studio/(app)/fiscal/_components/FiscalClient.tsx`
- `app/studio/(app)/contabilidad/_components/ContabilidadClient.tsx`
- `app/studio/(app)/contabilidad/_components/PlanCuentasTab.tsx`
- `app/studio/(app)/contabilidad/_components/LibroDiarioTab.tsx`
- `app/studio/(app)/contabilidad/_components/LibroMayorTab.tsx`
- `app/studio/(app)/contabilidad/_components/ActivosFijosTab.tsx`
- `app/studio/(app)/contabilidad/_components/AssetDrawer.tsx`
- `app/studio/(app)/contabilidad/_components/ConciliacionTab.tsx`
- `app/studio/(app)/contabilidad/_components/ReportesTab.tsx`
- `app/studio/(app)/contabilidad/_components/EntryDrawer.tsx`
- `app/studio/(app)/contabilidad/_components/StatementDrawer.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.tsx`
- `app/studio/(app)/financiero-china/_components/FinancieroChinaClient.tsx`
- `app/studio/(app)/financiero-china/_components/LedgerTab.tsx`
- `app/studio/(app)/financiero-china/_components/ChargesTab.tsx`
- `app/studio/(app)/financiero-china/_components/ReconciliationTab.tsx`
- `app/studio/(app)/financiero-china/_components/StatementDetail.tsx`
- `app/studio/(app)/financiero-china/_components/PartnerAlertsBanner.tsx`
- Pruebas de regresión nuevas:
  - `app/studio/(app)/facturacion/_components/FacturacionClient.layout.test.tsx`
  - `app/studio/(app)/tesoreria/_components/TesoreriaClient.layout.test.tsx`
  - `app/studio/(app)/cobranzas/_components/CobranzasClient.layout.test.tsx`
  - `app/studio/(app)/gastos/_components/GastosClient.layout.test.tsx`
  - `app/studio/(app)/fidelizacion/_components/FidelizacionClient.layout.test.tsx`
  - `app/studio/(app)/reportes/_components/ReportesClient.layout.test.tsx`
  - `app/studio/(app)/contabilidad/__tests__/finanzas-layout.test.tsx`
  - `app/studio/(app)/financiero-china/_components/FinancieroChina.layout.test.tsx`
- `docs/actualizaciones/2026-12-23.json` (versión diaria `2026.12.23.4`;
  conserva `.1` de #940, `.2` de #939 y `.3` de #941)
- `lib/studio/actualizaciones/registro.ts`
- Pruebas de actualizaciones/menú/sección:
  - `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
  - `app/studio/_components/wiring/__tests__/UltimasActualizaciones.menu.test.tsx`
  - `app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`
- `docs/specs/0744-ui-ux-studio-finanzas/spec.md`
- `docs/specs/README.md` (índice generado por `docs:index`)
- `.agents/handoffs/task_982d021871f2.md`
