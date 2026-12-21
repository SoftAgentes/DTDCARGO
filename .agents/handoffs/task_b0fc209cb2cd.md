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
  orden tarifa propia del cliente (`resolveRateForClient`, orígenes
  propia/pactada/descuento; origen `cliente`) → precio público de `/tarifas`:
  `getPublicCbmRate` (origen `publico`) → mismo fallback de `CONFIG` que usa la
  calculadora (`CONFIG.tarifaBaseCBM`/`CONFIG.minimoFacturable`, origen
  `configuracion`) si falta la pública. No usa la lista de la casa filtrada por
  ciudad. Consolidado LCL sin tarifa del cliente usa `CONSOLIDADO_CBM_RATE`
  (origen `configuracion`). Cubre Puerta a Puerta DDP y Consolidado LCL; FCL y
  transporte terrestre no tienen fórmula pública por volumen/peso y se quedan
  sin estimado.
- `lib/studio/embarques-contenedores.ts`: tipos `EstimadoDeEmbarque`,
  `EstimadosDeContenedores`, `EstimadoAcumulado` y helper `sumarEstimados`, que
  salta siempre los embarques con factura o pre-orden (`facturas > 0`).
- `lib/studio/embarques-contenedores-queries.ts` + `page.tsx`: la lectura de
  montos acepta los ids de todos los embarques (opcional; sin el tercer
  argumento conserva su alcance anterior) y la página le pasa todos los ids,
  también los que no van en contenedor. Así una factura/pre-orden fuera de
  contenedor entra en `conFactura` y no recibe estimado, y el monto real se
  conoce igual.
- `app/studio/(app)/embarques/page.tsx`: prop `estimados` separada de `montos`,
  preparada sólo con `rolLeeFacturas && veFacturacion` (accounting/admin y
  puerta del módulo `invoices` abierta) y sin incluir embarques con factura.
- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`: render del
  estimado en encabezado del contenedor (bajo el mismo ojo de privacidad),
  franja de totales y detalle por cliente; etiqueta «Estimado» y «Precio
  estimado, no facturado»; `Pagado` y `Saldo` en «—» mientras no haya factura.
  Con factura manda el monto real y no se muestra estimado encima. En
  contenedor mixto el monto real se queda y el estimado de los embarques sin
  factura se muestra aparte.
- Pruebas nuevas/ampliadas:
  `lib/studio/__tests__/embarques-precio-estimado.test.ts` (11 pruebas),
  `app/studio/(app)/embarques/__tests__/page-estimados-por-rol.test.ts` (6),
  `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.estimados.test.tsx`
  (5) y `lib/studio/__tests__/embarques-cajas-y-monto.test.ts` (pre-orden fuera
  de contenedor).
- Spec `0729` actualizada (fallback público/CONFIG, orígenes honestos,
  pre-orden fuera de contenedor y limitaciones documentadas) e índice
  `docs/specs/README.md` regenerado con `pnpm docs:index`.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| Vitest focal (corrección de revisión): 3 archivos de Embarques/estimado + `embarques-cajas-y-monto`, `EmbarquesClient.cajas-monto`, `EmbarquesClient.encabezado-cliente`, `page-monto-por-rol`, `page-exc0674-por-rol` | **PASÓ** — 8 archivos, 95 pruebas |
| ESLint de los 9 archivos de código/pruebas tocados | **PASÓ** — 0 errores, 0 advertencias |
| `pnpm typecheck` (`prune-next-types` + `tsc --noEmit`) | **PASÓ** |
| `pnpm docs:check` | **PASÓ** — índice sincronizado con 708 specs |
| `pnpm sdd:check` | **PASÓ** — sin números repetidos (sólo avisos históricos congelados) |
| `pnpm governance:check` / `pnpm components:check` | **PASÓ** |
| `pnpm verify` completo | **NO EJECUTADO** — el encargo pidió sólo los pasos focales; no se corren build ni e2e completos |

No se debilitó ni eliminó ninguna aserción existente (las 76 pruebas de la
primera ronda siguen dentro de las 95). No se hizo migración ni se tocó Supabase
de producción.

## Revisión independiente (corrección posterior)

1. **MEDIO — fallback público alineado con `/tarifas`:** corregido. Si
   `public_cbm_rate` falla se usa `CONFIG.tarifaBaseCBM` y
   `CONFIG.minimoFacturable` (origen `configuracion`), no la lista de la casa
   filtrada por ciudad, y nunca se etiqueta como `publico` un camino que no lo
   es. Orígenes honestos: `cliente`, `publico`, `casa` (reservado, hoy no se
   produce) y `configuracion`.
2. **BAJO (a) — `conFactura` fuera de contenedor:** corregido;
   `leerMontosDeContenedores` recibe opcionalmente los ids de todos los
   embarques y `page.tsx` los pasa, con prueba de pre-orden fuera de contenedor.
3. **BAJO (b) — pruebas faltantes:** añadidas de fallback público vs. casa vs.
   CONFIG, origen correcto en cada camino, pre-orden fuera de contenedor,
   contenedor mixto y prueba de lectura de `invoices` con todos los ids.
4. **Documentado sin cambiar ahora** (también en la spec, sección 4.1):
   - bucle secuencial de hasta 500 embarques (riesgo de rendimiento a revisar
     después; posible lectura en lote);
   - supuesto de embalaje `estandar`, sin baterías y sin carga especial;
   - el detalle de la Franja omite la línea de Estimado si hay pre-órdenes
     (`borradores > 0`), porque prioriza «Sin facturar».

## Reconciliación con origin/main (tras la fusión de #921)

- Se incorporó `origin/main` (`62b1c29a8009531ba4f8ef18ac0136a173cb7e6c`,
  merge de #921) en la rama con el merge commit `89d92cf07`; sin conflictos de
  código.
- `docs/specs/README.md` se regeneró con `pnpm docs:index` (709 specs, 20
  huecos): quedan 0727 y 0729 (más el resto del índice).
- **Nota medida:** en `origin/main` `62b1c29a8` sólo entra la spec 0727; las
  specs 0728 y 0730 no están en ese commit de main (0730 vive en otra rama, p.
  ej. `origin/codex/portal-tracking-completo-0730`). Por eso el índice no las
  lista todavía.
- Verificación tras el merge: `docs:check` PASÓ (709 specs), `sdd:check` PASÓ,
  Vitest focal PASÓ (8 archivos, 95 pruebas), ESLint de los 9 archivos tocados
  PASÓ y `pnpm typecheck` PASÓ. El fallback público con `CONFIG` y las pruebas
  nuevas quedaron intactos.

## COMMITS

- `30841895f` — `feat(studio): SDD-0729 precio público estimado en Embarques`
  (implementación, pruebas y spec/índice).
- `d84bf8ea3` — `docs(sdd-0729): handoff de precio público estimado en Embarques`.
- `832e0b47c` — `fix(studio): SDD-0729 alinear fallback público con /tarifas y
  cubrir pre-orden fuera de contenedor`.
- `55bca1d73` — `docs(sdd-0729): registrar corrección de revisión en handoff`.
- `89d92cf07` — merge de `origin/main` (`62b1c29a8`) en la rama.
- Commit que contiene este documento — handoff con la reconciliación.

## PR / BRANCH

- PR: https://github.com/SoftAgentes/DTDCARGO/pull/924
- Base: `main` (`62b1c29a8` tras #921). Rama: `codex/precio-publico-estimado-0729`.
- Última cabeza empujada al abrir este handoff: `89d92cf07` más el commit que
  contiene este documento.
- Estado: abierta, sin fusionar ni publicar; va en carril con revisión previa
  (montos/permisos). La revisión independiente la lanza el Director.

## PENDIENTES DE ESTA TAREA

- Revisión de la corrección por el revisor independiente y CI de la PR.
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

- Revisar la corrección de la PR #924; el Director avisa al revisor para que
  verifique los arreglos.
- El worktree queda limpio tras el commit del handoff; el claim de escritura de
  esta corrección se libera al cerrar
  (`node scripts/harness-worktree.mjs release --owner task_a2076fe4e55e`).
- No se fusionó, no se publicó y no se aplicó ninguna migración.
