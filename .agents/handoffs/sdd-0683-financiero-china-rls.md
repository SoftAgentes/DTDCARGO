# Handoff · SDD-0683 — Financiero China: RLS de superadministrador

- **Owner / sesión:** Miguel-AI · `ses_d6b0063b3ffeLiCH0888JED39q`
- **Ruta / rama:** `DTD-worktrees/financiero-china-rls` · `codex/financiero-china-rls` (base `origin/main` `b5c64861e`).
- **SDD:** `docs/specs/0683-financiero-china-rls-superadmin/spec.md`.
- **Objetivo:** cerrar el hallazgo de seguridad H-S1 reportado en SDD-0681 (fuera de Git porque el repo es público): alinear la RLS de las 7 tablas del Financiero China con el candado de superadministrador de la app y revocar `DELETE` directo.

## Hecho

- **Migración `0587_financiero_china_rls_superadmin.sql`:**
  - Reemplaza `"<tabla> by tenant"` por `"<tabla> superadmin"` en
    `supplier_charges`, `supplier_credit_notes`, `currency_conversions`,
    `partner_ledger_entries`, `supplier_claim_offsets`,
    `partner_statements` y `partner_statement_lines`: `tenant_id =
    get_user_tenant_id() AND is_tenant_admin() AND is_platform_admin()`.
  - Conserva policies de `service_role`.
  - Revoca `DELETE` a `anon` y `authenticated` en las 7 tablas (borrado lógico
    por `UPDATE deleted_at`).
  - Preflight y postflight en la propia migración.
- **Contrato PGlite** `lib/studio/__tests__/financiero-china-rls.migration.test.ts`:
  - policies viejas fuera / nuevas presentes, `DELETE` revocado;
  - support, admin sin plataforma, superadmin de otro tenant y platform admin
    sin rol admin: 0 filas y RLS rechaza escritura;
  - admin+platform del tenant: lee, inserta y hace soft delete; DELETE directo
    denegado;
  - `service_role` conserva acceso completo.
- **Baseline:** `0587_financiero_china_rls_superadmin` declarada en
  `pendingBelowCutoff` con el texto de espera y la exigencia de OK nominal.
- **Spec 0683** e índice regenerado.

## Medición de partida (solo catálogo, producción 2026-12-20)

`pg_policies` y `has_table_privilege` confirmaron las 7 tablas con policy
`by tenant` y `SELECT/INSERT/UPDATE/DELETE` para `authenticated`. No se leyó
ninguna fila de negocio.

## Validación

- `pnpm exec vitest run lib/studio/__tests__/financiero-china-rls.migration.test.ts --maxWorkers=1`: 4/4 PASÓ.
- `node scripts/migrations-lock.mjs`: 0 nuevas sin sellar (0587 en espera declarada).
- `node scripts/check-numbering.mjs`: sin números repetidos.
- `node scripts/build-docs-index.mjs`: índice regenerado (701 specs).
- Pendiente: eslint/typecheck/build/CI de la PR.

## Producción y cierre (2026-12-21)

- PR #907 fusionada a `main` (`524eab93d7a3d0d344b2792fd8a362111aa7ab42`), CI verde.
- Migración aplicada en `dtd-cargo` el 2026-12-21T01:00:44Z con OK nominal de
  Sam («Sí: aplico 0587_financiero_china_rls_superadmin en dtd-cargo y publico
  la API endurecida»); md5 `3efb292829d8183013f009d82249576b`, 5233 bytes;
  evidencia `/srv/ops/evidencias/apply-0587-dtd-cargo-20261221T010043Z`.
- Catálogo verificado: 7 policies `superadmin` + `service_role all`; sin
  `by tenant`; `DELETE` de `authenticated` en falso.
- Espera retirada y migración sellada en `migrations.lock.json` (sha256
  `e920184ca1bd665aa3d0c6ba08722a5b9c5b9eee78adfc1f1ff6b787b625793a`).
- Comentario de `lecturas-socio-gate.test.ts` actualizado a la RLS vigente.

## Pendientes

- Nada de esta SDD. La publicación de la web con la API endurecida va con
  `codex/api-lectura-hardening` (PR #908).

## Fuera de alcance detectado

- Otros hallazgos anotados fuera de Git (notas de facturación en historial de
  recepción y ficha de cliente sin gate en página) no se tocan en esta PR.
- Endurecimiento de la API de lectura de Miguel: va en `codex/api-lectura-hardening`.
