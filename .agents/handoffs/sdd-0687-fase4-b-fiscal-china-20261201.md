# Handoff · SDD-0687 fase 4, grupo B (Financiero China, Fiscal, SENIAT)

- Owner: Worker (subagente del Director), claim `worker-0687-fase4-b`
- Fecha: 2026-12-01
- Rama: `SoftAgentes/0687-fase4-b-fiscal-china`
- Base: `origin/SoftAgentes/0687-fase3-formateador-desde-main` (PR #845, sin fusionar). Cuando #845 entre a `main`, traer `main` con merge.
- Spec: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` (§5 fila 4, §6, §15)
- Permisos: push de la rama y PR a `main`. Sin merge ni publicación.

## Objetivo

Que todo número que se muestra en Financiero China, Fiscal y SENIAT pase por
los formateadores de `lib/shared/cifras.ts` (vía `lib/money.ts`), sin tocar lo
que se guarda, se parsea o sale del sistema.

## Completado

| Archivo | Antes | Ahora |
|---|---|---|
| `financiero-china/_components/ChargesTab.tsx`, `CreditNoteDrawer.tsx`, `StatementDetail.tsx` | `$`/`¥` + `en-US` | `fmtMonto(n, { simbolo })` |
| `ClaimOffsetsTab.tsx` | `usd()` en-US | `fmtUsd` |
| `ConversionsTab.tsx` | en-US y `toFixed(2)%` | `fmtUsd`, `fmtAmount`, `fmtNumero` (`1,25%`) |
| `ImportStatementDrawer.tsx`, `ReconciliationTab.tsx` | en-US con mínimo 2 decimales (hasta 3) | `fmtUsd` y `fmtMonto(¥)`, 2 decimales |
| `LedgerTab.tsx` | RMB con U+2212 y en-US | `fmtMonto(¥)`, guion ASCII; el cero sigue como «—» |
| `PartnerAlertsBanner.tsx` | `USD 1,234.50` | `USD 1.234,50` (`fmtAmount`) |
| `fiscal/_components/FiscalClient.tsx` | en-US y `toFixed(2)%` en pantalla | `fmtAmount` y `fmtNumero` (`16,00%`) |
| `WithholdingsView.tsx` | en-US en pantalla | `fmtAmount` y `fmtNumero` |
| `WithholdingDrawer.tsx` | monto retenido en-US | `fmtAmount` (oculto `amount` sigue siendo `String(n)`) |
| `seniat/_components/CustomsKpis.tsx`, `CustomsFilingsList.tsx` | `$1.2K` a mano | `fmtUsdCompact` (`$1,2K`, `$1,25M`) |
| `CustomsTaxTab.tsx`, `FilingDetailDrawer.tsx`, `CreateFilingDrawer.tsx` (total) | `$` + en-US | `fmtUsd` |
| `CostHelpers.tsx` | `$` + `toFixed(0)` | `fmtMonto(n, { max: 0 })` |
| `CustomsAgentsTab.tsx`, `FilingDetailDrawer.tsx` (rating) | `toFixed(1)` | `fmtNumero(n, { min: 1, max: 1 })` |

## Dejado a propósito

- **Libro de Ventas/Compras y Retenciones impresos** (`PrintLayout`, `window.print`
  → «Guardar como PDF»): conservan `1,234.50` y `16.00%` en funciones
  `fmtMoneyImpreso`, `fmtMoneyOrDashImpreso`, `fmtRateImpreso` (FiscalClient) y
  `fmtMoneyImpreso` (WithholdingsView), con comentario. Es documento para el
  contador que sale del sistema: fase 5 y decisión 4 de §9. La prueba nueva fija
  que el impreso no cambia. Quedan como `en-US` en la lista del contrato de salida
  hasta la fase 5.
- **CSV de libros SENIAT y Retenciones** (`exportCsv` con `rowsToCsv`): ya
  escriben números crudos; no se tocaron (fase 5).
- `CreateFilingDrawer.tsx:327-328` `setIgtf(v.toFixed(2))`/`setIva(...)`: llenan
  el valor de un input; uso interno.
- `CustomsTaxTab.tsx` `width: ${pct}%`: CSS, uso interno.
- `StatementDetail.tsx` «Conciliado» `${pct}%`: entero de 0 a 100 (`Math.round`), no necesita formateador.
- `lib/studio/fiscal/types.ts:258,302` `r.rate.toFixed(2)`: clave de agrupación por alícuota, uso interno. El archivo no formatea para mostrar: no se tocó.
- `lib/studio/partner-finance/statement-parser.ts`: excepción (lee formato de terceros).
- `FiscalConfig.tsx:387` y `FilingDetailDrawer.tsx:70`: fechas, no cifras.

## Cambios visibles

- Todo pasa a `1.234,50`; NaN o nulo se ve «—» (decisión 8 A).
- Totales de extractos importados: antes podían mostrar 3 decimales (en-US con
  solo mínimo 2); ahora 2.
- KPI de SENIAT: `$1.2K` → `$1,2K`; desde un millón, `$1,25M` (antes `$1,250K`).
- Mayor RMB negativo: `−¥` → `-¥`.

## Validación

| Comprobación | Resultado |
|---|---|
| `vitest run` de `app/studio/(app)/{fiscal,seniat,financiero-china}` | PASÓ, 9 archivos, 52 pruebas |
| Contratos del Studio que nombran estos módulos (avisos-finanzas, action-result, cierre-color, color g4/g8, drawer-derived-state, fechas, render-input-stability, url-filter-state) | PASÓ, 9 archivos, 77 pruebas |
| `eslint --max-warnings=0` sobre las tres carpetas | 0 errores, 1 advertencia preexistente (`accent` sin usar en `CustomsAgentsTab.tsx:171`, no tocada) |
| `tsc --noEmit` | PASÓ |
| `git diff --check` | PASÓ |
| `pnpm verify` | NO EJECUTADO por instrucción (otros Workers en la PC; el portón es el CI) |

Pruebas nuevas o ampliadas:

- `app/studio/(app)/fiscal/_components/cifras-en-pantalla.test.tsx` (pantalla en `1.234,50`, impreso en `1,234.50`).
- `app/studio/(app)/seniat/_components/cifras-en-pantalla.test.tsx` (KPI compacto y resumen de impuestos).
- `PartnerAlertsBanner.test.tsx`: caso de monto con miles.
- `WithholdingDrawer.test.tsx`: expectativa `2,625.75` → `2.625,75`; el oculto sigue `2625.75`.

## Impacto documental

No se editó la spec: el contrato de salida y la allowlist de la fase 4 los cierra
el Director al final. Archivos de este grupo que siguen con `en-US` a propósito:
`fiscal/_components/FiscalClient.tsx` y `WithholdingsView.tsx` (solo impreso).

## Pendientes de esta tarea

- Traer `main` con merge cuando #845 se fusione y repetir las pruebas enfocadas.
- Revisión independiente y CI verde en la cabeza.

## FUERA DE ALCANCE DETECTADO

- Advertencia ESLint preexistente: `accent` sin usar en `seniat/_components/CustomsAgentsTab.tsx:171`.
- Los demás archivos de las tres carpetas (drawers de alta, clientes, `page.tsx`) no estaban asignados; una búsqueda de `toLocaleString`, `toFixed` y `en-US` no encontró cifras a mano en ellos (solo la fecha de `FiscalConfig.tsx`).
