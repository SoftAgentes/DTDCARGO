# Handoff — SDD-0719 · Soporte del portal por casos, con archivos y Chatwoot

- **Owner:** Worker (Claude), encargo directo de Sam del 2026-12-01.
- **Worktree:** `Orca/DTDCARGO/ribbonworm` · **Rama:** `SoftAgentes/fix-chatwoot-envio-fotos` · **Base:** `main` en `664999267`.
- **SDD:** `docs/specs/0719-soporte-casos-con-archivos/spec.md` (approved, v0.1). Reserva local: `refs/dtd/reservations/0719`.
- **Permisos del encargo:** spec, implementación con pruebas y PR. Migración en producción y encendido de `soporte_casos`: OK nominal de Sam, cada uno, todavía no pedidos.

## Objetivo

El chat abierto del portal pasa a casos (título, número, seguimiento) con fotos, PDF y video en los dos sentidos
entre el portal y Chatwoot, y cierre desde Chatwoot. Decisiones de Sam en la spec, §2.

## Estado (2026-12-01)

- **Hecho:** PR A, la spec. `docs:check` PASÓ, `sdd:check` PASÓ, `git diff --check` PASÓ. `pnpm verify` NO EJECUTADO: el diff es solo documentos.
- **Pendiente de esta tarea:** PR B (base y contratos SQL), C (portal), D (puente), E (macro, runbook y smokes), según §7. Cada una en su rama y worktree, en serie, con `soporte_casos` apagado.
- **Antes de construir:** medir los NV de §6. El NV-2 (tope de subida de Chatwoot contra el video de 50 MB) puede pedir decisión de Sam.
- **Antes de pedir el encendido:** skill `revisar-datos-ve`.

## Impacto documental

- Reemplaza E10-D18, E10-D38 y E10-D44 de la SDD-0586. La 0586 no se edita en esta PR; se anota al cerrar la PR D.
- `docs/runbooks/chatwoot-portal-encendido.md` (fila 7, el adjunto) cambia con la PR D.

## FUERA DE ALCANCE DETECTADO

- `scripts/next-number.mjs` falla con `ENOENT` al inventariar: `git worktree list` conserva un worktree cuya carpeta ya no existe (`…\DTD-worktrees\0546-retirar-espera`, de otro usuario de Windows). La reserva de la 0719 se hizo a mano (stub en la rama y `refs/dtd/reservations/0719`). No se tocó ese worktree ni se corrió `prune`.
- En `../dtd-cerebro`, `git pull --ff-only` aborta por archivos sin seguimiento que chocan con los entrantes. No se tocó.
