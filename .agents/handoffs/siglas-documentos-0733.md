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
  - `next_quote_code` restaura `assert_tenant_match(p_tenant_id)` (0012);
  - `next_document_code_for` toma advisory lock transaccional 733 por
    tenant+tipo (serializa split P2 y RPC atómicas dentro de su transacción);
  - `update_document_numbering_settings` valida admin activo del tenant,
    bloquea la fila de `tenants`, upserta y audita con `append_audit_event`;
  - `bodeguero_split_p2` usa el correlativo configurable de OD (bajo el lock);
  - `drop policy if exists` antes de `create policy` (re-aplicación idempotente);
  - conserva `update_invoice_numbering_settings` como wrapper compatible;
  - no cambia validadores existentes.
- Correcciones de la revisión independiente:
  - multi-tenant: `assert_tenant_match` restaurado en `next_quote_code` con
    prueba de aislamiento (no numerar ni leer correlativos de otro tenant);
  - concurrencia: reintento ante `23505` (máx. 3) en OV, OC, OD, cotizaciones
    (Studio y Portal) y recibo sin identificar, más lock SQL; riesgo residual
    documentado en la spec (3 colisiones seguidas → error explícito sin duplicar;
    preview de Ajustes es max+1 sin reserva);
  - operativa: validadores de recibo toleran `R-AAAA-NNNN` y `PREFIJO-NNNN`;
    regex de OV/OC/OP aceptan cualquier sigla configurable; orden de despliegue
    app tolerante primero → aplicar 0603 (documentado en spec y migración);
  - Ajustes: fallback a `tenants.invoice_code_prefix/padding` de la 0601
    cuando 0603 aún no está aplicada.
- Declarada en `supabase/migrations-baseline.json > pendingBelowCutoff` y con
  degradaciones en `supabase/pending-migration-symbol-declarations.json`.
- NO aplicada. Aplicarla exige OK nominal de Sam nombrando
  `0603_siglas_por_tipo_documento` y el servidor, y seguir
  `docs/runbooks/aplicar-migraciones-prod.md`; luego recargar PostgREST,
  retirar la espera y sellar. Orden: desplegar primero la app tolerante.

## Tipos pendientes del mapa

- `FA` factura: no existe factura fiscal separada en el modelo actual.
- `NC` nota de crédito de cliente y `ND` nota de débito de cliente: no existen
  tipos/correlativos de cliente en el modelo actual.

## Evidencia de validación

- Focales ampliadas (27 archivos, 1238/1238 pruebas) → PASÓ, incluye las nuevas de concurrencia (OV, OC, OD, cotización Studio/Portal, recibo sin identificar), validadores tolerantes (cobro manual y Portal), fallback 0601 en Ajustes, `numbering-queries`, y la migración 0603 en PGlite con: siglas, inmutabilidad, demos, aislamiento por tenant (`assert_tenant_match`), admin por tenant, auditoría real capturada, RLS/grants reales, unique reales, idempotencia, ejecución de `bodeguero_split_p2` y verificación del advisory lock.
- Pruebas focales previas (1162) quedaron incluidas en la corrida ampliada.
- `pnpm typecheck` → PASÓ.
- `pnpm exec eslint <archivos tocados>` → PASÓ (sin salida, exit 0).
- `pnpm docs:index` / `pnpm docs:check` → PASÓ (713 specs sincronizadas).
- `pnpm sdd:check` → PASÓ (sin números repetidos; choques históricos congelados).
- `pnpm governance:check` → PASÓ (cápsula vigente).
- `node scripts/check-pending-migration-symbols.mjs` → PASÓ (0 ROJO, 1 AMARILLO declarado para 0603).
- `node scripts/migrations-lock.mjs verificar` → PASÓ (575 selladas, mayor 0601, 1 espera 0603, historia contra 062616735999).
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
