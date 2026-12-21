# Handoff · Cierre de esperas de 0576, 0597 y 0584

- **Owner / sesión:** Miguel-AI · `ses_d6b0063b3ffeLiCH0888JED39q`
- **Rama:** `codex/cierre-esperas-0576-0597` (base `origin/main` `541fc0209`; worktree
  aislado `DTD-worktrees/cierre-esperas-0576-0597`).
- **Motivo:** encargo de Main tras la publicación de `541fc0209`: retirar las
  esperas de las migraciones ya aplicadas y sellar las huellas verificadas.
  Sam pidió retirar los tres avisos (0576, 0597 y 0584). Sin aplicar SQL ni
  activar Soporte.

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
- `node infra/ops/migraciones/retirar-espera.mjs 0584_pago_previo_compra --md5 c1379a49dd4bae74c326a29a0faed5bb`
  - Saca la espera del baseline y quita su declaración de degradación.
  - La sella en `supabase/migrations.lock.json` con md5
    `c1379a49dd4bae74c326a29a0faed5bb`, 39317 bytes y sha256
    `204a4fad0b87ce27ea1130bcd3cdf84814916d69a75a304906f21dc0a5e95e85`.
    Versión del ledger verificada por Main: `20261217134021`.
  - El archivo `.sql` queda intacto.
- **Resultado:** `pendingBelowCutoff` queda vacío (`{}`), `degradations` queda
  vacío (`[]`) y `migrations.lock.json` tiene las tres migraciones selladas.
- **Pruebas actualizadas:**
  - `lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts`:
    el caso de «sin aplicar» pasa a «aplicada en producción: queda sellada con
    la identidad exacta del ledger» (sin espera, sello con bytes, md5 y forma
    exacta).
  - `lib/studio/__tests__/financiero-china-rls-replay.migration.test.ts`: nuevo
    caso que verifica que 0597 salió de `pendingBelowCutoff` y está sellada con
    bytes, md5 y forma exacta.
  - `lib/studio/__tests__/pago-previo-compra-sello.migration.test.ts`: nuevo
    contrato que verifica que 0584 salió de `pendingBelowCutoff`, está sellada
    con bytes, md5 y forma exacta y no tiene degradación declarada.
- `docs/specs/0683-financiero-china-rls-superadmin/spec.md` y
  `.agents/handoffs/sdd-0683-replay-0597.md` actualizados al estado aplicado.

## Validación

| Comprobación | Resultado |
|---|---|
| `node scripts/migrations-lock.mjs` | **PASÓ** — 571 selladas (la mayor: 0597), 0 esperas sin sellar, 0 nuevas sin sellar |
| Vitest focal (puente 0576, replay 0597 y sello 0584) | **PASÓ** — 3 archivos, 113 casos |
| ESLint focal de los archivos de prueba | **PASÓ** (código de salida 0) |
| `node scripts/build-docs-index.mjs --check` | **PASÓ** — índice sincronizado, 701 specs |
| `node scripts/check-numbering.mjs` | **PASÓ** — sin números repetidos |
| `node scripts/check-pending-migration-symbols.mjs` | **PASÓ** — 0 ROJO · 0 AMARILLO declarado |
| `git diff --check` | **PASÓ** |
| `node scripts/tests/migrations-lock.node.mjs` | **PASÓ** — 0 fail (duración 23,8 s) |
| `pnpm exec tsc --noEmit` | **PASÓ** — código de salida 0 |
| `pnpm verify` completo y SQL en producción | **NO EJECUTADO** — sin Docker/Playwright ni aplicación SQL en este encargo; cambio de cierre de esperas y documentación |

## Pendientes de esta tarea

1. Revisión independiente y merge de la PR #913.

## Fuera de alcance detectado

- Soporte sigue apagado; este cambio no activa flags ni toca producción.
- SQL sin tocar: las tres migraciones quedan intactas.

## Integración de 0584 (21 de diciembre)

La lectura de producción verificó la fila 20261217134021, MD5 c1379a49dd4bae74c326a29a0faed5bb, 39317 bytes y las 20 funciones. El cierre combinado deja cero esperas y cero declaraciones de degradación. Las cifras de validación de la tabla corresponden al cierre de las tres migraciones (revalidado tras incluir 0584).
