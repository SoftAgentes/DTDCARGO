---
sdd: "0759"
title: "Número de embarque como rótulo único del contenedor"
status: in-progress
author: "Kimi Worker + Sam"
created: 2026-12-23
updated: 2026-12-26
supersedes: null
superseded_by: null
related: ["0574", "0631", "0643", "0659", "0682", "0736"]
confidencialidad: interno
---

# SDD-0759 — Número de embarque como rótulo único del contenedor

> Todas las áreas del Studio identifican el mismo contenedor con el mismo nombre: `DDP 64`, `FCL 63` o `Contenedor NN`. La referencia `DTD-CONSOL-NNNN` y el UUID siguen siendo identificadores internos, no el nombre que se exhibe.

## 1. Decisión de Sam

Sam, 2026-12-23, al revisar Embarques y el selector de Reportes:

> «Tiene que tener un nombre simétrico en todas partes: no es "consolidado", sino que viene siendo el número de embarque. O sea, el número de embarque cuando se cierra, ese es el número de contenedor, no "consolidado".»
>
> «Que no siga diciendo "consolidado", sino que debería decir el número de contenedor […] DDP64. Y el DTT consolidado 04, eso es interno. El consolidado debe ser algo interno, sin necesidad de exhibirlo, pero realmente el nombre va a ser el que dice DDP64 o que dice FCL.»

La referencia citada como «DTT/DTD consolidado» es `consolidations.ref` (`DTD-CONSOL-NNNN`). Esta decisión actualiza la presentación secundaria prevista en SDD-0643 §3.1, que todavía la mostraba. No cambia el correlativo, la base de datos, las claves foráneas ni los identificadores de API.

## 2. Regla única de presentación

1. El rótulo principal usa el tipo y el número de embarque: **DDP NN**, **FCL NN** o **Contenedor NN**.
2. Con embarques disponibles se conserva la deducción de SDD-0643: FCL por servicio/dueño; DDP si lleva puerta a puerta; `Contenedor` para LCL sin DDP.
3. Una vista que no tiene esos embarques usa la modalidad que el cargador escribió en `consolidations.notes` (`DDP`, `FCL` o `mixto`; `mixto` se presenta como DDP por su carga puerta a puerta). Los servicios, cuando existen, tienen prioridad sobre las notas.
4. Si falta el número DTD, el rótulo usa el número físico ISO. Si faltan ambos, dice `Contenedor sin número`. **Nunca sustituye esos datos por `DTD-CONSOL-NNNN` ni por el UUID.**
5. El ISO puede aparecer como dato secundario. `ref` y `id` se conservan para filtros, URL, RPC, permisos, orden técnico y relaciones internas.
6. «Consolidación» y «consolidado» se conservan cuando describen el proceso logístico o el servicio comercial; esta SDD no renombra esos productos ni el módulo operativo.

## 3. Superficies

- Embarques: cabeceras sin la referencia interna secundaria.
- Tracking: lista, mapa, buscador y ficha del embarque con el mismo rótulo de Embarques.
- Almacén China: tarjetas «En camino» y etiquetas de recepciones todavía sin zarpar.
- Naviera: lista, detalle, asignación de carga, plan manual, confirmaciones y resúmenes de zarpe/arribo; avisos al operario sin la referencia interna.
- Reportes de cobertura: selector y metadatos del XLSX con `DDP/FCL/Contenedor + ISO`, sin ref ni UUID.
- Costing, Gastos y Tesorería: tarjetas, selectores y resúmenes de vínculo al contenedor.
- Reportes contables: filtros, P&L y Aging en pantalla, CSV, PDF y nombres de archivo generados.

## 4. Contrato técnico

`rotuloDeContenedor` en `lib/studio/embarques-contenedores.ts` es la regla compartida. Recibe los datos mínimos del contenedor y, opcionalmente, las filas de sus embarques. Devuelve únicamente el rótulo visible; no sustituye `ref` en los modelos internos. Las consultas agregan solo las columnas necesarias (`notes`, `container_no`, servicio/cliente cuando ya corresponde) y mantienen RLS, tenant, paginación y lecturas de solo lectura.

