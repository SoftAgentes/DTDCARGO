# Handoff — SDD-0729 precio público estimado en Embarques

Fecha: 2026-12-21.

- Owner: Worker (task_b0fc209cb2cd).
- Sesión: `orca_session_id:61cd7e1e-1fbc-475f-b9e5-50aad1bbad89`.
- Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/precio-publico-estimado-0729`.
- Rama: `codex/precio-publico-estimado-0729`.
- Base: `origin/main` `91560a8539aa10281758ee1a801da2d2cf6b1104`.
- SDD: `docs/specs/0729-precio-publico-estimado-embarques/spec.md` (número asignado por el Director).

## OBJETIVO ORIGINAL

En la vista de Embarques, mostrar un monto ESTIMADO con el precio público
(tarifa del cliente primero, pública después) cuando un embarque no tenga fila
en `invoices` (factura ni pre-orden), reutilizando la lógica de volumen/peso de
la calculadora o los estimados de importación. Prop separada en el servidor,
etiqueta clara de «Estimado»/«Precio público estimado», visible sólo para roles
con permiso de Facturación en Studio y nunca en el Portal del cliente. Mantener
el balance oculto hasta facturar; sin migración; sin tocar facturación,
`precioManual` ni el catálogo de SDD-0726.

## COMPLETADO

- `lib/studio/embarques-precio-estimado.ts` (nuevo): cálculo por embarque con
  `calcularEnvioLCL` (sin duplicar fórmulas), resolución de ciudad por destino,
  orden tarifa del cliente (`resolveRateForClient`, orígenes propia/pactada/
  descuento) → tarifa pública (`getPublicCbmRate`, la misma de `/tarifas`) →
  tarifa de la casa como último recurso. Cubre Puerta a Puerta DDP y
  Consolidado LCL; FCL y transporte terrestre no tienen fórmula pública por
  volumen/peso y se quedan sin estimado.
- `lib/studio/embarques-contenedores.ts`: tipos `EstimadoDeEmbarque`,
  `EstimadosDeContenedores`, `EstimadoAcumulado` y helper `sumarEstimados`, que
  salta siempre los embarques con factura o pre-orden (`facturas > 0`).
- `app/studio/(app)/embarques/page.tsx`: prop `estimados` separada de `montos`,
  preparada sólo con `rolLeeFacturas && veFacturacion` (accounting/admin y
  puerta del módulo `invoices` abierta) y sin incluir embarques con factura.
- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`: render del
  estimado en encabezado del contenedor (bajo el mismo ojo de privacidad),
  franja de totales y detalle por cliente; etiqueta «Estimado» y «Precio
  estimado, no facturado»; `Pagado` y `Saldo` en «—» mientras no haya factura.
  Con factura manda el monto real y no se muestra estimado encima.
- Pruebas nuevas: `lib/studio/__tests__/embarques-precio-estimado.test.ts`,
  `app/studio/(app)/embarques/__tests__/page-estimados-por-rol.test.ts` y
  `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.estimados.test.tsx`.
- Spec `0729` e índice `docs/specs/README.md` regenerado con `pnpm docs:index`.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| Vitest focal: 3 archivos nuevos + `EmbarquesClient.cajas-monto`, `EmbarquesClient.encabezado-cliente`, `page-monto-por-rol`, `page-exc0674-por-rol` | **PASÓ** — 7 archivos, 76 pruebas |
| ESLint de los 7 archivos de código/pruebas tocados | **PASÓ** — 0 errores, 0 advertencias |
| `pnpm typecheck` (`prune-next-types` + `tsc --noEmit`) | **PASÓ** |
| `pnpm docs:check` | **PASÓ** — índice sincronizado con 708 specs |
| `pnpm sdd:check` | **PASÓ** — sin números repetidos (sólo avisos históricos congelados) |
| `pnpm governance:check` / `pnpm components:check` | **PASÓ** |
| `pnpm verify` completo | **NO EJECUTADO** — el encargo pidió sólo los pasos focales; no se corren build ni e2e completos |

No se debilitó ni eliminó ninguna aserción existente. No se hizo migración ni
se tocó Supabase de producción.

## COMMITS

- `30841895f` — `feat(studio): SDD-0729 precio público estimado en Embarques`
  (implementación, pruebas y spec/índice).
- Commit que contiene este documento — handoff con PR y evidencia final.

## PR / BRANCH

- PR: https://github.com/SoftAgentes/DTDCARGO/pull/924
- Base: `main` (`91560a853`). Rama: `codex/precio-publico-estimado-0729`.
- Estado: abierta, sin fusionar ni publicar; va en carril con revisión previa
  (montos/permisos). La revisión independiente la lanza el Director.

## PENDIENTES DE ESTA TAREA

- Revisión independiente del Director y CI de la PR.
- Nada más para la aceptación funcional local.

## FUERA DE ALCANCE DETECTADO

- FCL (`fcl_directo`, `fcl_bodega`) y `transporte_terrestre` no tienen precio
  público por volumen/peso en `calcularEnvioLCL`; hoy quedan sin estimado. Si
  se quiere un estimado FCL (tarifa plana/ruta), requiere su propia spec.
- El estimado es de referencia comercial para el equipo; no crea pre-órdenes ni
  modifica facturación (Facturación sigue exigiendo sus líneas manuales).
- Las tarifas de cliente se resuelven con caché por cliente/servicio/destino;
  si en el futuro entran muchos clientes distintos por página, se puede llevar
  a una lectura en lote, sin cambiar el contrato de la prop.

## HANDOFF AL DIRECTOR

- Revisar PR #924 y lanzar revisión independiente.
- El worktree queda limpio tras el commit del handoff; el claim de escritura se
  libera al cerrar (`node scripts/harness-worktree.mjs release --owner task_b0fc209cb2cd`).
- No se fusionó, no se publicó y no se aplicó ninguna migración.
