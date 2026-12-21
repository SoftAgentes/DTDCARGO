# Handoff — Nota de entrega: NT sin año, PDF rediseñado e historial de Shipping Mark (SDD-0727)

- **Owner / sesión:** Worker `ses_d669121acffe0xVZbQFrpAv2Xu` (OpenCode, encargo de Sam).
- **Worktree:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\facturacion-nota-entrega-1221`.
- **Rama:** `codex/facturacion-nota-entrega-1221` (sin publicar; no se hizo push).
- **Base:** `origin/main` `fe5837bf0f396c221c53784eda7199ebe506f986`.
- **SDD:** `docs/specs/0727-nota-entrega-numeracion/spec.md`.
- **Estado:** lista para revisión (migración 0600 pendiente de aplicar; no publicada).

## OBJETIVO ORIGINAL

Atender el feedback de diseño de `/studio/facturacion/F-2026-0016`:

1. Tratar el documento como **nota de entrega**, no factura fiscal: decir «nota de entrega» y «NT», quitar el año 2026 del código, permitir prefijo/relleno en Administración, quitar RIF y nombre legal del PDF (solo DTD Cargo) y rediseñar el PDF con el logo oficial arriba.
2. Mostrar junto al Shipping Mark el código de la caja, el que debería usar el cliente y el historial de códigos anteriores.

## COMPLETADO

### Numeración

- Migración `0600_nota_entrega_numeracion.sql`: agrega `tenants.invoice_code_prefix` (default `NT`) e `invoice_code_padding` (default 4, 1..6), reemplaza `next_invoice_code` para devolver `NT-0017` continuando desde los `F-YYYY-NNNN` históricos, y crea `update_invoice_numbering_settings` (solo admin activo, validada y auditada con `append_audit_event` en la misma transacción).
- La migración queda pendiente y declarada en `migrations-baseline.json` y `pending-migration-symbol-declarations.json` (0 rojo, 1 amarillo declarado). La app cae a `NT/4` si las columnas aún no existen y el guardado muestra error explícito si falta la RPC.
- Administración › Numeración de documentos ahora permite editar prefijo y relleno, con vista del próximo código; los formatos de los demás documentos siguen fijos.

### Documento y pantallas

- `FacturaDocument` rediseñado: encabezado con el logo oficial (`public/brand/dtdcargo-isologo-primary.png`) y «DTD Cargo», bloque «Nota de entrega» + código visible, estado, tarjetas de cliente/envío, tabla y totales modernos. Sin razón social, RIF del emisor, RIF/Cédula ni domicilio fiscal del cliente.
- El código visible de las notas históricas `F-YYYY-NNNN` se deriva como `NT-NNNN` (o el prefijo/relleno vigente); las notas nuevas nacen `NT-…` desde la base. La URL y el `invoice_code` guardado no cambian.
- El PDF del Studio y el del Portal usan la misma plantilla y descargan `nota-entrega-<código>.pdf`; el logo queda trazado en `outputFileTracingIncludes` para ambas rutas.
- Detalle, listado, drawer y avisos del flujo de Facturación del Studio usan «nota de entrega» en lugar de «factura» («Total de la nota de entrega», «Emitir nota de entrega», «Nota de entrega anulada», etc.).
- `ShippingMarkDeNota`: resuelve el cliente por `resolve_markbox` y lee `client_markbox_history`; el detalle y el PDF muestran el Shipping Mark de la caja, «Debería usar: …» si difiere y «Historial: …». Si la lectura falla, la nota sigue mostrando la caja.

## VALIDACIÓN

- **PASÓ** Vitest focal facturación/PDF/admin: 23 archivos, **265 pruebas** (incluye `FacturaDocument`, render real a PDF, `FacturacionClient`, `InvoiceDetailClient`, `InvoiceDrawer`, `StudioInvoicePaymentReports`, `CopiarCodigo`, `admin-sections`, `pantallas-muestran-la-denegacion`, tests nuevos de numeración y Shipping Mark).
- **PASÓ** migración 0600 sobre PGlite: 3 pruebas (`nota-entrega-numeracion.migration.test.ts`): NT-0017 tras F-2026-0016, configuración admin → ND-17, rechazo a no-admin y entradas inválidas.
- **PASÓ** ESLint focal de todos los archivos modificados: exit 0, sin errores.
- **PASÓ** `node node_modules/typescript/bin/tsc --noEmit`: exit 0.
- **PASÓ** `node scripts/check-numbering.mjs` (sin números repetidos), `build-docs-index.mjs --check` (706 specs sincronizadas), `build-governance-capsule.mjs --check` (29 políticas), `check-feature-constants.mjs`, `validate-component-registry.mjs`, `check-rsc-boundary.mjs` (2231 módulos), `check-pending-migration-symbols.mjs` (0 ROJO · 1 AMARILLO declarado).
- **PASÓ** `node scripts/tests/migrations-lock.node.mjs`: 23 pruebas; `migrations-lock` reporta 573 selladas (mayor 0599), 1 espera sin sellar (`0600_nota_entrega_numeracion`) y 0 nuevas sin sellar.
- **PASÓ** `node scripts/check-build.mjs`: build de producción aislado OK (166 páginas estáticas, `tsconfig.json` restaurado por el script; avisos esperados por variables públicas de Supabase ausentes durante el prerender).
- **NO EJECUTADO** `pnpm verify` completo (Vitest completo, SQL, schema-rebuild y e2e): se corrieron por separado los pasos aplicables; no se tocó producción.

## COMMITS

- `f32a4fcdc` — `feat(studio): SDD-0727 — nota de entrega NT, PDF rediseñado e historial de Shipping Mark` (código, migración, pruebas y spec).
- Commit que contiene este documento — handoff final.

## PR / BRANCH

- Rama local `codex/facturacion-nota-entrega-1221` en `C:\Users\hailu\Desktop\Developer\DTD-worktrees\facturacion-nota-entrega-1221`; sin publicar.
- Base `origin/main` `fe5837bf0f396c221c53784eda7199ebe506f986`.

## PENDIENTES DE ESTA TAREA

- Revisión independiente, CI verde, publicación de rama/PR y merge: a cargo del Director/Sam.
- Aplicar `0600_nota_entrega_numeracion` en producción con OK nominal y el runbook de migraciones; después de aplicarla, sellar y retirar la espera/declaraciones.
- Después de aplicar, confirmar en producción que la siguiente nota nace `NT-0017` y que el PDF se ve con el logo.

## FUERA DE ALCANCE DETECTADO

- Las pantallas del Portal (lista/detalle de facturas), correos y textos de contabilidad/tesorería todavía dicen «factura» y muestran el código guardado `F-…`; solo se actualizó el PDF compartido y la experiencia de Facturación del Studio. Un barrido posterior puede unificar el resto.
- No se fusionan los códigos de Shipping Mark de las tres migraciones (JJJ/8/9); solo se muestra el historial existente.
- Los formatos de numeración de los demás documentos siguen fijos por diseño (SDD-0122).

## HANDOFF AL DIRECTOR

Revisar el diff de la rama local, levantar PR si autoriza publicación y coordinar la aplicación de la 0600 antes de publicar la web (migrate-first). Ownership liberado al cerrar la escritura; worktree y rama se conservan.
