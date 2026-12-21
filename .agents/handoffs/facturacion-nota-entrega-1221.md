# Handoff — Nota de entrega: NT sin año, PDF rediseñado e historial de Shipping Mark (SDD-0728)

- **Owner / sesión:** Worker `ses_d669121acffe0xVZbQFrpAv2Xu` (OpenCode, encargo de Sam).
- **Worktree:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\facturacion-nota-entrega-1221`.
- **Rama:** `codex/facturacion-nota-entrega-1221`, publicada en `origin`; PR #923 a `main` abierta y sin fusionar.
- **Base:** `origin/main` `769397455ef3` (merge de #920 con `precioManual`); base original `fe5837bf0f396c221c53784eda7199ebe506f986`.
- **SDD:** `docs/specs/0728-nota-entrega-numeracion/spec.md` (renumerada desde 0727 por la PR #921).
- **Estado:** lista para revisión independiente (PR #923). **Migración `0601_nota_entrega_numeracion` PENDIENTE DE APLICAR: no fusionar la PR hasta que Sam dé su OK nominal y se aplique con el runbook, igual que #921.**

## OBJETIVO ORIGINAL

Atender el feedback de diseño de `/studio/facturacion/F-2026-0016`:

1. Tratar el documento como **nota de entrega**, no factura fiscal: decir «nota de entrega» y «NT», quitar el año 2026 del código, permitir prefijo/relleno en Administración, quitar RIF y nombre legal del PDF (solo DTD Cargo) y rediseñar el PDF con el logo oficial arriba.
2. Mostrar junto al Shipping Mark el código de la caja, el que debería usar el cliente y el historial de códigos anteriores.

## COMPLETADO

### Numeración

- Migración `0601_nota_entrega_numeracion.sql` (renumerada desde 0600 porque 0600 quedó ocupado por el catálogo de la PR #921; verificada libre en `main` y en #921): agrega `tenants.invoice_code_prefix` (default `NT`) e `invoice_code_padding` (default 4, 1..6), reemplaza `next_invoice_code` para devolver `NT-0017` continuando desde los `F-YYYY-NNNN` históricos, y crea `update_invoice_numbering_settings` (solo admin activo, validada y auditada con `append_audit_event` en la misma transacción).
- La migración queda pendiente y declarada en `migrations-baseline.json` y `pending-migration-symbol-declarations.json` (0 rojo, 1 amarillo declarado). La app cae a `NT/4` si las columnas aún no existen y el guardado muestra error explícito si falta la RPC.
- Administración › Numeración de documentos ahora permite editar prefijo y relleno, con vista del próximo código; los formatos de los demás documentos siguen fijos.

### Documento y pantallas

- `FacturaDocument` rediseñado: encabezado con el logo oficial (`public/brand/dtdcargo-isologo-primary.png`) y «DTD Cargo», bloque «Nota de entrega» + código visible, estado, tarjetas de cliente/envío, tabla y totales modernos. Sin razón social, RIF del emisor, RIF/Cédula ni domicilio fiscal del cliente.
- El código visible de las notas históricas `F-YYYY-NNNN` se deriva como `NT-NNNN` (o el prefijo/relleno vigente); las notas nuevas nacen `NT-…` desde la base. La URL y el `invoice_code` guardado no cambian.
- El PDF del Studio y el del Portal usan la misma plantilla y descargan `nota-entrega-<código>.pdf`; el logo queda trazado en `outputFileTracingIncludes` para ambas rutas.
- Detalle, listado, drawer y avisos del flujo de Facturación del Studio usan «nota de entrega» en lugar de «factura» («Total de la nota de entrega», «Emitir nota de entrega», «Nota de entrega anulada», etc.).
- `ShippingMarkDeNota`: resuelve el cliente por `resolve_markbox` y lee `client_markbox_history`; el detalle y el PDF muestran el Shipping Mark de la caja, «Debería usar: …» si difiere y «Historial: …». Si la lectura falla, la nota sigue mostrando la caja.

## VALIDACIÓN

- **PASÓ** Vitest focal facturación/PDF/admin/precioManual: 18 archivos, **235 pruebas** (incluye `FacturaDocument`, render real a PDF, `FacturacionClient`, `InvoiceDetailClient`, `InvoiceDrawer`, `StudioInvoicePaymentReports`, `CopiarCodigo`, `admin-sections`, `pantallas-muestran-la-denegacion`, tests nuevos de numeración y Shipping Mark, `invoice-types`, `tarifa-volumen`, `EmbarquesClient.facturar` e `InvoiceDrawer.conserva-embarque`).
- **PASÓ** migración 0601 sobre PGlite (dentro del Vitest focal): 3 pruebas (`nota-entrega-numeracion.migration.test.ts`): NT-0017 tras F-2026-0016, configuración admin → ND-17, rechazo a no-admin y entradas inválidas.
- **PASÓ** ESLint focal de todos los archivos TS/TSX modificados: exit 0, sin errores.
- **PASÓ** `node node_modules/typescript/bin/tsc --noEmit`: exit 0.
- **PASÓ** `pnpm docs:check` — índice sincronizado con 708 specs (regenerado tras fusionar `origin/main` 769397455 y regenerado `docs/specs/README.md`).
- **PASÓ** `pnpm sdd:check` — `check-numbering.mjs`: 708 specs · 574 migraciones, sin números repetidos.
- **PASÓ** `node scripts/check-pending-migration-symbols.mjs`: 0 ROJO · 1 AMARILLO declarado (`0601_nota_entrega_numeracion`).
- **PASÓ** `node scripts/check-feature-constants.mjs`, `node scripts/validate-component-registry.mjs`, `node scripts/check-rsc-boundary.mjs` (2231 módulos).
- **PASÓ** `node scripts/tests/migrations-lock.node.mjs`: 23 pruebas; `migrations-lock` reporta 573 selladas (mayor 0599), 1 espera sin sellar (`0601_nota_entrega_numeracion`) y 0 nuevas sin sellar.
- **CONVIVENCIA CON #920 VERIFICADA** — merge de `origin/main` `769397455` (precio editable `precioManual`): `InvoiceDrawer` conserva el precio editable por carga y los textos de nota de entrega; `factura-pdf.tsx` y la numeración usan `unitPrice` y totales guardados sin recalcular. Pruebas focales de `precioManual` en verde.
- **NO EJECUTADO** `pnpm verify` completo (por instrucción del encargo): no se corrieron Vitest completo, SQL/schema-rebuild, build ni e2e; no se tocó producción.

## COMMITS

- `f32a4fcdc` — `feat(studio): SDD-0727 — nota de entrega NT, PDF rediseñado e historial de Shipping Mark` (código, migración, pruebas y spec; título histórico).
- `ab37c220e` — `docs(studio): SDD-0727 — handoff de nota de entrega y PDF` (título histórico).
- `7efeba8e9` — `chore(studio): SDD-0728 - renumerar spec desde 0727 y migracion a 0601`.
- `6f3b4a4c6` — merge de `origin/main` `769397455` (PR #920, `precioManual`).
- Commit que contiene este documento — handoff final.

## PR / BRANCH

- PR #923 (sin fusionar): https://github.com/SoftAgentes/DTDCARGO/pull/923
- Rama `codex/facturacion-nota-entrega-1221` publicada en `origin` desde el worktree `C:\Users\hailu\Desktop\Developer\DTD-worktrees\facturacion-nota-entrega-1221`.
- Base `origin/main` `769397455ef3`.

## PENDIENTES DE ESTA TAREA

- **NO fusionar la PR #923 hasta que Sam dé su OK nominal y se aplique `0601_nota_entrega_numeracion` en producción con el runbook de migraciones**, igual que #921. Después de aplicarla, sellar y retirar la espera/declaraciones.
- Revisión independiente (carril con revisión previa) y CI verde en la cabeza exacta: a cargo del Director/Sam.
- Después de aplicar, confirmar en producción que la siguiente nota nace `NT-0017` y que el PDF se ve con el logo.

## FUERA DE ALCANCE DETECTADO

- Las pantallas del Portal (lista/detalle de facturas), correos y textos de contabilidad/tesorería todavía dicen «factura» y muestran el código guardado `F-…`; solo se actualizó el PDF compartido y la experiencia de Facturación del Studio. Un barrido posterior puede unificar el resto.
- No se fusionan los códigos de Shipping Mark de las tres migraciones (JJJ/8/9); solo se muestra el historial existente.
- Los formatos de numeración de los demás documentos siguen fijos por diseño (SDD-0122).

## HANDOFF AL DIRECTOR

PR #923 abierta sin fusionar: lanzar la revisión independiente (carril con revisión previa) y **no fusionar hasta el OK nominal de Sam y la aplicación de `0601_nota_entrega_numeracion` con el runbook**; después de aplicar, sellar y retirar la espera/declaraciones. Ownership liberado al cerrar la escritura; worktree y rama se conservan.
