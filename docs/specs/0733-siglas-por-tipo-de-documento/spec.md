---
sdd: "0733"
title: "Siglas por tipo de documento: configuración en Ajustes, correlativo por tipo sin año e históricos inmutables"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0728", "0061", "0071", "0072", "0041", "0044", "0024", "0125", "0113", "0208"]
confidencialidad: interno
---

# SDD-0733 - Siglas por tipo de documento

> Generaliza la numeración configurable de SDD-0728 (nota de entrega `NT`) a
> todos los tipos de documento implementados en el modelo. Cada tipo tiene su
> sigla (prefijo) y su relleno de ceros en Administración › Numeración de
> documentos, con correlativo independiente por tipo y por empresa, sin año en
> el código visible (`PR-0001`, `OR-0002`, `NT-0007`…).

## Decisión aprobada

Mapa aprobado por Sam el 2026-12-21 (registrado como `DTD-AGT-010`):

| Tipo de documento | Clave interna | Sigla por defecto | Implementación actual |
|---|---|---|---|
| Cotización / presupuesto | `quote` | `PR` | `quotes.quote_code` (RPC `next_estimate_code` / `next_quote_code`) |
| Orden de venta | `sales_order` | `OR` | `sales_orders.sales_order_code` (`next_sales_order_code`) |
| Orden de despacho | `dispatch_order` | `OD` | `dispatch_orders.order_code` (`next_dispatch_order_code`) |
| Factura | — | `FA` | **Pendiente**: no existe un tipo de factura fiscal separado en el modelo |
| Nota de entrega | `invoice` | `NT` | `invoices.invoice_code` (`next_invoice_code`, ya NT desde SDD-0728) |
| Orden de compra | `purchase_order` | `OC` | `purchase_orders.purchase_order_code` (`next_purchase_order_code`) |
| Nota de crédito | — | `NC` | **Pendiente**: no existe nota de crédito de cliente con correlativo |
| Nota de débito | — | `ND` | **Pendiente**: no existe nota de débito de cliente con correlativo |
| Recibo de cobro | `payment_receipt` | `RC` | `payment_receipts.receipt_code` (`next_receipt_code`) |
| Orden de pago | `supplier_payment` | `OP` | `supplier_payments.payment_code` (`next_payment_order_code`) |

Los tres tipos sin implementación (`FA`, `NC`, `ND`) quedan documentados como
pendientes; no se crea funcionalidad nueva fuera de alcance. El código CXP de
facturas de proveedor (`supplier_bills.bill_code`) no forma parte del mapa y no
cambia.

## Alcance

### Modelo mínimo y migración 0603 (aplicada en producción 2026-12-22)

- Nueva tabla `public.tenant_document_numbering` con
  `(tenant_id, doc_type, prefix, padding, created_at, updated_at)`, PK
  `(tenant_id, doc_type)`, `doc_type` restringido a los 7 tipos implementados,
  `prefix` con formato `^[A-Z][A-Z0-9]{0,7}$` y `padding` entre 1 y 6.
  RLS: `SELECT` para miembros del tenant (`get_user_tenant_id()`); escritura
  solo por RPC `security definer`. `authenticated` no escribe la tabla directo.
- La migración `0603_siglas_por_tipo_documento.sql` migra la configuración
  vigente de `tenants.invoice_code_prefix/padding` al tipo `invoice` (preserva
  el prefijo/relleno que cada tenant ya tuviera; default `NT`/4) y mantiene
  ambas columnas sincronizadas para compatibilidad con la app anterior.
- `next_document_code_for(tenant, doc_type)` es el motor interno común: resuelve
  sigla/relleno de la tabla o del mapa por defecto y calcula `max(correlativo
  numérico final) + 1` entre TODOS los códigos históricos de la tabla del tipo
  y del tenant (incluidos `Q-AAAA-NNNN`, `EST-AAAA-NNNN`, `OV-AAAA-NNNN`,
  `OD-AAAA-NNNN`, `F-AAAA-NNNN`, `OC-AAAA-NNNN`, `CA####`, `R-AAAA-NNNN`,
  `OP-AAAA-NNNN`). Excluye códigos demo `F-AAAA-Dnn` (no terminan en
  correlativo puro).
- Se conservan EXACTAMENTE las firmas y permisos de las RPC existentes
  (`next_quote_code`, `next_estimate_code`, `next_sales_order_code`,
  `next_dispatch_order_code`, `next_invoice_code`, `next_purchase_order_code`,
  `next_receipt_code`, `next_payment_order_code`), ahora delegando en el motor
  general. `next_dispatch_order_code` mantiene la validación de membresía
  (`auth.uid()` en `user_tenants`) y `next_quote_code` restaura
  `assert_tenant_match(p_tenant_id)` (0012): un tenant no puede numerar ni leer
  correlativos de otro.
