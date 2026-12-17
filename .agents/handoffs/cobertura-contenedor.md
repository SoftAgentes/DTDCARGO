# Cobertura de facturación por contenedor — Worker

- Owner/sesión: `cobertura-20261217` (retomado por sesión con `orcaSessionId` de Sam, 2026-12-17).
- Worktree: `DTD-worktrees/cobertura-facturacion-contenedor`.
- Rama: `codex/cobertura-facturacion-contenedor`.
- Base: `origin/main` `6ba68dcf276efd4786714b4344bb95594b623642`.
- SDD: 0574, adenda 2026-12-17. Estado de la adenda: implementada y validada localmente; SDD permanece `in-progress` hasta integración/revisión del Director.

## OBJETIVO ORIGINAL

Consulta de solo lectura sobre Reportes que muestre una fila por embarque vigente de un contenedor, clasifique su cobertura documental, permita filtrar, cotejar opcionalmente un padrón local de códigos y exportar a XLSX exactamente las filas y totales de la pantalla.

## COMPLETADO

- **Modelo puro** (`lib/studio/reports/container-coverage.ts`): `clasificarCobertura`, `resumirCobertura`, `filtrarCobertura`, `cotejarPadron`, `siguientePasoCobertura`. Cruza vínculo directo (`invoices.shipment_id`), líneas por código (`invoices.lines[].shipmentCode`) y vínculo canónico (`exc0674_envios_cubiertos`); deduplica por factura, excluye anuladas/borradas, marca conflicto por documento múltiple o código ambiguo y deja `no_verificable` ante lectura parcial, error o estado desconocido. Provisional = Shipping Mark `DTD-0000` (contador transversal).
- **Consulta** (`lib/studio/reports/container-coverage-queries.ts`): sesión exclusivamente, `getStudioAccess` + `canAccessModule("reports")`, tenant explícito y paginación completa (`fetchAllPaged`/`fetchAllByIds`). Contenedores y asignaciones vigentes por fecha y PK. `invoices` y `exc0674_envios_cubiertos` solo con rol `accounting`/`admin` y `moduleViewDenial("invoices")` limpio. Nombres de cliente bajo `readCanSeeClientNames`. Límite de cuatro consultas concurrentes por bloque de códigos.
- **Corrección de serialización Supabase**: `.contains("lines", …)` envía JSON literal (`filtroLineasPorCodigo`, `cs.[{"shipmentCode":"…"}]`), no un Array que supabase-js convertía en `cs.{[object Object]}`. Prueba con cliente real de Supabase y `fetch` interceptado.
- **UI** (`app/studio/(app)/reportes/cobertura-contenedor/`): selector de contenedor, filtros combinables de origen, cobertura, estado de marca y cliente del contenedor seleccionado, resumen y detalle con el mismo conjunto, cotejo opcional de padrón local sin envío ni persistencia, exportación XLSX dinámica y estados explícitos de lectura parcial/permiso ausente. Enlace de entrada desde `/studio/reportes`.
- **Exportación XLSX** (`lib/studio/reports/container-report-xlsx.ts`, incorporada en `598e1917f`): hojas Resumen, Detalle y Criterios con filas filtradas, totales del modelo, filtros, advertencias y fechas Caracas.
- **Frontera de lectura**: `scripts/__tests__/invoice-read-boundary.test.mjs` actualizada al alta del lector (26 entradas, 54 llamadas, 3 lecturas de `invoices` en el módulo de cobertura).
- **Documentación**: adenda 2026-12-17 en `docs/specs/0574-embarques-sin-facturar/spec.md` con contrato, límites y allowlist exacta.

## VALIDACIÓN

