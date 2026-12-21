---
sdd: "0728"
title: "Nota de entrega: numeración NT sin año, PDF rediseñado e historial de Shipping Mark"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0021", "0122", "0258", "0281", "0297", "0718"]
confidencialidad: interno
---

# SDD-0728 - Nota de entrega: NT sin año, PDF rediseñado e historial de Shipping Mark

## Pedido

Feedback de diseño de Sam el 2026-12-21 sobre `/studio/facturacion/F-2026-0016`:

1. El documento **no es una factura fiscal**: es una **nota de entrega**. En el PDF debe decir «nota de entrega» y «NT», sin el año 2026. El prefijo y el relleno se configuran desde Administración (por defecto `NT` y 4 dígitos; sin ceros también vale).
2. Quitar del PDF el **RIF** y el **nombre legal de la empresa**: solo «DTD Cargo». El documento no debe decir «factura».
3. Rediseñar el PDF a algo moderno, con el **logo oficial de DTD Cargo** arriba.
4. En el detalle, el **Shipping Mark** debe mostrar el de la caja/nota `DTD-8221`, el que debería usar el cliente (`DTD-9001`) y el **historial** de códigos anteriores. No se fusionan todavía los códigos migrados de los tres sistemas.

## Alcance

### Numeración (migración 0601)

- `tenants.invoice_code_prefix` (texto, default `NT`, formato `^[A-Z][A-Z0-9]{0,7}$`) e `invoice_code_padding` (smallint 1..6, default 4).
- `next_invoice_code(p_tenant_id)` devuelve `PREFIJO-NNNN` sin año. El consecutivo busca el mayor correlativo numérico final entre los `invoice_code` del tenant (`PREFIJO-NNNN` y los históricos `F-YYYY-NNNN`) para continuar en `NT-0017` sin reemitir. **Excluye los códigos demo `F-YYYY-Dnn`** del seed del Portal (no terminan en un correlativo puro) para no saltar el consecutivo.
- `update_invoice_numbering_settings(p_tenant_id, p_prefix, p_padding)`: RPC `security definer`, valida que `auth.uid()` sea admin activo del tenant indicado (no elige un tenant por orden de filas), valida prefijo/relleno y actualiza `tenants` + `append_audit_event` en la misma transacción. `authenticated` no escribe `tenants` directo.
- **Código emitido inmutable:** el código se asigna al crear la nota y se persiste en `invoices.invoice_code`; ninguna pantalla ni PDF lo deriva o recalcula con la configuración vigente. Cambiar prefijo/relleno solo aplica a notas nuevas. Las históricas conservan su `F-YYYY-NNNN` original (`F-2026-0016` sigue `F-2026-0016`) y no hay colisión multianual (`F-2025-0007` ≠ `F-2026-0007`). No hace falta una columna extra: `invoice_code` ya es el código persistido; el unique `(tenant_id, invoice_code)` garantiza unicidad.
- **Carrera de `max+1`:** el unique `(tenant_id, invoice_code)` impide duplicados; `createInvoice` y `duplicateInvoice` reintentan hasta 3 veces ante conflicto `23505` pidiendo el siguiente correlativo. Las RPC de facturación masiva (0564/0569) ya toman advisory lock por tenant; las demás rutas RPC quedan protegidas por el unique (el riesgo residual es un error explícito, no un código duplicado).
- Administración › Numeración de documentos permite editar prefijo y relleno y muestra el próximo código; la copy aclara que las notas ya emitidas conservan su código y que las históricas `F-AAAA-NNNN` siguen igual. Si la 0601 no está aplicada, la lectura cae al default `NT/4` y el guardado responde error explícito (migrate-first).

### PDF y pantallas

- `FacturaDocument` se rediseña: encabezado con el logo oficial (`public/brand/dtdcargo-isologo-primary.png`) y «DTD Cargo», bloque derecho «Nota de entrega» + código visible, estado, grilla de cliente/envío, tabla y totales modernos.
- **Código visible consistente e inmutable:** detalle, listado, PDF del Studio, PDF del Portal y Portal (lista/detalle) muestran el mismo `invoice_code` guardado, sin derivarlo con la configuración vigente. El PDF no recalcula el código con defaults.
- Búsqueda del listado del Studio: filtra por `invoice_code` y acepta tanto los históricos `F-YYYY-NNNN` como los nuevos `NT-NNNN` (sin confundir años).
- El PDF no imprime razón social, RIF del emisor, RIF/Cédula ni domicilio fiscal del cliente. `lineasDeEmisor` se conserva solo para el estado de cuenta. **Decisión fiscal aprobada por Sam el 2026-12-21:** la nota de entrega es un documento **no fiscal**; se mantiene el rediseño sin razón social/RIF del emisor ni datos fiscales del cliente en el PDF.
- Textos del PDF y del detalle/listado/drawer del Studio: «nota de entrega» en lugar de «factura» («Total de la nota de entrega», «Emitir nota de entrega», «Nota de entrega anulada», pie y notas de control). Los nombres de tabla, ruta `/studio/facturacion`, correos y el resto de pantallas del Portal no se renombran en esta entrega.
- El nombre del archivo descargado es `nota-entrega-<código>.pdf` en Studio y Portal. El PDF del Portal usa la misma plantilla y el código inmutable de la factura.
- El logo se traza en `outputFileTracingIncludes` para las dos rutas de PDF.