- `next_document_code_for` toma un advisory lock transaccional por
  tenant+tipo (`pg_advisory_xact_lock(733, hashtext(tenant || ':' || tipo))`):
  serializa a los llamadores SQL que generan el código e insertan en la misma
  transacción (`bodeguero_split_p2`, cobros/pagos atómicos) hasta el COMMIT.
  En altas de la app (RPC y luego insert en otro request) el `unique
  (tenant_id, código)` de cada tabla es la barrera y la server action reintenta
  ante `23505` hasta 3 intentos (mismo patrón de SDD-0728): OV, OC, OD,
  cotizaciones (Studio y Portal) y recibo sin identificar. Riesgo residual: si
  3 altas concurrentes chocan seguidas, la cuarta devuelve error explícito sin
  duplicar; la vista previa de Ajustes es un SELECT max+1 sin reserva y puede
  quedar desactualizada, por diseño.
- `bodeguero_split_p2` (0288) deja de generar `OD-AAAA-NNNN` inline y usa el
  correlativo configurable del tipo `dispatch_order` (bajo el mismo lock).
- `update_document_numbering_settings(p_tenant_id, p_doc_type, p_prefix,
  p_padding)` es la RPC admin-only de guardado: valida `auth.uid()` como admin
  activo del tenant indicado (no elige un tenant por orden de filas), valida
  tipo/sigla/relleno, bloquea la fila de `tenants`, upserta la configuración,
  sincroniza `tenants.invoice_code_prefix/padding` cuando el tipo es `invoice`,
  y audita con `append_audit_event` en la misma transacción
  (`document_numbering_updated`).
- `update_invoice_numbering_settings(p_tenant_id, p_prefix, p_padding)` se
  conserva como wrapper compatible de SDD-0728 sobre el tipo `invoice`.
- **Migrate-first:** la 0603 se aplicó en producción el 2026-12-22 00:40:05 UTC
  con OK nominal de Sam del 2026-12-21 y el runbook
  `docs/runbooks/aplicar-migraciones-prod.md`: versión del ledger
  `20261222004005`, md5 `3cf1e7e15d78cc1270dbb9eec059a5a1`, 26434 bytes,
  `created_by=servidor-propio:psql:SDD-0733`, 588 filas en el ledger, evidencia
  en `/srv/ops/evidencias/apply-0603-dtd-cargo-20261222T004004Z`. La espera y
  sus degradaciones se retiraron y quedó sellada con `ledger` exacta en
  `supabase/migrations.lock.json`. La lectura de Ajustes conserva como fallback
  defensivo la configuración de la nota de entrega de la 0601 en
  `tenants.invoice_code_prefix/padding` y los defaults del mapa para los demás
  tipos si la tabla no está disponible.
- **Idempotencia:** la política RLS se crea con `drop policy if exists` previo;
  re-aplicar la 0603 no falla, no duplica la policy y conserva configuración,
  filas y auditoría.
- **Orden de despliegue (app anterior viva):** primero se despliega la app con
  validadores tolerantes (acepta el código histórico `R-AAAA-NNNN` y el nuevo
  `PREFIJO-NNNN`, y los regex de OV/OC/OP aceptan cualquier sigla configurable);
  después se aplica la 0603. Mientras no se aplica, `next_receipt_code` sigue
  emitiendo `R-AAAA-NNNN` y la app tolerante lo acepta; al aplicarla, los
  recibos nuevos salen `RC-NNNN` y la app tolerante también los acepta. La
  migración no cambia ningún validador existente (solo agregadores de
  correlativo y configuración); aplicarla antes de desplegar la app tolerante
  rompería a la app vieja, cuyos validadores de recibo solo aceptan `R-`.
- Sam dio OK nominal el 2026-12-21 nombrando `0603_siglas_por_tipo_documento` y
  el servidor; se aplicó con `docs/runbooks/aplicar-migraciones-prod.md` y se
  verificó en solo lectura que PostgREST ve la tabla y las funciones de
  numeración. Queda fusionar la PR y publicar, a cargo del Director.

### Inmutabilidad y correlativo

- El código emitido se asigna al crear el documento y se persiste en su tabla
  (`quote_code`, `sales_order_code`, `order_code`, `invoice_code`,
  `purchase_order_code`, `receipt_code`, `payment_code`). Ninguna pantalla, PDF
  ni RPC lo recalcula o renumera con la configuración vigente: cambiar una
  sigla o el relleno en Ajustes solo afecta a documentos NUEVOS. Las filas
  históricas conservan su formato original.
- El correlativo es independiente por tipo de documento y por tenant. Cada
  tabla conserva su `unique (tenant_id, código)` como barrera de duplicados.