- **PASÓ 30/30**: `vitest run lib/studio/reports/container-coverage.test.ts lib/studio/reports/container-coverage-queries.test.ts "app/studio/(app)/reportes/cobertura-contenedor/CoberturaContenedor.test.tsx" lib/studio/reports/container-report-xlsx.test.ts --pool=threads --maxWorkers=1` (4 archivos; incluye 86/2/24 = 112, 18 provisionales, tres vínculos, dedupe/anuladas/conflicto, permisos/tenant, incompletitud, UI y binario XLSX reabierto).
- **PASÓ 19/19**: repetición final de `container-coverage.test.ts` y `container-coverage-queries.test.ts` tras el ajuste de tipos (el cambio fue únicamente la anotación `marca`).
- **PASÓ 4/4**: `vitest run scripts/__tests__/invoice-read-boundary.test.mjs --pool=threads --maxWorkers=1`.
- **PASÓ**: ESLint focal con `--max-warnings 0` sobre los diez archivos de producto/pruebas tocados.
- **PASÓ**: `pnpm typecheck` (exit 0; `[tipos-de-ruta] sanos`).
- **PASÓ**: `pnpm docs:check` (699 specs sincronizadas), `pnpm sdd:check` (sin números repetidos) y `pnpm governance:check` (29 políticas, cápsula vigente).
- **PASÓ**: `node scripts/check-rsc-boundary.mjs` (2203 módulos), `validate-component-registry.mjs`, `check-feature-constants.mjs`.
- **PASÓ 51/51**: `vitest run lib/studio/__tests__/rbac-action-scan.test.ts`.
- **PASÓ 38/38**: contratos `cierre-color-studio-contract.test.ts` y `claridad-t5e-contract.test.ts`.
- **PASÓ**: `git diff --check`; guard con `--owner cobertura-20261217` antes de editar y antes de commitear.
- **NO EJECUTADO**: `pnpm verify` completo, build de Next, navegador real y pruebas RLS contra Supabase productivo; corresponden al cierre integrado que decide el Director. No se usaron filas reales ni credenciales productivas.
- **FALLÓ y corregido**: primer `pnpm typecheck` reportó `TS2322` en `container-coverage.ts:86` (`marca` inferida como `string`); se anotó con `FilaCobertura["marca"]` y el segundo typecheck pasó.

## COMMITS

- `598e1917f` — `feat(studio): SDD-0574 — exportar cobertura por contenedor en XLSX` (aportado por el worker de exportación e incorporado a esta rama).
- `8efa0a1a9` — `feat(studio): SDD-0574 — cobertura de facturación por contenedor` (modelo, consulta, correcciones, UI, pruebas, frontera y adenda).
- Commit documental posterior: este handoff.

## PR / BRANCH

Rama local `codex/cobertura-facturacion-contenedor`; sin push, PR, merge ni producción. Worktree conservado. El ajuste de centavos del Constructor vive en la rama separada `codex/reportes-centavos-20261217` (`09d526387`) y queda para integración del Director.

## PENDIENTES DE ESTA TAREA

- Integración del Director con la rama de centavos (`09d526387`) y, si corresponde, publicación de rama/PR y revisión independiente.
- Verificación integrada (`pnpm verify`, build, navegador y RLS real) cuando el Director lo autorice.
- Cuando Operaciones/Facturación aporten el padrón original verificable del DTD 64, sustituir el cotejo manual por la fuente conectada.

## FUERA DE ALCANCE DETECTADO

- El padrón original del DTD 64 no está conectado a Studio; la consulta lo declara `origen sin cotejar` y no infiere originales ni adicionales.
- El estado mostrado es el actual al extraer, no un corte histórico reproducible.
- Otros reportes de la siguiente tanda (cobros/pagos por vencer, margen por contenedor, pagos previos pendientes de asiento) no se implementan en esta tarea.

## HANDOFF AL DIRECTOR

Todo el código y las pruebas de la cobertura están en los commits `598e1917f` y `8efa0a1a9` sobre la base `6ba68dcf2`. No hay push ni merge. Para cerrar: revisar la adenda de SDD-0574, integrar la rama de centavos, ejecutar la verificación integrada y liberar/eliminar el worktree solo con evidencia de integración. Claim liberado al cerrar este handoff.