### Shipping Mark

- Nuevo helper `shippingMarkDeNota(supabase, tenantId, markboxCaja)`: resuelve el cliente con `resolve_markbox` (sigue historial y fusiones) y lee `client_markbox_history`; nunca lanza, si falla devuelve solo la caja.
- Detalle `/studio/facturacion/[code]`: bajo Shipping Mark muestra el código de la caja, «Debería usar: …» cuando difiere del vigente, y «Historial: …» con los códigos anteriores (sin repetir la caja).
- PDF: mismo resumen junto al cliente (`Shipping Mark`, `Debería usar`, `Historial`), filtrando la caja del historial igual que el detalle.
- No se hace merge de los códigos migrados (JJJ/8/9): queda como está y el historial se consulta donde ya existe.

## Datos y privacidad

- La lectura del historial usa la RLS de `client_markbox_history` en Studio; en Portal se lee con admin solo después de resolver el principal y acotado al tenant del principal.
- No se leen ni escriben filas de negocio de producción en esta tarea. La migración 0601 se aplicó en producción el 2026-12-21 (21:00:48 UTC) con OK nominal de Sam y el runbook `aplicar-migraciones-prod.md`: versión del ledger `20261221210048`, md5 `650f476877fd7f1b78d9ab2d9f742da5`, 6582 bytes; la espera y sus degradaciones se retiraron y quedó sellada en `migrations.lock.json`.
- **Decisión fiscal aprobada por Sam el 2026-12-21:** la nota de entrega queda como documento no fiscal, sin razón social/RIF del emisor ni RIF/Cédula/domicilio fiscal del cliente en el PDF, tal como está el rediseño de la rama. No es una decisión pendiente.

## Allowlist exacta

- `supabase/migrations/0601_nota_entrega_numeracion.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `lib/studio/invoice-numbering.ts`
- `lib/studio/numbering-types.ts`
- `lib/studio/numbering-queries.ts`
- `lib/studio/markbox-history-queries.ts`
- `lib/studio/pdf/factura-pdf.tsx`
- `app/studio/(app)/admin/numbering-actions.ts`
- `app/studio/(app)/admin/_components/NumberingSection.tsx`
- `app/studio/(app)/admin/_components/admin-sections.ts`
- `app/studio/(app)/facturacion/page.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/_components/StudioInvoicePaymentReports.tsx`
- `app/studio/(app)/facturacion/[code]/page.tsx`
- `app/studio/(app)/facturacion/[code]/pdf/route.ts`
- `app/portal/(app)/facturas/[code]/pdf/route.ts`
- `app/studio/_components/ui/CopiarCodigo.tsx`
- `next.config.ts`
- `lib/studio/pdf/__tests__/factura-pdf.test.ts`
- `lib/studio/pdf/__tests__/papel-bd076.test.ts`
- `lib/studio/pdf/__tests__/nota-entrega-render.test.ts`
- `lib/studio/__tests__/invoice-numbering.test.ts`
- `lib/studio/__tests__/invoice-queries.test.ts`
- `lib/studio/__tests__/shipping-mark-de-nota.test.ts`
- `lib/studio/__tests__/nota-entrega-numeracion.migration.test.ts`
- `app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`
- `app/studio/(app)/facturacion/[code]/__tests__/page.test.tsx`
- `app/studio/(app)/facturacion/[code]/pdf/__tests__/route.test.ts`
- `lib/portal/__tests__/portal-invoices-tenant-boundary.test.ts`
- `docs/specs/0728-nota-entrega-numeracion/spec.md`
- `docs/specs/README.md`
- `.agents/handoffs/facturacion-nota-entrega-1221.md`

## Aceptación

1. `next_invoice_code` devuelve `NT-0017` tras `F-2026-0016`; con prefijo `ND` y relleno 2 devuelve `ND-17`; ignora los códigos demo `F-2026-D01..D05`.
2. La RPC de configuración valida admin activo del tenant indicado, audita el cambio y rechaza prefijos/rellenos inválidos; un admin multi-tenant no edita un tenant ajeno.
3. El código visible es inmutable: cambiar prefijo/relleno no altera una nota emitida; `F-2025-0007` y `F-2026-0007` no colisionan; `F-2026-0016` sigue `F-2026-0016` y `NT-0017` sigue `NT-0017` en detalle, listado, PDF Studio y PDF Portal.
4. El PDF renderiza con el logo oficial, dice «Nota de entrega», usa el código guardado sin recalcularlo y no contiene razón social, RIF ni domicilio fiscal (decisión fiscal aprobada por Sam el 2026-12-21: documento no fiscal).
5. El detalle y el PDF muestran `DTD-8221` (caja), `Debería usar: DTD-9001` y el historial de Shipping Mark sin repetir la caja.
6. Las pruebas focales, el typecheck, el lint y los gates documentales pasan; `pnpm verify` se reporta con su resultado real.

## Fuera de alcance detectado

- Renombrar las pantallas del Portal, correos, asientos y módulos que aún dicen «factura»; la tabla `invoices` y la ruta `/studio/facturacion` se conservan.
- Fusionar los códigos de Shipping Mark de las tres migraciones (JJJ/8/9).
- Fusionar la PR #923 y publicar: lo coordina el Director; la 0601 ya se aplicó en producción el 2026-12-21 con OK nominal de Sam.
