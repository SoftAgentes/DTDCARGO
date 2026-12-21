# SDD-0687 · fase 6a, Portal del cliente y móvil — handoff

- Owner: Worker `worker-0687-fase6a` (subagente asignado por el Director).
- Fecha: 2026-12-01.
- Rama: `SoftAgentes/0687-fase6a-portal-movil`, desde
  `origin/SoftAgentes/0687-fase4-cierre` (`50ffff167`, PR #851 sin fusionar).
  Cuando #851 entre a `main`, se trae `main` con merge.
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §5 fila 6, §5.1
  (Portal y Móvil), §5.2, §9, §15.3, §16; enmienda §17, subsección «Fase 6a».
- Decisión de Sam (2026-12-01): «Todo a 1.234,50 (Recomendado)» y «Sí, confirmo la A».
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge ni publicación.
- Carril: revisión previa (toca el Portal).

## OBJETIVO ORIGINAL

Llevar las cifras que se muestran en el Portal del cliente y en la app móvil a
`1.234,50` con `lib/shared/cifras.ts`, bajar el contrato de salida y registrar
la fase en §17.

## COMPLETADO

- §5.2: la rama `claude/sdd-0686-fase3-movil-noticias` ya no bloquea. `git diff
  origin/main origin/claude/sdd-0686-fase3-movil-noticias` sobre los cinco
  archivos de `app/m` da vacío: sus cambios de color están en `main`.
- Portal: compras (valor declarado, medidas de recepción, packing list del
  proveedor, documento de compra), detalle del envío (volumen y peso), facturas
  (IVA, tasa BCV con `fmtTasa`, volumen y peso de la puerta y de aceptar),
  perfil (entrega por m³) y el texto de WhatsApp de Referidos.
- Móvil: «Gastos hoy» del ERP móvil, kilos/capacidad/porcentajes/calificación de
  bodeguero y camionero, CBM del día del operario de China.
- Recibo del empleado: ya salía con `fmtUsd` (fase 3), pantalla y WhatsApp; se
  fija con prueba nueva. Cierra la fila del recibo de §15.3/§16.5.
- Contrato `cifras-salida-contract.test.ts`: salen 7 archivos; de 30/29/29 a
  23 archivos, 22 `enUS`, 27 `dolar`.
- Spec §17 «Fase 6a» con cambios, lo que queda a propósito y allowlist.

No se tocaron `lib/shared/cifras.ts`, `lib/money.ts`, PDF, correos, CSV,
`components/` ni `app/p`. La entrada (`payment-report-commands.ts`) no se tocó.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| Vitest `app/portal`, `app/m`, `lib/portal`, contratos `cifras*`, `kpi-cifra-en-tinta-contract`, `color-accion-fase3-movil-contract` | PASÓ, 174 archivos, 2561 pruebas |
| Pruebas nuevas (packing list, WhatsApp de referidos, recibo) y `PendingInvoiceGate` | PASÓ (incluidas arriba) |
| `kpi-cifra-en-tinta-contract` solo | PASÓ, 13 pruebas |
| ESLint sobre los archivos tocados | PASÓ con 0 errores; 1 advertencia preexistente en `DocumentReviewClient.tsx:55` (`react-hooks/exhaustive-deps`), no tocada |
| `tsc --noEmit` | PASÓ |
| `pnpm docs:check` · `pnpm sdd:check` | PASÓ |
| `git diff --check` | PASÓ |
| e2e (`e2e/`) con literales de Portal/móvil | NO APLICA: búsqueda sin coincidencias en `1,234.50` ni medidas |
| `pnpm verify` | NO EJECUTADO (fuera del encargo) |

## PENDIENTES DE ESTA TAREA

- Hecho: #851 entró a `main` (`db9294c96`); `main` traído con merge, sin
  cambios de contenido, y el contrato repetido en verde.
- El contrato y la cuenta total los tocan también 5a, 5b y 6b: al integrar, la
  cuenta final es la suma de las bajadas (el Director resuelve el choque).

## FUERA DE ALCANCE DETECTADO

- Gasto del ERP móvil: `canSubmit = Number(amount) > 0` sobre un `type="number"`;
  el aviso «Gasto … guardado» repite lo tecleado. Entrada, fases 1-2.
- Placeholders `0.00` en campos `type="number"` (reporte de pago, gasto móvil,
  recepción de China): se dejaron; el separador lo decide el navegador (R5).
- `DocumentReviewClient.tsx`: sin medida dice «Por completar kg»; se conservó.

## Impacto documental

Spec §17 (subsección Fase 6a). Sin otros documentos canónicos.

## HANDOFF AL DIRECTOR

Rama y PR listas para revisión previa. Depende de #851.