No hay migraciones, escrituras, cambios financieros, cambios de permisos ni exposición nueva de nombres de clientes.

## 5. Criterios de aceptación

1. El mismo contenedor con carga DDP aparece como `DDP 64` en Embarques, Tracking, Almacén China, Naviera, Reportes, Costing, Gastos y Tesorería; un FCL equivalente aparece como `FCL 63`.
2. El selector de cobertura muestra `DDP 64 · TLLU7792550` (o su ISO sintético en pruebas), no `TLLU7792550 · DTD-CONSOL-0004 · <uuid>`.
3. Las tarjetas de Embarques no muestran `DTD-CONSOL-NNNN` como línea secundaria.
4. Las vistas sin embarques cargados derivan el tipo de las notas; sin número DTD usan ISO; sin ambos muestran `Contenedor sin número`.
5. Las salidas CSV, PDF y XLSX y los nombres de archivo no exhiben la referencia interna como nombre del contenedor.
6. Los montos, asignaciones vigentes, permisos, tenant y acciones de servidor conservan su comportamiento; las pruebas existentes se actualizan solo por el nuevo rótulo o por las columnas añadidas.
7. No se consultan filas productivas ni se escriben datos. Datos de prueba sintéticos únicamente.

## 6. Allowlist exacta

### Núcleo compartido y Almacén China

- `lib/studio/embarques-contenedores.ts`
- `lib/studio/tracking-contenedores.ts`
- `lib/studio/almacen-cn-contenedores.ts`
- `lib/studio/almacen-cn-contenedores-queries.ts`
- `lib/studio/warehouse-cn-queries.ts`
- `lib/studio/warehouse-cn-types.ts`
- `lib/studio/medidas-embarque-queries.ts`
- `lib/studio/__tests__/embarques-contenedores.test.ts`
- `lib/studio/__tests__/tracking-contenedores.test.ts`
- `lib/studio/__tests__/almacen-cn-contenedores.test.ts`
- `lib/studio/__tests__/almacen-cn-en-almacen.test.ts`
- `lib/studio/__tests__/medidas-embarque-queries.test.ts`

### Embarques, Tracking, Almacén China y Naviera

- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.contenedores.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.copia-contenedor.test.tsx`
- `app/studio/(app)/tracking/page.tsx`
- `app/studio/(app)/tracking/_components/ContenedorPanel.tsx`
- `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.tsx`
- `app/studio/(app)/tracking/__tests__/tracking-por-contenedor.test.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/carga-razones.test.tsx`
- `app/studio/(app)/cn/_components/FilaCamino.tsx`
- `app/studio/(app)/cn/_components/__tests__/FilaCamino.test.tsx`
- `app/studio/(app)/naviera/_components/NavieraClient.tsx`
- `app/studio/(app)/naviera/_components/AssignCargoDrawer.tsx`
- `app/studio/(app)/naviera/_components/AvanceContenedorResumen.tsx`
- `app/studio/(app)/naviera/_components/ConsolidationDrawer.tsx`
- `app/studio/(app)/naviera/_components/__tests__/NavieraClient.avance.test.tsx`
- `app/studio/(app)/naviera/_components/__tests__/AvanceContenedor.test.tsx`
- `app/studio/(app)/naviera/_components/__tests__/TrackingPlanCard.test.tsx`
- `lib/studio/naviera/consolidation-request-notify.ts`

### Cobertura, Costing, Gastos y Tesorería

- `app/studio/(app)/reportes/cobertura-contenedor/CoberturaContenedor.tsx`
- `app/studio/(app)/reportes/cobertura-contenedor/CoberturaContenedor.test.tsx`
- `lib/studio/reports/container-coverage.ts`
- `lib/studio/reports/container-coverage-queries.ts`
- `lib/studio/reports/container-coverage-queries.test.ts`
- `app/studio/(app)/costing/_components/CostingClient.tsx`
- `lib/studio/costing/cxp-ligadas.ts`
- `lib/studio/costing/queries.ts`
- `lib/studio/costing/__tests__/cxp-ligadas.test.ts`
- `lib/studio/costing/__tests__/cxp-ligada-punta-a-punta.test.ts`
- `lib/studio/expense-queries.ts`
- `lib/studio/__tests__/expense-queries-caracas.test.ts`
- `app/studio/(app)/tesoreria/_components/BillDrawer.tsx`
- `app/studio/(app)/tesoreria/_components/BillDrawer.formularios-en-dolares.test.tsx`
- `lib/studio/treasury/cost-link-queries.ts`
- `lib/studio/treasury/__tests__/cost-link.test.ts`

### Reportes contables

- `app/studio/(app)/reportes/pl-contenedor/_components/PlContenedorView.tsx`
- `app/studio/(app)/reportes/pl-contenedor/[id]/_components/PlContenedorDetalleView.tsx`
- `app/studio/(app)/reportes/aging/[lado]/[grupo]/_components/AgingDetalleView.tsx`
- `lib/studio/reports/contables/types.ts`
- `lib/studio/reports/contables/queries.ts`
- `lib/studio/reports/contables/export.ts`
- `lib/studio/reports/contables/compras.ts`
- `lib/studio/reports/contables/gastos.ts`
- `lib/studio/reports/contables/ventas.ts`
- `lib/studio/reports/contables/__tests__/calculo.test.ts`
- `lib/studio/reports/contables/__tests__/queries.test.ts`
- `lib/studio/reports/contables/__tests__/saldos-queries.test.ts`
- `lib/studio/reports/contables/__tests__/ventas.test.ts`

### Documentación y entrega

- `docs/specs/0759-rotulo-contenedor-unificado/spec.md`
- `docs/specs/README.md` (índice regenerado)
- `docs/actualizaciones/2026-12-26.json`
- `lib/studio/actualizaciones/registro.ts`
- `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`
- `.agents/handoffs/0759-rotulo-contenedor-unificado.md`
- `.agents/handoffs/task_e047b2cfeaf1.md`

## 7. Gobernanza

| Política/frontera | Clasificación | Evidencia |
|---|---|---|
| SGE-00 / BTN-01 | cumplimiento | No cambian acciones ni su jerarquía; confirmaciones y avisos usan el mismo nombre de la entidad afectada. |
| BUS-01 / A11Y-01 | cumplimiento | Los valores de los controles conservan sus ids; solo cambia su texto visible y accesible. |
| VIS-01 / VIS-02 / BRAND | cumplimiento | No se agregan estilos, colores, tipografías ni componentes; se retira información redundante. |
| MP-01 / AUD-01 / AUD-02 | no aplica | No hay mutaciones nuevas ni cambios de permanencia o auditoría. |
| CMP-01 | no aplica | No hay componentes nuevos ni consumidores de componentes deprecated. |
| Privacidad / PIPL | no aplica a nuevo tratamiento | No se capturan, mueven ni borran datos personales; las consultas conservan las reglas de ocultación de nombres. |
| DB / RBAC / finanzas | cumplimiento por alcance | Sin migraciones ni cambios de permisos o fórmulas; las modificaciones financieras se limitan a etiquetas y presentación. |

## 8. Fuera de alcance

- Crear columnas persistentes `numero_dtd` o `modalidad`; sigue siendo una mejora futura para evitar depender de notas.
- Renombrar tablas, RPC, propiedades internas `consolidation*`, enums o rutas.
- Cambiar el uso comercial de «consolidado LCL» en la web pública o el flujo operativo de consolidación.
- Publicar, fusionar, aplicar migraciones o modificar producción.
