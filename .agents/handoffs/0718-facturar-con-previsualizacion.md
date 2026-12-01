# Handoff · SDD-0718 — Facturar desde el embarque con previsualización y edición flotantes

- **Owner:** Worker `worker-0718-facturar` (asignado por Dir_DTD, 2026-12-01; prioridad máxima de Sam)
- **Ruta:** worktree propio de la tarea (`0718-facturar-previsualizacion`, junto al checkout principal)
- **Rama:** `SoftAgentes/0718-facturar-con-previsualizacion`, desde origin/main 21f9618f4
- **Spec:** `docs/specs/0718-facturar-con-previsualizacion/spec.md` (approved; no se cambió el estado)
- **Carril:** con revisión previa (facturación y montos). Sin migraciones, RLS ni permisos nuevos.

## Qué se hizo

| Spec | Estado | Dónde |
|---|---|---|
| §1 Previsualización flotante | Hecho | `FacturarFlotantes.tsx` · `Previsualizacion` |
| §2 Editor en otra ventana flotante | Hecho | `FacturarFlotantes.tsx` · `EditorPreorden`; `preorden-actions.ts` · `guardarPreordenExc0674Action` |
| §3 Último sí y emisión | Hecho | `UltimoSi`; `emitirPreordenesExc0674Action` con versiones vistas |
| §4 Cliente sin pre-orden | Hecho, sin migración | `crearPreordenExc0674Action` (envuelve `createInvoice`, en borrador) |
| §5 «Facturar todo» | Hecho | `ListaFacturarTodo` con «Revisar» por cliente |

- `lib/studio/invoice-iva-tenant.ts`: la resolución del IVA del tenant sale de `facturacion/actions.ts` (refactor
  sin cambio de comportamiento) para que Embarques use la misma.
- `updateInvoice` acepta el campo opcional `write_version_esperada` (si no coincide, devuelve el conflicto de
  siempre y no escribe). Sin el campo, todo igual. Es el único cambio en una acción de Facturación.
- Lo que muestra la previsualización son los montos **guardados** de la pre-orden, que son los que emite la RPC
  0569 sin recalcular. Además se comprueba con `calcInvoiceTotals` que las líneas cuadran; si no, aviso (no bloquea).
- El editor calcula en vivo con `calcInvoiceTotals` y el IVA del tenant que `updateInvoice` va a aplicar al guardar.

## Criterios de aceptación

1. Ningún clic antes de «Sí, emitir» emite: cumplido (pruebas en `EmbarquesClient.facturar.test.tsx`).
2. Previsualización = emisión al centavo, con IVA: cumplido (129,53 + 16 % = 150,25 en la previsualización, en el
   último sí y en la llamada; además la emisión se niega si la versión cambió).
3. Guardar persiste; conflicto con `write_version`: cumplido (pruebas de UI, de `preorden-actions` y de `updateInvoice`).
4. Segundo diálogo encima; Esc cierra solo el de arriba: cumplido (prueba).
5. Rol sin permiso no ve el botón: pruebas de la 0674 en verde (`page-exc0674-por-rol`, «sin la prop»).
6. Accesibilidad: `role="dialog"`, `aria-modal`, título, foco inicial y foco devuelto: cumplido (pruebas).
7. `pnpm verify`: ver la sección Validación. `/ui-check`: NO EJECUTADO en esta sesión (no hay navegador ni
   capturas aquí); queda pendiente.

## Desvíos respecto de la spec

- **Catálogo de conceptos:** `InvoiceDrawer` no tiene catálogo; el concepto es texto libre con la ayuda «flete,
  despacho, seguro…». Se reutiliza ese mismo editor de líneas (`linesToDraft`/`draftToLines`, `NumericInput`), sin
  inventar un catálogo. Si Sam quiere una lista cerrada, es otra spec.
- **«sin número hasta emitir»:** la pre-orden ya tiene código desde que se crea (la RPC 0569 no lo cambia al emitir).
  El texto dice «Pre-orden F-… · todavía no es factura: no se emite hasta «Sí, emitir»», que es lo cierto.
- **Pre-orden en $0 o en otra moneda:** se conserva el comportamiento de la 0690 (aviso y enlace a Facturación, sin
  botón), porque la spec dice que el resto de la 0690 sigue vigente.
- **Versión al emitir:** comprobación previa en la acción; la RPC 0569 no recibe la versión. Queda una ventana de
  milisegundos entre la lectura y la RPC que solo se cierra con migración (no se hizo, por los límites).
- **§4 y la excepción legal:** la pre-orden creada en Embarques se emite por la misma RPC 0569, con la excepción
  `exc_0674` que Sam amplió a pre-órdenes el 2026-11-20. Antes la excepción cubría pre-órdenes del Excel y montos
  tecleados; ahora también las pre-órdenes creadas en el editor. Conviene que el revisor y Sam lo vean.

## Validación

`pnpm verify` completo sobre 7f71bfb07 (segunda corrida; la primera destapó los inventarios RBAC y SDD-0357 y el
índice de specs, ya corregidos):

| Paso | Estado |
|---|---|
| harness, lint, rsc-boundary, typecheck, edge-functions | PASÓ |
| test | PASÓ (tras el reintento de `verify`; en la primera pasada cayeron por carga `oficina-paso3b`, `kpi-cifra-en-tinta`, `entorno-prueba-scripts` y `migraciones.test`, ajenas al diff; cada una pasó sola) |
| docs:check, numbering, feature-constants, components:check, governance:check, pending-migration-symbols | PASÓ |
| migrations-applied | NO DISPONIBLE (worktree sin `.env.local`, por regla) |
| sql-tests, schema-rebuild | NO DISPONIBLE (Docker no disponible) |
| e2e | FALLÓ: 18 casos de la calculadora pública (`calculadora-hidratacion`, `calculadora-sin-peso`) y de `ficha-chat` (cabeceras), en las tres plataformas, iguales en el reintento. El diff no toca esas pantallas; el log muestra que faltan las variables de entorno. Lo mide el CI. |
| build | PASÓ |

