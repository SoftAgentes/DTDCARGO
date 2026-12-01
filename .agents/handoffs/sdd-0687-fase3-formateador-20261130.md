# SDD-0687 fase 3: formateador único

- Owner: Worker `worker-0687-fase3` (subagente lanzado por el Director, Dir_DTD).
- Worktree: `agent-adf39b63551947787` (worktree del harness).
- Rama: `SoftAgentes/0687-fase3-formateador-desde-main`, desde `origin/main` `d04ceab7b`; trae `main` `8d79e4529` (#843, #844) por merge.
- SDD: 0687, §5 fila 3, §5.4, §6, §9; enmienda propia §15 (allowlist exacta).
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge, sin
  publicar, sin producción, sin migraciones, sin datos reales.

## OBJETIVO ORIGINAL

`lib/money.ts` pasa a `1.234,50`; formateadores de número, tasa y medida; cabecera
con la decisión nueva; los formateadores propios de la fila 3 reexportan o usan el
helper; prueba servidor vs navegador y contrato de la versión de ICU. Decisiones
de §9 con la opción A (1A elegida por Sam; 3, 5, 7 y 8 «A por defecto, Sam puede
cambiar antes de publicar»). §5.4 salida A. `NaN` → «—».

## COMPLETADO

- `lib/shared/cifras.ts`: salida nueva (`fmtUsd`, `fmtAmount`, `fmtUsdCompact`,
  `fmtMonto`, `fmtNumero`, `fmtNumeroCompacto`, `fmtTasa`, `fmtMedida`,
  `SIN_DATO`). ICU `es-VE` fijo con `useGrouping: "always"` solo para dígitos y
  separadores; el helper pone símbolo, signo ASCII delante (`-$1.234,50`, sin
  signo si redondea a cero) y sufijo compacto. Acepta decimal de máquina en
  texto y lo formatea exacto (Intl.NumberFormat v3), sin pasar por `number`.
- `lib/money.ts`: fachada que reexporta; cabecera reescrita con la decisión del
  2026-11-20 y las A por defecto.
- Formateadores propios de la fila 3 migrados: `equivalente-bs` (`fmtTasa`
  reexportado), `cbm` (`formatCbm` delega en `fmtMedida`; `locale` distinto de
  `es-VE` queda `@deprecated`), `i18n/format` (decisión 3 A), `portal-types`,
  `costing/types`, `agent-types` (costo y tokens; la latencia queda para la
  fase 4), `nomina/ficha-empleado`, `annual-billing`, `rate-types`,
  `expense-types`.
- Prueba servidor vs navegador: tabla fija de 37 filas (cero, negativo, miles,
  millones, texto exacto, compacto, NaN/infinito/null/vacío, tasa, medida) en
  `lib/shared/__tests__/cifras-salida.casos.ts`, corrida en Node
  (`cifras-salida.test.ts`) y en navegador (`e2e/cifras-servidor-navegador.spec.ts`).
- Contrato de ICU: mayor 78 exigido; medido ICU 78.3 en Node 24.22.3 (versión
  del CI, `npx node@24.22.3`) y en Node 26.13.1 (local).
- 41 archivos de prueba con la expectativa de salida actualizada (lista exacta
  en §15.4 de la spec). Las aserciones negativas también se convirtieron para
  que sigan mirando algo (por ejemplo `/9\.876/` en CRM).
- Enmienda §15 en la spec con decisiones, efectos y allowlist.

## VALIDACIÓN

Enfocadas (sobre la cabeza de la rama):

- PASÓ `vitest` de `cifras-salida.test.ts`, `money.test.ts` y `cifras.test.ts`: 221 de 221.
- PASÓ `vitest` de los 39 archivos que rompió el cambio de formato, ya
  actualizados: 595 de 595.
- PASÓ `playwright test e2e/cifras-servidor-navegador.spec.ts` (con `BASE_URL`
  ficticio y sin servidor): Chromium, Chrome móvil y WebKit, 3 de 3.
- PASÓ `pnpm typecheck`; PASÓ `eslint` sobre los archivos tocados (0 errores).
- PASÓ `pnpm docs:check` (697 specs) y `pnpm sdd:check` (sin números repetidos).

`pnpm verify` (2026-12-01, 00:00-00:40 de Caracas), exit 1:

- PASÓ harness, lint, rsc-boundary, typecheck, edge-functions, docs:check,
  numbering, feature-constants, components:check, governance:check,
  pending-migration-symbols y build.
- FALLÓ test: 1 de 23.321 en cada intento, distinto cada vez. Primero, el
  mutante «el gasto del mes en UTC» de `chatwoot-bot.migration.test.ts`. En el
  reintento, el mutante N1 de `kpi-cifra-en-tinta-contract.test.tsx`, que se
  cortó por tiempo a los 22,9 s. Los dos pasan solos, 55 de 55, sin cambiar nada.
  Ninguno toca archivos de esta rama: es ruido de carga o de reloj, no una regresión.
- FALLÓ e2e: `ficha-chat.spec.ts` (la cabecera CSP `frame-ancestors` del chat
  no estaba en el `next dev` del worktree, en los tres navegadores) y
  `cbm-ayuda.spec.ts` (inestable en WebKit). Esta rama no toca cabeceras, la
  configuración de Next ni la ayuda del CBM. `cifras-servidor-navegador.spec.ts`
  pasó en los tres navegadores, también con el servidor de la app.
- NO EJECUTADO: migrations-applied (el worktree no tiene `.env.local`),
  sql-tests y schema-rebuild (Docker no está disponible). Esta rama no trae SQL.
- Una corrida anterior de verify se cortó por el límite de tiempo después de
  que el equipo se suspendiera (hubo pruebas con duraciones de varias horas).
  Se descartó y se mataron sus procesos huérfanos.

Ronda de la revisión (2026-12-01, después del merge de `8d79e4529`):

- PASÓ `vitest` de `lib/shared`, `lib/money.test.ts`, `lib/studio/pdf`,
  `lib/portal`, los avisos de pago reportado, WhatsApp del estimado,
  rendiciones y `app/m`: 2.319 de 2.319 en 125 archivos. Incluye
  `cifras-formateadores-propios.test.ts` (10 pruebas).
- PASÓ `eslint` sobre los archivos tocados, `pnpm typecheck`, `pnpm docs:check`
  y `pnpm sdd:check`.
- NO EJECUTADO en esta ronda: `pnpm verify` completo (no lo pidió el Director).

Mutante verificado: cambiar `LOCALE_SALIDA` a `en-US` rompe 26 de 44 pruebas de
`cifras-salida.test.ts` y la prueba de navegador en Chromium; restaurado.

## COMMITS

- `3fb884c22` feat(studio): formateador único (producto y pruebas nuevas).
- `df1c92c13` test(studio): expectativas de salida en 1.234,50.
- `cb06167ed` docs(sdd): enmienda §15 y handoff.
- `2068bd02d` docs(sdd): resultados de verify.
- Ronda de la revisión (2026-12-01): merge de `main` `8d79e4529`, prueba
  de las notas tras #844, pruebas directas de los formateadores reescritos,
  §15.3 completa y condición de publicación.

## PR / BRANCH

Rama `SoftAgentes/0687-fase3-formateador-desde-main`, PR #845 a `main`.

## HANDOFF AL DIRECTOR

Falta la revisión independiente y el CI verde en la cabeza exacta. No se
fusiona ni se publica sola: deja pantallas mezcladas hasta la fase 4 (ver
pendientes). Las decisiones 3, 5, 7 y 8 van con la opción A por defecto, y Sam
puede cambiarlas.

## Cambios visibles a revisar (efecto de esta fase)

- `formatAnnualUsd`: el negativo deja U+2212 (`−$0,01`) por guion ASCII (`-$0,01`).
- `fmtUsdFicha` (ficha del empleado): `USD 1.234,50` → `$1.234,50`.
- `formatInvoiceAmount(NaN)`: `CNY 0.00` → `CNY —`.
- `fmtUsd(NaN | undefined)`: `$0.00` → `—` en todas las pantallas que lo usan.
- `formatCurrency` en zh-CN: `US$12,323.50` → `$12.323,50` (decisión 3 A).
- Salidas de la fase 5 que cambian solas por usar `fmtUsd`/`fmtAmount`/
  `formatInvoiceAmount` (no se tocaron sus archivos): correo de resolución de
  reporte de pago, texto de WhatsApp del estimado (`lib/studio/quote-types.ts`),
  rendición imprimible (`lib/studio/renditions/printable.ts`), correo y
  Telegram a admins por pago reportado (`lib/studio/payment-report-notify.ts:62`)
  y WhatsApp del recibo del empleado (`app/m/emp/_components/ReciboTab.tsx:270`,
  fase 6). Inventario completo en §15.3 de la spec. El PDF de estado de cuenta
  ya no cambia: desde #844 sus notas usan el formateador del PDF.

## PENDIENTES DE ESTA TAREA

- Revisión independiente (la lanza el Director) y CI verde en la cabeza exacta.
- Sam puede cambiar las decisiones 3, 5, 7 y 8 antes de publicar.
- Condición de publicación aceptada por el Director el 2026-12-01 (§15.3.1):
  `main` no se publica con esta fase hasta cerrar la fase 4 y las salidas de
  §15.3, o devolverlas a su formato viejo.
- La prueba servidor-navegador es NO DISPONIBLE en CI y Firefox no se probó (§15.3.2).
- **Pantallas mezcladas hasta la fase 4/5** (no se publica esta fase sola):
  - `app/studio/(app)/reportes/embarques-sin-facturar/page.tsx` y
    `app/studio/(app)/direccion/_components/SinFacturarCard.tsx`: KPI con
    `fmtTotalUsd` propio en en-US y filas con `fmtUsd` nuevo. Arreglo de una
    línea: `fmtUsd(importe)` acepta el decimal exacto en texto.
  - PDF de estado de cuenta: todo en `USD 1,234.50` hasta la fase 5 y la
    decisión 4 (difiere de la pantalla).
  - `TesoreriaClient.tsx`, `contabilidad/_components/format.ts` y
    `receipts/receipt-template.ts` (formateador propio `fmtAmount` en en-US).

## Archivos que la fase 4 debe tocar

Criterio de §1: archivos de producto (`app/`, `lib/`, `components/`, sin
pruebas) que aún contienen `"en-US"` o `toFixed(`. 152 archivos, 68 con en-US.
`toFixed` incluye usos de máquina (redondeo, serialización, coordenadas) que no
son pantalla: la fase 4 debe clasificar cada uno al congelar su contrato. No
incluye `toLocaleString()` sin locale ni formateadores propios sin en-US.
Los marcados fase 5/6 son de esas fases según §5.

**Fase 5 · lib/studio (PDF, correos, recibos, CSV)**
- `lib/studio/collections-actions.ts` (toFixed)
- `lib/studio/export/comercial-csv.ts` (toFixed)
- `lib/studio/export/operativo-csv.ts` (toFixed)
- `lib/studio/invoice-mail-vars.ts` (toFixed)
- `lib/studio/packing-list-notify.ts` (toFixed)
- `lib/studio/pdf/estado-de-cuenta-pdf.tsx` (en-US)
- `lib/studio/pdf/factura-pdf.tsx` (en-US)
- `lib/studio/pdf/pdf-doc.tsx` (en-US)
- `lib/studio/pdf/recibo-pdf.tsx` (en-US)
- `lib/studio/receipts/receipt-template.ts` (en-US)
- `lib/studio/reports/builder-types.ts` (toFixed)

**Portal (fase 6)**
- `app/portal/(app)/_components/PortalDashboardNorte.tsx` (toFixed)
- `app/portal/(app)/compras/[code]/_components/PackingListDelProveedor.tsx` (en-US)
- `app/portal/(app)/compras/[code]/documento/DocumentReviewClient.tsx` (toFixed)
- `app/portal/(app)/compras/[code]/page.tsx` (en-US)
- `app/portal/(app)/envios/[code]/_components/PortalShipmentDetailNorte.tsx` (en-US+toFixed)
- `app/portal/(app)/facturas/[code]/_components/PendingInvoiceGate.tsx` (en-US)
- `app/portal/(app)/facturas/[code]/aceptar/page.tsx` (en-US+toFixed)
- `app/portal/(app)/facturas/[code]/comprobante/page.tsx` (toFixed)
- `app/portal/(app)/facturas/[code]/page.tsx` (toFixed)
- `app/portal/(app)/perfil/PortalAddresses.tsx` (toFixed)
- `lib/portal/payment-report-commands.ts` (toFixed)
- `lib/portal/portal-avisos.ts` (en-US)

**Studio · _components**
- `app/studio/_components/ui/NumericInput.tsx` (toFixed)
- `app/studio/_components/wiring/ProfileModal.tsx` (toFixed)

**Studio · admin**
- `app/studio/(app)/admin/_components/ContainerTypesCatalog.tsx` (toFixed)
- `app/studio/(app)/admin/agentes/_components/RunAgentModal.tsx` (toFixed)
- `app/studio/(app)/admin/oficina-virtual/vista/page.tsx` (toFixed)

**Studio · bitacora**
- `app/studio/(app)/bitacora/_components/TaskCollabSection.tsx` (toFixed)

**Studio · bugs**
- `app/studio/(app)/bugs/_components/BugDrawer.tsx` (toFixed)
- `app/studio/(app)/bugs/_components/BugStats.tsx` (toFixed)

**Studio · clientes**
- `app/studio/(app)/clientes/[markbox]/estado-de-cuenta/page.tsx` (en-US)
- `app/studio/(app)/clientes/_components/ClientDrawer.tsx` (toFixed)
- `app/studio/(app)/clientes/_components/DeliveryAddressesCard.tsx` (toFixed)

**Studio · cn**
- `app/studio/(app)/cn/actions.ts` (toFixed)

**Studio · cobranzas**
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.tsx` (en-US)
- `app/studio/(app)/cobranzas/_components/CobranzasClient.tsx` (en-US)
- `app/studio/(app)/cobranzas/_components/IdentifyPaymentDrawer.tsx` (en-US)
- `app/studio/(app)/cobranzas/_components/PendingReportsNotice.tsx` (en-US)
- `app/studio/(app)/cobranzas/actions.ts` (toFixed)

**Studio · contabilidad**
- `app/studio/(app)/contabilidad/_components/format.ts` (en-US)
- `app/studio/(app)/contabilidad/actions.ts` (toFixed)

**Studio · costing**
- `app/studio/(app)/costing/_components/CostEditorDrawer.tsx` (toFixed)
- `app/studio/(app)/costing/_components/CostingClient.tsx` (toFixed)

**Studio · cotizador**
- `app/studio/(app)/cotizador/[code]/page.tsx` (en-US+toFixed)
- `app/studio/(app)/cotizador/_components/CotizadorClient.tsx` (en-US)
- `app/studio/(app)/cotizador/_components/QuoteDrawer.tsx` (en-US)
- `app/studio/(app)/cotizador/actions.ts` (toFixed)

**Studio · crm**
- `app/studio/(app)/crm/_components/DireccionTab.tsx` (toFixed)

**Studio · dashboard**
- `app/studio/(app)/dashboard/_components/RecentQuotesCard.tsx` (en-US)

**Studio · debug**
- `app/studio/(app)/debug/_components/SeaRatesTab.tsx` (en-US)

**Studio · despacho**
- `app/studio/(app)/despacho/_components/ActiveOdsPanel.tsx` (toFixed)
- `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx` (toFixed)
- `app/studio/(app)/despacho/_components/DispatchQueueTable.tsx` (toFixed)
- `app/studio/(app)/despacho/actions.ts` (toFixed)
- `app/studio/(app)/despacho/dashboard/_components/DispatchDashboardClient.tsx` (toFixed)

**Studio · direccion**
- `app/studio/(app)/direccion/_components/FinanceHealthCard.tsx` (toFixed)
- `app/studio/(app)/direccion/_components/SinFacturarCard.tsx` (formateador propio en-US a mano, sin `"en-US"`)

**Studio · embarques**
- `app/studio/(app)/embarques/_components/FacturarContenedor.tsx` (toFixed)
- `app/studio/(app)/embarques/_components/ShipmentDetailDrawer.tsx` (toFixed)

**Studio · facturacion**
- `app/studio/(app)/facturacion/[code]/page.tsx` (en-US+toFixed)
- `app/studio/(app)/facturacion/_components/FacturacionClient.tsx` (en-US)
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx` (en-US)
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx` (en-US)
- `app/studio/(app)/facturacion/_components/StudioInvoicePaymentReports.tsx` (en-US)

**Studio · fidelizacion**
- `app/studio/(app)/fidelizacion/_components/FidelizacionClient.tsx` (toFixed)
- `app/studio/(app)/fidelizacion/actions.ts` (toFixed)

**Studio · financiero-china**
- `app/studio/(app)/financiero-china/_components/ChargesTab.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/ClaimOffsetsTab.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/ConversionsTab.tsx` (en-US+toFixed)
- `app/studio/(app)/financiero-china/_components/CreditNoteDrawer.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/ImportStatementDrawer.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/LedgerTab.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/PartnerAlertsBanner.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/ReconciliationTab.tsx` (en-US)
- `app/studio/(app)/financiero-china/_components/StatementDetail.tsx` (en-US)

**Studio · fiscal**
- `app/studio/(app)/fiscal/_components/FiscalClient.tsx` (en-US+toFixed)
- `app/studio/(app)/fiscal/_components/WithholdingDrawer.tsx` (en-US)
- `app/studio/(app)/fiscal/_components/WithholdingsView.tsx` (en-US+toFixed)

**Studio · marketing**
- `app/studio/(app)/marketing/noticias-web/_components/Step3Article.tsx` (toFixed)

**Studio · naviera**
- `app/studio/(app)/naviera/_components/AssignCargoDrawer.tsx` (toFixed)
- `app/studio/(app)/naviera/_components/ConsolidationDrawer.tsx` (toFixed)
- `app/studio/(app)/naviera/_components/ContainerIsoView.tsx` (toFixed)
- `app/studio/(app)/naviera/_components/NavieraClient.tsx` (toFixed)

**Studio · ordenes-compra**
- `app/studio/(app)/ordenes-compra/_components/OrdenesCompraClient.tsx` (en-US)
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx` (en-US)

**Studio · ordenes-venta**
- `app/studio/(app)/ordenes-venta/_components/OrdenesVentaClient.tsx` (en-US)
- `app/studio/(app)/ordenes-venta/_components/OvDrawer.tsx` (en-US)

**Studio · proveedores**
- `app/studio/(app)/proveedores/_components/ProveedoresClient.tsx` (en-US)
- `app/studio/(app)/proveedores/_components/ReclamosTab.tsx` (en-US)
- `app/studio/(app)/proveedores/_components/ScorecardTab.tsx` (en-US+toFixed)

**Studio · reclamos**
- `app/studio/(app)/reclamos/_components/ReclamosClient.tsx` (en-US)

**Studio · reportes**
- `app/studio/(app)/reportes/_components/BuilderView.tsx` (en-US+toFixed)
- `app/studio/(app)/reportes/_components/ReportesClient.tsx` (en-US)
- `app/studio/(app)/reportes/_components/charts.tsx` (toFixed)
- `app/studio/(app)/reportes/embarques-sin-facturar/page.tsx` (formateador propio en-US a mano, sin `"en-US"`)

**Studio · seniat**
- `app/studio/(app)/seniat/_components/CostHelpers.tsx` (toFixed)
- `app/studio/(app)/seniat/_components/CreateFilingDrawer.tsx` (en-US+toFixed)
- `app/studio/(app)/seniat/_components/CustomsAgentsTab.tsx` (toFixed)
- `app/studio/(app)/seniat/_components/CustomsFilingsList.tsx` (en-US)
- `app/studio/(app)/seniat/_components/CustomsKpis.tsx` (en-US)
- `app/studio/(app)/seniat/_components/CustomsTaxTab.tsx` (en-US+toFixed)
- `app/studio/(app)/seniat/_components/FilingDetailDrawer.tsx` (en-US+toFixed)

**Studio · tarifas**
- `app/studio/(app)/tarifas/_components/TarifasClient.tsx` (toFixed)

**Studio · tesoreria**
- `app/studio/(app)/tesoreria/_components/BillDrawer.tsx` (en-US)
- `app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx` (en-US)

**Studio · tms**
- `app/studio/(app)/tms/_components/DriversTab.tsx` (toFixed)
- `app/studio/(app)/tms/_components/FleetTab.tsx` (toFixed)
- `app/studio/(app)/tms/_components/GpsLiveTab.tsx` (toFixed)
- `app/studio/(app)/tms/_components/IncidentsTab.tsx` (en-US)
- `app/studio/(app)/tms/_components/RouteDrawer.tsx` (toFixed)

**Studio · tracking**
- `app/studio/(app)/tracking/[id]/_components/ChangeDestinationModal.tsx` (toFixed)
- `app/studio/(app)/tracking/_components/MapaPacifico.tsx` (toFixed)

**Web pública (fase 6) · components**
- `components/CalculadoraForm.tsx` (en-US+toFixed)
- `components/CbmExplicador.tsx` (toFixed)
- `components/FclCalculator.tsx` (en-US)
- `components/TarifasTabs.tsx` (en-US)
- `components/UltimoKmCalculator.tsx` (toFixed)
- `components/document-import/DocumentCalculator.tsx` (en-US)
- `components/document-import/DocumentEditor.tsx` (en-US)

**app/m (fase 6)**
- `app/m/ve/bodeguero/_components/BodegueroClient.tsx` (toFixed)
- `app/m/ve/camionero/_components/CamioneroClient.tsx` (toFixed)
- `app/m/ve/camionero/_components/CurrentDelivery.tsx` (toFixed)

**app/p (fase 6)**
- `app/p/[token]/PackingListDocumentPreview.tsx` (toFixed)
- `app/p/[token]/PackingListFormSection.tsx` (en-US)
- `app/p/[token]/SupplierUploadSection.tsx` (toFixed)
- `app/p/[token]/provider-format.ts` (en-US; decisión 10, conserva idioma del proveedor)

**lib (resto)**
- `lib/calculadora.ts` (toFixed)
- `lib/marca/catalog-types.ts` (toFixed)
- `lib/news/ceo-brief.ts` (toFixed)
- `lib/public/cotizador-flete.ts` (en-US; texto de WhatsApp, fase 5)
- `lib/shared/fechas-caracas.ts` (en-US; fechas, no cifras)
- `lib/shared/fx.ts` (toFixed)
- `lib/studio/agent-types.ts` (toFixed; `formatLatency`)
- `lib/studio/agents/runtime/errors.ts` (toFixed)
- `lib/studio/dashboard/dashboard-kpi-queries.ts` (toFixed)
- `lib/studio/destination-change.ts` (toFixed)
- `lib/studio/direccion/queries.ts` (en-US+toFixed)
- `lib/studio/document-import/estimate.ts` (toFixed)
- `lib/studio/document-import/export.ts` (toFixed; CSV, fase 5)
- `lib/studio/document-import/pdf.tsx` (toFixed; PDF, fase 5)
- `lib/studio/documents/types.ts` (toFixed)
- `lib/studio/fiscal/types.ts` (toFixed)
- `lib/studio/fx/bcv-parser.ts` (en-US; lector de terceros, excepción de §6)
- `lib/studio/hooks/use-geolocation.ts` (toFixed)
- `lib/studio/journal-types.ts` (toFixed)
- `lib/studio/naviera/types.ts` (toFixed)
- `lib/studio/naviera/zones.ts` (toFixed)
- `lib/studio/payment-types.ts` (toFixed)
- `lib/studio/price-books/price-book-types.ts` (toFixed)
- `lib/studio/quote-types.ts` (toFixed)
- `lib/studio/rate-snapshots/sin-facturar.ts` (toFixed)
- `lib/studio/shipment-document-types.ts` (toFixed)
- `lib/studio/treasury/types.ts` (toFixed)

## FUERA DE ALCANCE DETECTADO

- `app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx`, `SinFacturarCard.tsx`
  y `embarques-sin-facturar/page.tsx` tienen formateadores propios que el grep
  de §1 no ve (no dicen `"en-US"`); conviene que el contrato de la fase 4 los
  cuente por patrón (`replace(/\B(?=(\d{3})+(?!\d))/g, ",")`).
- `formatCbm` lo llaman con `locale: "en-US"` cuatro sitios del Portal y del
  enlace de proveedores (fase 6) y con `zh-CN` `WarehouseKpis.tsx` (fase 4).

## Impacto documental

- Spec 0687: enmienda §15 (decisiones aplicadas, efectos en fase 5 y allowlist).
- `lib/money.ts`: cabecera reescrita (sustituye la decisión del 2026-08-11).
- No aplica a NUM-01 ni al registro de gobernanza: la salida no cambia la
  política de entrada; la regla de salida ya estaba en §4 de la spec.
