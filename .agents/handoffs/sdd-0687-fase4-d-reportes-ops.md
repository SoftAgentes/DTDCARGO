# SDD-0687 fase 4, grupo D: reportes, dirección, dashboard y operaciones

Rama `SoftAgentes/0687-fase4-d-reportes-ops`, base `SoftAgentes/0687-fase3-formateador-desde-main` (PR #845, sin fusionar). Depende de #845: al entrar a `main`, traer `main` con merge.

## Qué cambió

Todo número que se muestra en estos módulos pasa por `lib/shared/cifras.ts`.

- Reportes: `fmtNum` y valores del constructor con `fmtNumero`; el total exacto de «Sin facturar» (reporte y tarjeta de Dirección) con `fmtUsd` sobre el decimal exacto, sin pasar por `Number`.
- Dirección: alertas con `fmtMonto` sin decimales, margen con `fmtNumero`, cobertura.
- Dashboard: `money()` ahora es `fmtUsdCompact` (decisión 7 A: `$12,3K`, `$2K`, negativo `-$2K`); margen promedio y últimas cotizaciones.
- TMS, despacho, naviera, embarques y SeaRates: porcentajes, toneladas, CBM, km, calificaciones, cajas y montos de incidentes.

## Se dejó a propósito (internos, no se muestran como cifra)

- `reportes/_components/charts.tsx:122`: coordenadas SVG del trazado. Línea 364 usa `Math.round` para un porcentaje de torta ya en el DOM; sin cambio de formato.
- `naviera/_components/ContainerIsoView.tsx:89` (viewBox) y `lib/studio/naviera/zones.ts:272` (puntos de polígono): geometría SVG.
- `NavieraClient.tsx:1512`: latitud y longitud GPS, son coordenadas.
- `FacturarContenedor.tsx:184`: `(centavos / 100).toFixed(2)` es el valor que viaja al servidor; no se formatea.
- `lib/studio/rate-snapshots/sin-facturar.ts:139`: validación interna de centavos.
- Fechas y horas con `es-VE` (`toLocaleDateString`, `Intl.DateTimeFormat`): no son cifras.
- `reports/builder-types` y exportaciones CSV: fase 5.

## Cambios visibles

- Miles y decimales pasan a `1.234,5`; porcentajes con coma (`40,0%`).
- `fmtNumero` agrupa siempre: 4 cifras dan `1.234` (antes `toLocaleString("es-VE")` daba `1234`).
- Compactos: `$2.0K` pasa a `$2K`; el negativo pasa de `$-2.0K` a `-$2K`.
- Peso de un embarque: `12.50 kg` pasa a `12,50 kg` (dos decimales fijos).

## Pruebas

- Actualizadas sin debilitar: `dashboard-types`, `dashboard-kpi-queries`, `direccion/queries`, `SinFacturarCard`, `embarques-sin-facturar/page`, `EmbarquesClient.facturar`.
- Vitest enfocado sobre los directorios tocados: 73 archivos, 832 pruebas, PASÓ.
- `pnpm exec tsc --noEmit`: PASÓ. ESLint sobre lo tocado: 0 errores, 1 aviso previo (`accent` sin usar en `DriversTab.tsx`).
- `pnpm verify` completo: NO EJECUTADO (el portón es el CI).

## Pendientes y FUERA DE ALCANCE DETECTADO

- El contrato que congela la lista de `toFixed`/`en-US` de la fase 4 no se tocó aquí.
- Impacto documental: ninguno más allá de este handoff.
