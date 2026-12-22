# Handoff — Nota de entrega: NT sin año, PDF rediseñado e historial de Shipping Mark (SDD-0728)

- **Owner / sesión:** Worker `ses_d669121acffe0xVZbQFrpAv2Xu` (OpenCode, encargo de Sam).
- **Worktree:** `C:\Users\hailu\Desktop\Developer\DTD-worktrees\facturacion-nota-entrega-1221`.
- **Rama:** `codex/facturacion-nota-entrega-1221`, publicada en `origin`; PR #923 a `main` abierta y sin fusionar.
- **Base:** `origin/main` `769397455ef3` (merge de #920 con `precioManual`); base original `fe5837bf0f396c221c53784eda7199ebe506f986`.
- **SDD:** `docs/specs/0728-nota-entrega-numeracion/spec.md` (renumerada desde 0727 por la PR #921).
- **Estado:** corrección de la revisión independiente aplicada y `origin/main` `91560a853` (#922) incorporado en la rama (PR #923), sin fusionar. Sam aprobó el 2026-12-21 la decisión fiscal del PDF (nota de entrega no fiscal, sin razón social/RIF del emisor ni datos fiscales del cliente) y dio OK nominal para aplicar `0601_nota_entrega_numeracion`. **La 0601 YA SE APLICÓ en producción el 2026-12-21 21:00:48 UTC** con el runbook `docs/runbooks/aplicar-migraciones-prod.md`: versión del ledger `20261221210048`, md5 `650f476877fd7f1b78d9ab2d9f742da5`, 6582 bytes, `created_by=servidor-propio:psql:SDD-0728`, 587 filas en el ledger, evidencia en `/srv/ops/evidencias/apply-0601-dtd-cargo-20261221T210047Z`; PostgREST ve las columnas nuevas y las dos funciones. La espera, las declaraciones y el sello del candado se retiraron en el commit de cierre (rama actualizada por fast-forward). Queda fusionar la PR y publicar, a cargo del Director.

## OBJETIVO ORIGINAL

Atender el feedback de diseño de `/studio/facturacion/F-2026-0016`:

1. Tratar el documento como **nota de entrega**, no factura fiscal: decir «nota de entrega» y «NT», quitar el año 2026 del código, permitir prefijo/relleno en Administración, quitar RIF y nombre legal del PDF (solo DTD Cargo) y rediseñar el PDF con el logo oficial arriba.
2. Mostrar junto al Shipping Mark el código de la caja, el que debería usar el cliente y el historial de códigos anteriores.

## COMPLETADO

### Numeración

- Migración `0601_nota_entrega_numeracion.sql` (renumerada desde 0600 porque 0600 quedó ocupado por el catálogo de la PR #921; verificada libre en `main` y en #921): agrega `tenants.invoice_code_prefix` (default `NT`) e `invoice_code_padding` (default 4, 1..6), reemplaza `next_invoice_code` para devolver `NT-0017` continuando desde los `F-YYYY-NNNN` históricos, y crea `update_invoice_numbering_settings(p_tenant_id, p_prefix, p_padding)` (valida admin activo del tenant indicado, valida prefijo/relleno y audita con `append_audit_event` en la misma transacción).
- **Revisión independiente · código inmutable:** `next_invoice_code` solo asigna códigos nuevos; el código emitido se persiste en `invoices.invoice_code` y ninguna pantalla ni PDF lo recalcula con la configuración vigente. Las históricas conservan su `F-YYYY-NNNN` (`F-2026-0016` sigue `F-2026-0016`), no hay colisión multianual (`F-2025-0007` ≠ `F-2026-0007`) y cambiar prefijo/relleno solo afecta a notas nuevas. No hizo falta columna extra: `invoice_code` ya era el código persistido y el unique `(tenant_id, invoice_code)` garantiza unicidad.
- **Revisión · demo y carrera:** `next_invoice_code` excluye los códigos demo `F-2026-D01..D05` del seed del Portal. El race de `max+1` se mitiga con el unique + reintento hasta 3 veces ante `23505` en `createInvoice`/`duplicateInvoice`; las RPC masivas 0564/0569 ya toman advisory lock por tenant (riesgo residual documentado en la spec: error explícito, no duplicado).
- **Revisión · multi-tenant:** la RPC de configuración ya no elige tenant por `order by created_at`: recibe `p_tenant_id` explícito de la membresía activa de la sesión y la base verifica que `auth.uid()` sea admin activo de ese tenant.
- La migración queda pendiente y declarada en `migrations-baseline.json` y `pending-migration-symbol-declarations.json` (0 rojo, 1 amarillo declarado). La app cae a `NT/4` si las columnas aún no existen y el guardado muestra error explícito si falta la RPC.
- Administración › Numeración de documentos permite editar prefijo y relleno, con vista del próximo código; la copy aclara que las notas emitidas son inmutables y las históricas `F-AAAA-NNNN` siguen igual. Los formatos de los demás documentos siguen fijos.

### Documento y pantallas

- `FacturaDocument` rediseñado: encabezado con el logo oficial (`public/brand/dtdcargo-isologo-primary.png`) y «DTD Cargo», bloque «Nota de entrega» + código visible inmutable, estado, tarjetas de cliente/envío, tabla y totales modernos. Sin razón social, RIF del emisor, RIF/Cédula ni domicilio fiscal del cliente (decisión fiscal aprobada por Sam el 2026-12-21: nota de entrega no fiscal).
- El código visible es el `invoice_code` guardado, igual en detalle, listado, PDF del Studio, PDF del Portal y Portal (lista/detalle); el PDF no llama a `codigoNotaEntrega` ni usa defaults. La búsqueda del listado del Studio acepta tanto `F-YYYY-NNNN` como `NT-NNNN`.
- El PDF del Studio y el del Portal usan la misma plantilla y descargan `nota-entrega-<código>.pdf`; el logo queda trazado en `outputFileTracingIncludes` para ambas rutas.
- Detalle, listado, drawer y avisos del flujo de Facturación del Studio usan «nota de entrega» en lugar de «factura» («Total de la nota de entrega», «Emitir nota de entrega», «Nota de entrega anulada», etc.).
- `ShippingMarkDeNota`: resuelve el cliente por `resolve_markbox` y lee `client_markbox_history`; el detalle y el PDF muestran el Shipping Mark de la caja, «Debería usar: …» si difiere y «Historial: …» filtrando la caja del historial en ambos. Si la lectura falla, la nota sigue mostrando la caja.

## VALIDACIÓN

- **PASÓ** Vitest focal facturación/PDF/admin/precioManual (corrección de revisión): 25 archivos, **371 pruebas** en total entre las corridas focales; incluye `nota-entrega-numeracion.migration.test.ts` (6 pruebas PGlite: NT-0017 tras F-2026-0016, configuración admin → ND-17 sin tocar emitidos, demos excluidos → NT-0003, dos años sin colisión → NT-0008, admin multi-tenant solo edita el tenant indicado, rechazo a no-admin/inválidos), `invoice-numbering`, `invoice-queries` (búsqueda por F-YYYY-NNNN y NT-NNNN), `FacturaDocument`, `nota-entrega-render`, `FacturacionClient.cifras` (listado con F-2026-0016 y NT-0017), nuevo test de detalle `/studio/facturacion/[code]`, nuevo test de ruta PDF Studio, Portal (`portal-invoices-tenant-boundary`, lista y detalle), `invoice-types`, `tarifa-volumen`, `EmbarquesClient.facturar` y `InvoiceDrawer.conserva-embarque`.
- **PASÓ** ESLint focal de todos los archivos TS/TSX modificados: exit 0, sin errores ni warnings.
- **PASÓ** `node node_modules/typescript/bin/tsc --noEmit`: exit 0.
- **PASÓ** `pnpm docs:check` — índice sincronizado con 708 specs.
- **PASÓ** `pnpm sdd:check` — `check-numbering.mjs`: 708 specs · 574 migraciones, sin números repetidos.
- **PASÓ** `node scripts/check-pending-migration-symbols.mjs`: 0 ROJO · 1 AMARILLO declarado (`0601_nota_entrega_numeracion`), con call sites actualizados.
- **PASÓ** `node scripts/check-feature-constants.mjs`, `node scripts/validate-component-registry.mjs`, `node scripts/check-rsc-boundary.mjs` (2231 módulos) en la corrida previa; el código que esos gates vigilan no cambió en esta corrección salvo imports de numeración (se revisan de nuevo antes de cerrar).
- **PASÓ** `node scripts/tests/migrations-lock.node.mjs`: 23 pruebas; `migrations-lock` reporta 573 selladas (mayor 0599), 1 espera sin sellar (`0601_nota_entrega_numeracion`) y 0 nuevas sin sellar.
- **CONVIVENCIA CON #920 VERIFICADA** — merge de `origin/main` `769397455` (precio editable `precioManual`): `InvoiceDrawer` conserva el precio editable por carga y los textos de nota de entrega; `factura-pdf.tsx` y la numeración usan `unitPrice` y totales guardados sin recalcular. Pruebas focales de `precioManual` en verde.
- **NO EJECUTADO** `pnpm verify` completo (por instrucción del encargo): no se corrieron Vitest completo, SQL/schema-rebuild, build ni e2e; no se tocó producción.
- **Corrección CI shard Unitarios (2/3) de la PR #923:** el `$preflight$` de 0601 contenía `alter table` (el gate `infra/ops/tests/migraciones.test.mjs` exige que el preflight sea solo lectura); se movieron las restricciones a un bloque `do $constraints$` fuera del preflight. Además `claridad-t5e-contract.test.ts` exige `actual={invoice.invoice_code}` en la miga del detalle; se dejó el `invoice_code` inmutable directo en `Migas`. PASÓ `infra/ops/tests/migraciones.test.mjs` + `claridad-t5e-contract.test.ts` (59 pruebas), focal de numeración/PDF/Portal/facturación (8 archivos, 133 pruebas), ESLint focal y `tsc --noEmit`.
- **Corrección CI shard Unitarios (3/3) de la PR #923:** (1) `rbac-actions-guard.test.ts` subió el inventario 531 → 532 tras verificar que la nueva acción es solo `admin/numbering-actions.ts::updateInvoiceNumberingAction` con `moduleEditDenial(., "admin")`, `getStudioAccess.role === "admin"` y RPC que revalida admin activo + audita; (2) el PDF de la nota reutiliza `indicacionPagosEnAnuladas({ singular: true, documento: "nota de entrega" })` de `lib/portal/saldo-de-cuenta.ts` en vez de duplicar el literal de devolución. PASÓ `rbac-actions-guard.test.ts`, `saldo-de-cuenta.test.ts`, `factura-pdf.test.ts` y `portal-invoices-tenant-boundary.test.ts` (673 pruebas) + focal (9 archivos, 83 pruebas), ESLint focal y `tsc --noEmit`.

## COMMITS

- `f32a4fcdc` — `feat(studio): SDD-0727 — nota de entrega NT, PDF rediseñado e historial de Shipping Mark` (código, migración, pruebas y spec; título histórico).
- `ab37c220e` — `docs(studio): SDD-0727 — handoff de nota de entrega y PDF` (título histórico).
- `7efeba8e9` — `chore(studio): SDD-0728 - renumerar spec desde 0727 y migracion a 0601`.
- `6f3b4a4c6` — merge de `origin/main` `769397455` (PR #920, `precioManual`).
- `a3fb183ed` — `docs(studio): SDD-0728 - handoff de PR 923 y migracion 0601 pendiente`.
- `3962dd46c` — `fix(studio): SDD-0728 - codigo de nota inmutable, demos excluidos y tenant explicito` (corrección de revisión independiente).
- `c2d62a8eb` — merge de `origin/main` `91560a853` (PR #922, gobernanza y vía rápida de CI).
- Commit que contiene este documento — handoff final.

## PR / BRANCH

- PR #923 (sin fusionar): https://github.com/SoftAgentes/DTDCARGO/pull/923
- Rama `codex/facturacion-nota-entrega-1221` publicada en `origin` desde el worktree `C:\Users\hailu\Desktop\Developer\DTD-worktrees\facturacion-nota-entrega-1221`.
- Base `origin/main` `769397455ef3`.

## PENDIENTES DE ESTA TAREA

- La 0601 quedó aplicada en producción el 2026-12-21 21:00:48 UTC con OK nominal de Sam, espera y declaraciones retiradas y sello `ledger` exacta en `supabase/migrations.lock.json`. Queda pendiente fusionar la PR #923 y publicar, a cargo del Director; no lo hizo el Worker.
- Revisión independiente (carril con revisión previa) y CI verde en la cabeza exacta: a cargo del Director/Sam; el revisor verifica esta corrección.
- **Decisión fiscal aprobada por Sam el 2026-12-21:** la nota de entrega es un documento no fiscal, sin razón social/RIF del emisor ni RIF/Cédula/domicilio fiscal del cliente en el PDF. Ya no está pendiente.
- Después de aplicar, confirmar en producción que la siguiente nota nace `NT-0017` y que el PDF se ve con el logo.

## FUERA DE ALCANCE DETECTADO

- Las pantallas del Portal (lista/detalle de facturas), correos y textos de contabilidad/tesorería todavía dicen «factura»; el código visible ya es consistente (el `invoice_code` guardado: `F-YYYY-NNNN` histórico o `NT-NNNN` nuevo) en Portal, detalle, listado, PDF Studio y PDF Portal. Un barrido posterior puede unificar el copy.
- No se fusionan los códigos de Shipping Mark de las tres migraciones (JJJ/8/9); solo se muestra el historial existente.
- Los formatos de numeración de los demás documentos siguen fijos por diseño (SDD-0122).

## HANDOFF AL DIRECTOR

PR #923 abierta sin fusionar, con `origin/main` `62b1c29a` incorporado: la `0601_nota_entrega_numeracion` ya está aplicada en producción desde el 2026-12-21 21:00:48 UTC (OK nominal de Sam, evidencia en `/srv/ops/evidencias/apply-0601-dtd-cargo-20261221T210047Z`) y la espera quedó retirada y sellada en la rama. Queda fusionar la PR #923 con `--match-head-commit` y publicar, a cargo del Director. La decisión fiscal del PDF quedó aprobada por Sam el 2026-12-21 (documento no fiscal). Ownership liberado al cerrar la escritura; worktree y rama se conservan.
