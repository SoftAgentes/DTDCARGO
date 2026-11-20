# Handoff — SDD-0687 · Cifras en formato venezolano (1.234,50)

- Fecha: 2026-11-20
- Owner: Worker «Rebrand Design» (Claude Code), bajo el Director General
- Worktree: `.claude/worktrees/rebrand-design-aa6ba9`
- Rama: `claude/sdd-0687-cifras-formato-ve` (parte de `claude/rebrand-design-aa6ba9` más `origin/main` `2ea18799a`)
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`, estado `proposed`. Reserva del Director: `codex/sdd-reserve-0687` (`4b121866d`).
- Estado de tarea: **spec escrita; ninguna fase implementada.** Sin push, sin PR.
- Permisos: commits locales selectivos. Push y PR, con orden del Director. Sin merge, sin producción, sin base de datos.

## OBJETIVO ORIGINAL

Sam decidió el 2026-11-20 que las cifras se escriben `1.234,50` (la coma siempre es el decimal) y que, al teclear `1.234` en un campo de dinero, el sistema pide que se aclare. Citas literales en la spec, §1.

## COMPLETADO

- Spec real de la SDD-0687: inventario, el caso concreto por las tres vías de entrada (qué se escribe, qué se entiende hoy, qué se entenderá), qué pasa con lo ya guardado, la regla, la enmienda de NUM-01 (§4.1), seis fases con la entrada antes que la salida, aceptación con propiedad de ida y vuelta y mutantes, y riesgos.
- Índice de specs regenerado (`docs/specs/README.md`).

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| `docs:check` (con `node scripts/build-docs-index.mjs --check`) | **PASÓ** (668 specs) |
| `sdd:check` (con `node scripts/check-numbering.mjs`) | **PASÓ** |
| `governance:check`, `verify`, vitest, build | **NO EJECUTADO**: no hay cambio de producto ni de políticas. Requieren `pnpm install` en este worktree, con turno del Director |
| Comportamiento del analizador | **Leído en código, no ejecutado.** La tabla de §2 sale de la lectura de `parse-numeric-expression.ts` y de los conversores a mano; al abrir la fase 1 se confirma con pruebas antes de cambiar nada |

## PENDIENTE DE ESTA TAREA

1. Va **después** de SDD-0686.
2. Revisión independiente específica de la interpretación de cifras, que lanza el Director General.
3. Fases 1 y 2 (entrada) antes que cualquier cambio de lo que se muestra.
4. Decisiones de Sam (spec §9): símbolo de moneda, regla de CBM y peso, formato en chino, PDF de factura y estado de cuenta, tasa, y el punto único con una o dos cifras.

## FUERA DE ALCANCE DETECTADO

- Revisar montos que pudieron guardarse mal antes por los conversores a mano: no se puede detectar por formato y exige consulta sobre producción con autorización nominal de Sam. No se propone en esta spec.
- Lectores de archivos de terceros (BCV, extractos, importación de documentos): usan el formato de su fuente y no se tocan.
