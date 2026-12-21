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

- PR #909 fusionada en `main` (`541fc0209`).
- Vitest focal de 0597 y del contrato de 0587: 7/7 PASÓ en su rama; CI verde de
  Calidad local, Carril y Contratos SQL en `424e5f6ab6`.
- Aplicada en `dtd-cargo` el 2026-12-21 con OK nominal de Sam (md5
  `55a0945d9d933afe9500e471d7636656`, 4977 bytes); cierre de espera sellado en
  la rama `codex/cierre-esperas-0576-0597`.

## Pendientes

1. Ninguno de esta tarea: espera retirada y sello registrado. No requiere
   publicación web.