Después de esa corrida: commit 2639b2d23 (IVA resuelto una vez por modo) y merge de origin/main 90da4139c
(#858 y #860). Sobre la cabeza resultante: `tsc` PASÓ, eslint dirigido PASÓ, vitest dirigido (embarques,
facturación, inventario RBAC y frontera SDD-0357) 30 archivos y 878 pruebas PASÓ, `docs:check` y `sdd:check` PASÓ.
`pnpm verify` completo NO se repitió sobre la cabeza final: el portón es el CI.

## Commits

- 8c7531bdb IVA del tenant compartido y versión esperada en updateInvoice
- bb5ac2710 acciones para leer, guardar y crear la pre-orden desde Embarques
- 469b5198a facturar desde el embarque con previsualización y edición flotantes
- 60b251efe inventarios de acciones (RBAC) y de lectores de facturas (SDD-0357)
- 7f71bfb07 índice de specs con la 0718
- 2639b2d23 IVA de la previsualización una vez por modo
- 2d9374481 merge de origin/main

## Ronda de revisión (CHANGES_REQUESTED sobre 727942e74)

1. ALTA · Registro EXC-0674: nuevo «6 ter · Ampliación SDD-0718», enlazado desde la spec; corregidas las
   líneas del componente (`UltimoSi` en `FacturarFlotantes.tsx`), de «Confirmado» → «Sí, emitir» y de las
   dos confirmaciones. El último sí vuelve a mostrar cajas y CBM, así el registro dice la verdad. La
   aprobación de Sam quedó marcada como pendiente y luego se completó con su respuesta del 2026-12-01.
2. MEDIA · Relectura: abrir la previsualización o «Facturar todo» relee siempre (sin mostrar la versión
   vieja mientras tanto); un conflicto en el editor o al emitir relee la pre-orden. Pruebas de conflicto →
   reabrir → emite con la versión nueva, y de conflicto en el editor → guarda con la versión nueva.
3. BAJA · `emitirPreordenesExc0674Action` exige versión para exactamente los ids que emite.
4. BAJA · Quitada la ruta local de este handoff.
- Opcionales hechos: aviso si la base emite un total distinto del previsualizado y prueba de doble clic.
  `/ui-check` sigue sin correr.

## Ajustes del /ui-check (tras APPROVED)

1. «Facturar N pre-órdenes» de la lista y «Facturar» / «Facturar todo» del contenedor se desactivan mientras
   hay una relectura en curso (`cargando` pasa a contador). Prueba: «Revisar» → «Cancelar» antes de que termine.
2. «Sí, emitir» se desactiva mientras se relee tras un conflicto. Emitir y guardar dejan `useTransition` por un
   estado propio con candado síncrono contra el doble clic: la relectura lanzada desde la transición la
   mantenía en «Emitiendo…». Prueba: conflicto → segundo clic no sale con la versión vieja → emite con la nueva.
3. El editor, por debajo de 480 px, pone el concepto en una fila y cantidad, precio y quitar (44 px) en otra.
4. El resaltado de líneas cambiadas usa `--accion-tint` (respeta el tema) y lleva el marcador visible
   «Cambiada». Prueba.

## PENDIENTES DE ESTA TAREA

- Aprobación de Sam de la ampliación 6 ter de EXC-0674: **recibida el 2026-12-01** («Sí, ampliar
  (Recomendado)»), citada en el registro y en la spec.

- `/ui-check`: corrido por el Director; sus cuatro ajustes, hechos (ver arriba).
- Revisión independiente (la lanza el Director).
- CI verde sobre la cabeza de la PR (incluye el e2e que aquí no pudo medirse).
- `leer` y `guardar` validan el contenedor como UUID, pero no comprueban que la pre-orden cuelgue de ese
  contenedor; eso lo revalida la RPC 0569 al emitir. Un accounting puede editar cualquier borrador de su tenant
  igual que en Facturación. Si el revisor lo quiere más estricto, es un cambio pequeño.

## FUERA DE ALCANCE DETECTADO

- `facturarExc0674Action` (monto tecleado, 0564) ya no tiene consumidor en la UI. Se dejó la acción y sus pruebas;
  retirarla es decisión aparte.
- La RPC 0569 no recibe `write_version`: cerrar del todo la carrera previsualización→emisión pide una migración.
- En `exc0674_facturas`, las pre-órdenes editadas o creadas en Embarques quedan con `origen_monto = 'borrador'`
  («tal como vino del Excel»). Distinguirlas pediría migración: mejora futura opcional, no pedida (Sam la
  aceptó así al aprobar el 6 ter).

- Para una PR rápida aparte (hallazgos del /ui-check, no se corrigen aquí): barra de acciones fija en las
  listas largas; «Leyendo IVA…» mientras el editor espera el IVA; «Reintentar» en los errores de lectura;
  tokens crudos en estilos en línea; velos apilados al abrir una ventana sobre otra; 44 px en los botones del
  sistema en móvil; e imports de `fmtNumero` repartidos entre `lib/money` y `lib/shared/cifras`.

## Impacto documental

- Spec 0718: sin cambios (sigue `approved`; el Director decide el estado al integrar).
- Cabeceras de `FacturarContenedor.tsx` y `facturar-actions.ts` actualizadas con la SDD-0718.
- No hay otro documento canónico que cambie.
