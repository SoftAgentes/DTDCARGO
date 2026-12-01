# Handoff · SDD-0687 · Residuos del recorrido visual (2026-12-01)

- Owner: Worker (subagente del Director), sesión `worker-0687-residuos`.
- Worktree aislado del agente; rama `SoftAgentes/0687-residuos-recorrido`, base `origin/main` 7aa80a701.
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`, §18.
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge ni publicación.
- Carril: con revisión previa (toca facturación).

## OBJETIVO ORIGINAL

Corregir las cifras crudas que encontró el recorrido visual (tasa `36.5` y
cantidad `3.4` en el PDF de factura, insignia `×1.5` de la calculadora) y
buscar el mismo patrón en PDF, recibos, `components/`, Portal, móvil y
Facturación/Cobranzas/Contabilidad del Studio. Decisión de Sam 2026-12-01:
«Todo a 1.234,50», opción A, tasa `36,5000`.

## COMPLETADO

Corregidos. Cambia lo que se ve; inputs, payloads, CSV y las cifras guardadas no
cambian. Excepción de texto: los avisos del plan de carga se guardan en
`consolidation_plans.result` (`naviera/plan-actions.ts`); los planes nuevos
guardan el mensaje con coma y los viejos conservan el punto. Ninguna lógica lee
las cifras de ese texto; cambia el texto del aviso, no las cifras guardadas.

- `lib/studio/pdf/factura-pdf.tsx`: tasa con `fmtTasa` (`36,5000`); cantidad con `fmtMedida` (`3,4`).
- `lib/studio/pdf/finiquito-pdf.tsx`: días con `fmtNumero` (`7,5 días`).
- `components/CalculadoraForm.tsx`: insignia `×1,5` con `fmtNumero` de `lib/shared/cifras`.
- `components/LlenadoCalculator.tsx`: `Ocupas 12,5 de 68 CBM` y capacidad con `fmtMedida`.
- `app/portal/(app)/facturas/[code]/{page,aceptar/page,comprobante/page}.tsx`: cantidad con `fmtMedida`.
- `app/portal/(app)/club/page.tsx`: meta y volumen con `fmtMedida(…, "m³")`.
- `app/studio/(app)/facturacion/[code]/page.tsx`: cantidad con `fmtMedida`.
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`: `· tasa 36,5000` con `fmtTasa`; IVA con `fmtNumero`.
- `app/m/cn/nueva/_components/NuevaRecepcionClient.tsx`: peso del resumen con `fmtMedida(…, "kg")`.

Dejado a propósito: placeholders de inputs (`36.50`, `7.20`), eco de `{dims.cajas}`,
coordenadas del Portal (`Posición 10.50, -66.90`), porcentajes/días/tasa de
cobro ya redondeados a entero.

## VALIDACIÓN

- Pruebas nuevas: 13 casos; los 13 FALLARON con el código viejo y PASARON con el nuevo.
- `vitest run lib/studio/pdf __tests__/calculadora components` + contratos `cifras-salida-contract`, `cifras-residuos-recorrido-contract` y `kpi-cifra-en-tinta-contract`: PASÓ (296 archivos, 2971 pruebas).
- `vitest run app/studio lib/studio lib/portal`: PASÓ (1074 archivos, 17 606 pruebas; 6 archivos y 47 pruebas saltadas por su propia configuración).
- `vitest run app/portal app/m lib/shared`: PASÓ (111 archivos, 1557 pruebas).
- `eslint` sobre los 17 archivos tocados: PASÓ.
- `tsc --noEmit`: PASÓ.
- `pnpm docs:check`: PASÓ. `pnpm sdd:check`: PASÓ (choques históricos 0342/0394 conocidos).
- `pnpm verify`: NO EJECUTADO (fuera del encargo; el portón es el CI).

## COMMITS / PR / BRANCH

Ver la PR de la rama `SoftAgentes/0687-residuos-recorrido`.

## PENDIENTES DE ESTA TAREA

- Revisión independiente (carril con revisión previa) y CI verde en la cabeza.

## Segunda tanda (pedida por el Director, 2026-12-01)

Los cuatro hallazgos que la primera tanda dejó fuera de alcance entraron en esta
misma PR, con commits nuevos (detalle en §18 de la spec):

- `lib/shared/estiba-plan.ts`: CBM de los avisos con `fmtMedida`.
- `tesoreria/_components/BillDrawer.tsx`: `@ ${fmtTasa(bill.fx_rate)}`.
- Naviera (`AssignCargoDrawer`, `ConsolidationDrawer`, `ContainerPlanView`, `NavieraClient`, `PlanCargaCard`) y Despacho (`RulesClient`, `CreateOdDrawer`): CBM con `fmtMedida`, kg con `fmtNumero`.
- Alícuota de IVA a `{ max: 2 }` en las tres páginas de factura del Portal y en el detalle de factura del Studio.

Validación de la segunda tanda: 14 casos nuevos; los 14 FALLARON con el código
viejo y PASARON con el nuevo. Batería repetida:

- `vitest run app/studio lib/studio lib/portal`: PASÓ (1074 archivos, 17 606 pruebas; 47 saltadas por su configuración).
- `vitest run lib/studio/pdf __tests__/calculadora components lib/shared app/portal app/m` + `kpi-cifra-en-tinta-contract`: PASÓ (382 archivos, 4411 pruebas; incluye `cifras-salida-contract` y `cifras-residuos-recorrido-contract`).
- `eslint` sobre los 15 archivos de la tanda, `tsc --noEmit`, `docs:check`, `sdd:check`: PASÓ.

## Tercera tanda (revisión del Director)

- `despacho/_components/CreateOdDrawer.tsx`: barra de volumen `${capacity.capacity_cbm} cbm` → `fmtMedida`; el contrato de residuos la cubre (falla con lo viejo).
- Búsqueda por ocurrencia (no por línea) de `capacity_*`, `*_cbm`, `*_kg`, `.cbm`, `.kg`, `.weight` crudos en Naviera y Despacho: no queda otra.
- §18 y este handoff: corregido «lo guardado no cambia» (avisos del plan de carga).

## FUERA DE ALCANCE DETECTADO

Los cuatro hallazgos de la primera tanda entraron en la segunda. Esto no prueba
que no quede ninguno: la revisión del Director encontró después
`${capacity.capacity_cbm} cbm` en `CreateOdDrawer`, que la segunda búsqueda no vio
porque la línea ya tenía otro formateador (corregido en la tercera tanda). Lo que
la búsqueda por patrón no cubre:

- Cifras pasadas como prop a un componente que las pinta sin formato
  (`value={valor.cbm}` en `tracking/[id]/_components/CargaDelEmbarque.tsx`,
  `<V v={m.qty} />` en `inspecciones/_components/ReportPreview.tsx`): sin revisar
  qué hace el componente.
- Módulos del Studio fuera de las carpetas recorridas (Reportes, Fidelización,
  Fiscal, Inventario, Inspecciones): sin recorrer con este patrón.

## Impacto documental

Spec 0687 §18 añadida. Sin otros documentos canónicos afectados.
