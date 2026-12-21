# Handoff · Cierre de esperas de 0576 y 0597

- **Owner / sesión:** Miguel-AI · `ses_d6b0063b3ffeLiCH0888JED39q`
- **Rama:** `codex/cierre-esperas-0576-0597` (base `origin/main` `541fc0209`; worktree
  aislado `DTD-worktrees/cierre-esperas-0576-0597`).
- **Motivo:** encargo de Main tras la publicación de `541fc0209`: retirar las
  esperas de las migraciones ya aplicadas y sellar las huellas verificadas.
  Sin aplicar SQL ni activar Soporte.

## Hecho

- `node infra/ops/migraciones/retirar-espera.mjs 0576_soporte_casos_puente --md5 30c2b9977618d08dcf88f66b55aaf25f`
  - Saca la espera de `supabase/migrations-baseline.json`.
  - Quita su declaración de degradación de
    `supabase/pending-migration-symbol-declarations.json`.
  - La sella en `supabase/migrations.lock.json` con md5
    `30c2b9977618d08dcf88f66b55aaf25f`, 75459 bytes y sha256
    `de5c796b987e2f39df173064985bac8979f534c03f3b0c0990b0182a5c337d9d`.
  - El archivo `.sql` no se modificó: conserva su cabecera «NO APLICADA A
    PRODUCCIÓN» (el ledger guarda sus bytes exactos).
- `node infra/ops/migraciones/retirar-espera.mjs 0597_reparar_gate_0587_replay --md5 55a0945d9d933afe9500e471d7636656`
  - Saca la espera del baseline.
  - La sella en `supabase/migrations.lock.json` con md5
    `55a0945d9d933afe9500e471d7636656`, 4977 bytes y sha256
    `874df6adb9636fa6a7684a3adeb8776275e727c3f7ea6e1be74f35cc62efa6b3`.
- Queda como única espera declarada `0584_pago_previo_compra` (tiene su
  verificación de huella separada; no se toca aquí).
- **Pruebas actualizadas:**
  - `lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts`:
    el caso de «sin aplicar» pasa a «aplicada en producción: queda sellada con
    la identidad exacta del ledger» (sin espera, sello con bytes, md5 y forma
    exacta).
  - `lib/studio/__tests__/financiero-china-rls-replay.migration.test.ts`: nuevo
    caso que verifica que 0597 salió de `pendingBelowCutoff` y está sellada con
    bytes, md5 y forma exacta.
- `docs/specs/0683-financiero-china-rls-superadmin/spec.md` y
  `.agents/handoffs/sdd-0683-replay-0597.md` actualizados al estado aplicado.

## Validación

| Comprobación | Resultado |
|---|---|
| `node scripts/migrations-lock.mjs` | **PASÓ** — 570 selladas (la mayor: 0597), 1 espera sin sellar (`0584_pago_previo_compra`), 0 nuevas sin sellar |
| Vitest focal (`soporte-casos-puente.migration.test.ts` y `financiero-china-rls-replay.migration.test.ts`) | **PASÓ** — 2 archivos, 112 casos |
| ESLint focal de los dos archivos de prueba | **PASÓ** (código de salida 0) |
| `node scripts/build-docs-index.mjs --check` | **PASÓ** — índice sincronizado, 701 specs |
| `node scripts/check-numbering.mjs` | **PASÓ** — sin números repetidos |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ** — 0 ROJO · 1 AMARILLO declarado (0584) |
| `git diff --check` | **PASÓ** |
| `node scripts/tests/migrations-lock.node.mjs` | **PASÓ** — 23 pass, 0 fail |
| `pnpm exec tsc --noEmit` | **PASÓ** — código de salida 0 |
| `pnpm verify` completo y SQL en producción | **NO EJECUTADO** — sin Docker/Playwright ni aplicación SQL en este encargo; cambio de cierre de esperas y documentación |

## Pendientes de esta tarea

1. Revisión independiente y merge de la PR.
2. Actualizar #910 con el estado de la web `541fc0209` publicada y saludable
   (se hace en la rama documental `codex/docs-api-lectura-estado`).

## Fuera de alcance detectado

- `0584_pago_previo_compra` sigue en espera; su verificación corresponde a otro
  encargo.
- Soporte sigue apagado; este cambio no activa flags ni toca producción.

## Integración de 0584 (21 de diciembre)

La lectura de producción verificó la fila 20261217134021, MD5 c1379a49dd4bae74c326a29a0faed5bb, 39317 bytes y las 20 funciones. El cierre combinado deja cero esperas y cero declaraciones de degradación. Las cifras de validación anteriores corresponden al cierre inicial de dos migraciones.
