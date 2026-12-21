# Handoff · SDD-0733 · Siglas por tipo de documento

- Owner: Worker (Sam)
- Sesión: orca_session_id:bb2d6624-b533-4333-933a-a19730cd8e2f · task_6fe0c9b98340
- Worktree: `C:\Users\hailu\Desktop\Developer\Orca\DTDCARGO\firefish`
- Rama: `codex/siglas-documentos-0733` (desde `origin/main` 062616735)
- SDD: `docs/specs/0733-siglas-por-tipo-de-documento/spec.md`
- PR: https://github.com/SoftAgentes/DTDCARGO/pull/928 (base main, sin fusionar)
- Commit inicial: `566257681` feat(studio): SDD-0733 — siglas por tipo de documento
- Estado: implementado, probado localmente, migración 0603 EN ESPERA sin aplicar

## Objetivo

Generalizar la numeración configurable de SDD-0728 a todos los tipos de
documento implementados, usando el mapa aprobado por Sam el 2026-12-21
(DTD-AGT-010), con correlativo por tipo y por tenant, sin año en el código
visible e históricos inmutables.

## Aceptación

Ver `docs/specs/0733-siglas-por-tipo-de-documento/spec.md` §Aceptación.

## Modelo y migración

- Nueva tabla `tenant_document_numbering` (tenant, tipo, prefijo, relleno),
  RLS de lectura por tenant, escritura solo por RPC `security definer`.
- Migración `supabase/migrations/0603_siglas_por_tipo_documento.sql`:
  - migra `tenants.invoice_code_prefix/padding` al tipo `invoice`;
  - crea `next_document_code_for` y `update_document_numbering_settings`;
  - reemplaza el cuerpo de las RPC `next_quote_code`, `next_estimate_code`,
    `next_sales_order_code`, `next_dispatch_order_code`, `next_invoice_code`,
    `next_purchase_order_code`, `next_receipt_code`, `next_payment_order_code`;
  - actualiza `bodeguero_split_p2` para usar el correlativo configurable de OD;
  - conserva `update_invoice_numbering_settings` como wrapper compatible.
- Declarada en `supabase/migrations-baseline.json > pendingBelowCutoff` y con
  degradaciones en `supabase/pending-migration-symbol-declarations.json`.
- NO aplicada. Aplicarla exige OK nominal de Sam nombrando
  `0603_siglas_por_tipo_documento` y el servidor, y seguir
  `docs/runbooks/aplicar-migraciones-prod.md`; luego recargar PostgREST,
  retirar la espera y sellar.

## Tipos pendientes del mapa

- `FA` factura: no existe factura fiscal separada en el modelo actual.
- `NC` nota de crédito de cliente y `ND` nota de débito de cliente: no existen
  tipos/correlativos de cliente en el modelo actual.

## Evidencia de validación

- `pnpm vitest run lib/studio/__tests__/document-numbering.test.ts lib/studio/__tests__/siglas-documentos.migration.test.ts "app/studio/(app)/admin/__tests__/numbering-actions.test.ts" lib/studio/__tests__/invoice-numbering.test.ts lib/studio/__tests__/payment.test.ts lib/studio/sales-orders/__tests__/types.test.ts lib/studio/purchase-orders/__tests__/types.test.ts lib/studio/treasury/__tests__/treasury.test.ts lib/portal/__tests__/payment-report-commands.test.ts lib/portal/__tests__/payment-report-consumers.test.ts lib/studio/collections/__tests__ lib/studio/rbac-actions-guard.test.ts lib/studio/__tests__/invoice-queries.test.ts` → PASÓ (18 archivos, 1162/1162 pruebas).
- `pnpm typecheck` → PASÓ.
- `pnpm exec eslint <archivos tocados>` → PASÓ (sin salida, exit 0).
- `pnpm docs:check` → PASÓ (713 specs sincronizadas).
- `pnpm sdd:check` → PASÓ (sin números repetidos; choques históricos congelados).
- `pnpm governance:check` → PASÓ (cápsula vigente).
- `node scripts/check-pending-migration-symbols.mjs` → PASÓ (0 ROJO, 1 AMARILLO declarado para 0603).
- `git diff --check` → PASÓ.
- No se ejecutó `pnpm verify` completo (fuera del encargo); `check-migrations-applied` queda SKIP en este worktree sin `.env.local`.

## Impacto documental

- Spec nueva SDD-0733 y `docs/specs/README.md` regenerado con `pnpm docs:index`.
- No hay DECISIONS.md en este repositorio; el mapa se documenta en la spec como
  aprobado por Sam el 2026-12-21 (DTD-AGT-010, según el encargo).

## Pendientes de esta tarea

- Abrir PR a `main` (sin fusionar ni publicar).
- Revisión independiente del Director y, si se decide aplicar la 0603, OK
  nominal de Sam antes de tocar producción.

## FUERA DE ALCANCE DETECTADO

- Implementación de los tipos `FA`, `NC` y `ND` (no existen en el modelo).
- Cambiar códigos CXP/embarques/rutas/recepciones de bodega (fuera del mapa).
- Aplicar o sellar la migración 0603 en producción.