- El consecutivo por tipo continúa tras el mayor correlativo numérico existente
  de ese tenant en ese tipo (incluidas las series históricas con año), así no
  reinicia en 1 ni reemite un número ya usado, y no choca con la serie `NT` de
  notas de entrega ni con los códigos demo `F-AAAA-Dnn`.
- **Orden de compra:** el mapa aprobado fija `OC` como sigla por defecto para
  órdenes de compra nuevas (`OC-NNNN`). Los códigos históricos `CA####` (0208)
  y `OC-AAAA-NNNN` (0124) se conservan intactos y el consecutivo sigue tras el
  mayor de ellos. La decisión de 0208 queda superada solo para la presentación
  de documentos nuevos de este tipo.

### Ajustes del Studio y aplicación en pantallas

- `lib/studio/document-numbering.ts` centraliza el mapa aprobado, el catálogo
  de tipos configurables, validación/normalización y formateo. `invoice-numbering.ts`
  se conserva como envoltorio compatible del tipo `invoice`.
- `lib/shared/codigo-documento.ts` concentra la validación de forma de códigos
  nuevos sin año y de recibo de cobro (nuevo `RC-NNNN` o histórico
  `R-AAAA-NNNN`) para Studio y Portal.
- Administración › Numeración de documentos muestra una fila editable por cada
  tipo implementado (sigla, relleno, próximo código) y conserva la tarjeta de
  formatos fijos y leyendas legales. El guardado llama a
  `update_document_numbering_settings` con el tenant de la sesión y el tipo
  elegido; la acción conserva el nombre exportado `updateInvoiceNumberingAction`
  (compatibilidad) y acepta `docType` (default `invoice`).
- `getNumberingOverview` calcula el próximo código de cada tipo con las RPC
  seguras `next_*_code` (SELECT max+1, no consumen; `dispatch` mantiene su
  validación de sesión) y cae a los defaults si la tabla no existe.
- Los puntos que muestran/emiten cada documento (listados, detalle, PDF Studio,
  Portal, búsquedas, recibos imprimibles) leen el código persistido: al cambiar
  la RPC que lo genera, el código nuevo aparece consistente en todos ellos sin
  derivarlo. Las búsquedas por código existentes usan `ilike` y siguen
  encontrando tanto los formatos históricos (`F-AAAA-NNNN`, `Q-AAAA-NNNN`,
  `EST-AAAA-NNNN`, `OV-AAAA-NNNN`, `CA####`, `R-AAAA-NNNN`, `OP-AAAA-NNNN`)
  como los nuevos (`PR-NNNN`, `OR-NNNN`, `OD-NNNN`, `NT-NNNN`, `OC-NNNN`,
  `RC-NNNN`, `OP-NNNN`).
- Las validaciones de recibo de cobro en cobro manual del Studio y en reportes
  de pago del Portal aceptan tanto el formato nuevo `PREFIJO-NNNN` (default
  `RC-NNNN`) como el histórico `R-AAAA-NNNN`, y siguen rechazando formas rotas.
  Los regEx de `sales-orders/types.ts`, `purchase-orders/types.ts` y
  `treasury/types.ts` aceptan cualquier sigla configurable, no solo un literal,
  además de sus históricos (`OV-AAAA-NNNN`, `CA####`, `OC-AAAA-NNNN`,
  `OP-AAAA-NNNN`). Los helpers de formato (`formatReceiptCode`,
  `formatSalesOrderCode`, `formatPurchaseOrderCode`, `formatPaymentOrderCode`)
  reflejan el formato nuevo y los históricos.
- No se cambian montos, asientos contables ni lógica de facturación.

## Datos y privacidad

- No se leen ni escriben filas de negocio de producción ni datos personales en
  esta tarea. Las pruebas de migración usan PostgreSQL embebido (PGlite) con
  datos sintéticos.
- La 0603 se aplicó en producción el 2026-12-22 00:40:05 UTC con OK nominal de
  Sam del 2026-12-21; no se leyeron filas de negocio en la verificación.

## Allowlist exacta

