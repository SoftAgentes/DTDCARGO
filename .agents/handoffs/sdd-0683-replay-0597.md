# Handoff · SDD-0683 — reparación de replay de 0587 (0597)

- **Owner / sesión:** Miguel-AI · `ses_d6b0063b3ffeLiCH0888JED39q`
- **Ruta / rama:** `DTD-worktrees/reparar-gate-0587-replay` · `codex/reparar-gate-0587-replay` (base `origin/main` `373eb8af8`).
- **SDD:** `docs/specs/0683-financiero-china-rls-superadmin/spec.md`.
- **Motivo:** revisión independiente de #907. El preflight de 0587 exigía un
  `platform_admins` no vacío; en replay de branch efímero la tabla queda vacía
  por el bootstrap omitido (0273/0282), como documenta 0388. 0587 ya está
  aplicada y sellada: no se edita.

## Hecho

- **`0597_reparar_gate_0587_replay.sql`**: sólo toca
  `supabase_migrations.schema_migrations`. Baja el único
  `raise exception '0587 abortado:` a `raise notice` en la fila del ledger de
  0587; el resto del payload queda byte a byte igual (ida y vuelta); idempotente;
  preflight/postflight; no siembra usuarios; no cambia policies.
- Declarada en `pendingBelowCutoff`; agregada a `LEDGER_ONLY` de
  `scripts/check-schema-rebuild.mjs` por ser sólo-ledger.
- **Pruebas:**
  - `lib/studio/__tests__/financiero-china-rls.migration.test.ts` ampliado:
    INSERT y UPDATE en las 7 tablas (y rechazo de escritura a roles sin
    superadmin, soft delete del admin+platform, DELETE directo denegado).
  - `lib/studio/__tests__/financiero-china-rls-replay.migration.test.ts`:
    0597 parchea sólo el gate, preserva el resto, idempotente, preflight 0/2,
    replay con `platform_admins` vacía aplica el payload parcheado y crea las 7
    policies + revoca DELETE sin sembrar admins; control rojo con el original.
- Spec 0683 actualizada con la reparación.

## Validación

- Pendiente de ejecutar en este worktree: Vitest focal, eslint, typecheck/CI.
- No se aplica 0597 en producción (sin OK nominal aún); no requiere publicación
  web.

## Pendientes

1. Revisión independiente / merge de la PR de seguimiento.
2. OK nominal de Sam que nombre `0597_reparar_gate_0587_replay` y el servidor
   `dtd-cargo`; aplicar con `docs/runbooks/aplicar-migraciones-prod.md`, luego
   `retirar-espera.mjs`.
