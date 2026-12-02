# Handoff · cobros-en-dolares-1-calculo

- **Owner:** worker-cobros-en-dolares-1 (subagente Worker, encargo de Dir_DTD)
- **Ruta:** `.claude/worktrees/agent-a122855ab7a749d9d`
- **Rama:** `SoftAgentes/cobros-en-dolares-1-calculo`, desde `origin/main` 2ea8d3bc2
- **SDD:** 0687 §25 (addendum «Se cobra en dólares»)
- **Carril:** con revisión previa (cobros/montos)
- **Permisos:** commits, push de la rama propia y PR contra main. Sin merge, sin publicar, sin migraciones.

## OBJETIVO ORIGINAL

PR 1 de 4 de «Se cobra en dólares» (Sam, 2026-12-01, opción A, sin migración):
(a) addendum §25 en la spec 0687 con la decisión, la regla del saldo exacto, la
factura sin tasa, el plan de 4 PR y el caso abierto del pago sin referencia;
(b) `lib/shared/cobro-en-dolares.ts` con `montoDeFacturaDesdeUsd` sobre la
aritmética de `lib/shared/fx.ts`, y sus pruebas con mutantes.

## COMPLETADO

- `lib/shared/cobro-en-dolares.ts`: `montoDeFacturaDesdeUsd({ usd, currency, fxRate, total, paid })`
  → `{ ok: true, montoFactura, liquida, usdSaldo }` o `{ ok: false, motivo }` con
  `sin-tasa`, `excede` (trae `usdSaldo`), `monto-invalido`, `moneda-desconocida`,
  `no-exacto` (tasa < 1, falla cerrado). Exporta `AVISO_COBRO_SIN_TASA` con el
  texto aprobado. Reutiliza `deUsdAMoneda`, `usdOrNull`, `toUsd`, `tasaValida`,
  `normalizarMoneda`; no duplica aritmética.
- `lib/shared/fx.ts`: solo el comentario de `deUsdAMoneda` (ya no dice «no se usa
  para guardar montos»; documenta el uso en el cobro y la propiedad de ida y vuelta).
- `lib/shared/__tests__/cobro-en-dolares.test.ts`: 27 pruebas.
- Spec 0687 §25.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit -p .` | PASÓ (0 errores) |
| `eslint` de los 3 archivos de código | PASÓ |
| `vitest run lib/shared` | PASÓ (26 archivos, 641 pruebas) |
| `pnpm docs:check` | PASÓ (698 specs) |
| `pnpm sdd:check` | PASÓ |
| `git diff --check` | PASÓ |
| `pnpm verify` completo (build y gates) | NO EJECUTADO: cambio en `lib/shared` sin importadores todavía; lo cubre el CI de la PR |

Mutantes (cada uno de una línea en `cobro-en-dolares.ts`, archivo restaurado después):

| Mutante | Pruebas en rojo |
|---|---|
| M1 sin la regla del saldo exacto | 2 |
| M2 redondear hacia abajo | 2 |
| M3 dividir en vez de multiplicar | 3 |
| M4 no rechazar el exceso | 1 |
| M5 USDT no pasa 1:1 | 2 |
| M6 sin tasa que convierte | 7 |

## PENDIENTES DE ESTA TAREA

- Revisión independiente y CI verde en la cabeza de la PR (los lanza el Director).

Siguientes PR del plan (no son de esta tarea): 2 Studio Registrar cobro/abono;
3 Identificar pago, Revisar pago reportado y aviso de reportes; 4 Portal Reportar pago.

## FUERA DE ALCANCE DETECTADO

- Ninguno nuevo. El caso del pago sin referencia en USD contra factura VES queda
  declarado en §25 como PR 5 opcional con migración, no pedida.

## Impacto documental

- Spec 0687 §25 (canónica de la decisión). `project-rules.md` §Dinero no cambia
  en esta PR: su frase «Los formularios que escriben un monto en la moneda del
  documento la conservan mientras no se decida otra cosa» conviene actualizarla
  en la PR 2, cuando cambie el primer formulario.

## HANDOFF AL DIRECTOR

PR lista para revisión independiente; no fusionar sin APPROVED y CI verde en la cabeza exacta.