- `supabase/migrations/0603_siglas_por_tipo_documento.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `supabase/tests/0467_cobro_factura_atomico.test.sql`
- `supabase/tests/0537_recibo_al_confirmar_reporte.casos.sql`
- `lib/shared/codigo-documento.ts`
- `lib/studio/document-numbering.ts`
- `lib/studio/invoice-numbering.ts`
- `lib/studio/numbering-types.ts`
- `lib/studio/numbering-queries.ts`
- `lib/studio/payment-types.ts`
- `lib/studio/payment-queries.ts`
- `lib/studio/cotizacion-request-notify.ts`
- `lib/studio/sales-orders/types.ts`
- `lib/studio/sales-orders/actions.ts`
- `lib/studio/purchase-orders/types.ts`
- `lib/studio/purchase-orders/actions.ts`
- `lib/studio/treasury/types.ts`
- `lib/studio/collections/cobro-manual-sesion.ts`
- `lib/studio/collections-actions.ts`
- `lib/portal/payment-report-commands.ts`
- `lib/portal/portal-types.ts`
- `app/studio/(app)/admin/_components/NumberingSection.tsx`
- `app/studio/(app)/admin/numbering-actions.ts`
- `app/studio/(app)/cotizador/actions.ts`
- `app/studio/(app)/despacho/actions.ts`
- `app/portal/(app)/cotizaciones/actions.ts`
- `app/studio/(app)/admin/__tests__/numbering-actions.test.ts`
- `app/studio/(app)/cotizador/__tests__/concurrencia-codigo.test.ts`
- `app/studio/(app)/despacho/__tests__/concurrencia-codigo.test.ts`
- `app/portal/reintento-no-duplica.test.ts`
- `lib/studio/__tests__/document-numbering.test.ts`
- `lib/studio/__tests__/siglas-documentos.migration.test.ts`
- `lib/studio/__tests__/numbering-queries.test.ts`
- `lib/studio/__tests__/collections-unidentified-concurrencia.test.ts`
- `lib/studio/collections/__tests__/cobro-manual-codigo.test.ts`
- `lib/studio/__tests__/payment.test.ts`
- `lib/studio/sales-orders/__tests__/types.test.ts`
- `lib/studio/sales-orders/__tests__/concurrencia-codigo.test.ts`
- `lib/studio/purchase-orders/__tests__/types.test.ts`
- `lib/studio/purchase-orders/__tests__/concurrencia-codigo.test.ts`
- `lib/studio/treasury/__tests__/treasury.test.ts`
- `lib/portal/__tests__/payment-report-commands.test.ts`
- `docs/specs/0733-siglas-por-tipo-de-documento/spec.md`
- `docs/specs/README.md`
- `.agents/handoffs/siglas-documentos-0733.md`

## Aceptación

1. Cada tipo implementado usa el default del mapa aprobado (`PR`, `OR`, `OD`,
   `NT`, `OC`, `RC`, `OP`) y su código nuevo no lleva año (`PR-0001`, etc.).
2. La sigla y el relleno de cada tipo son configurables por admin activo del
   tenant vía `update_document_numbering_settings`; un admin multi-tenant no
   edita un tenant ajeno, un no-admin es rechazado y las entradas inválidas se
   rechazan; el cambio se audita.
3. Cambiar la sigla/relleno no altera códigos ya emitidos en ninguna tabla
   (históricos inmutables) y solo afecta a documentos nuevos.
4. El correlativo es independiente por tipo y por tenant; continúa tras los
   históricos de su tipo; ignora demos `F-AAAA-Dnn`; no choca con la serie `NT`.
5. Las pantallas de Ajustes muestran y guardan la configuración por tipo;
   detalle, listados, PDF Studio y Portal muestran el código persistido;
   búsqueda y validación de recibos aceptan ambos formatos donde aplica; y si
   la tabla no está disponible, Ajustes conserva el prefijo/relleno de nota de entrega de la
   0601.
6. `next_quote_code` valida `assert_tenant_match`; las altas de la app
   reintentan ante `23505` (hasta 3) y el motor SQL serializa con advisory lock
   transaccional; la cobertura de migración prueba RLS/grants/unique reales,
   auditoría, idempotencia, ejecución de `bodeguero_split_p2` y concurrencia.
7. Pruebas focales (nuevas de revisión, `document-numbering`, migración 0603 en
   PGlite, action de Ajustes y 1162 focales relacionadas), ESLint y
   `tsc --noEmit` de lo tocado, `pending-migration-symbols`, `migrations-lock`,
   `docs:check` y `sdd:check` pasan; migración aplicada en producción y sellada.

## Fuera de alcance detectado

- Implementar tipos de documento que no existen en el modelo actual: factura
  fiscal separada (`FA`), nota de crédito de cliente (`NC`) y nota de débito de
  cliente (`ND`). Quedan registrados como pendientes en el mapa.
- Renombrar `supplier_bills.bill_code` (`CXP-AAAA-NNNN`) o los códigos de
  recepción de bodega (`WR-AAAA-NNNN`, `SIN-CODIGO-NNNN`), embarques (`S-AAAA-NNNN`)
  o rutas (`R-AAAA-NNNN`): no están en el mapa aprobado.
- Fusionar la PR y publicar: a cargo del Director; la 0603 ya está aplicada,
  sellada y sin espera.
