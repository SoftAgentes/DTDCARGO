# Composición estática de contratos y espera Despacho

Fecha 2026-11-25. Task `task_9a5dcc0a0309`, dispatch `ctx_8c5d71c47df7`, owner/sesión `b56d38bb-b014-407d-9e63-d3922830fd68`. Rama `SoftAgentes/rebrand-composicion-arranque-despacho`, hijo nuevo Orca desde `27b503950730493ac80a4b1fb7e6f304ed97e94f`. Guard y claim propios antes de los merges; setup omitido. La cabeza medida anterior y su worktree quedan intactos.

## OBJETIVO ORIGINAL / COMPLETADO

Integrar las dos cabezas asignadas por merges normales y cotejar identidad estática, sin consumir la ventana ligera reservada a Dirección. No se incluye Tracking `1075ac6e1`.

| Cabeza fuente exacta | Merge normal |
|---|---|
| `5ac39c09960e98a7153ed328748055129c6d3ad5` | `398b2d052bfeae2bf8771ae402449864a924eada` |
| `9a360af03a28785b7414acf9018ebc3c5610f40c` | `52503f61efbfe180a52fbbdd6eaabc324f63edd3` |

El primer padre del primer merge es la base; el segundo merge encadena el primero. Ambos segundos padres son las cabezas exactas asignadas. Cabeza de composición: `52503f61efbfe180a52fbbdd6eaabc324f63edd3`. Un commit documental posterior agrega únicamente este handoff y el recibo JSON; el SHA final limpio se entrega a Dirección.

Los dos merges fueron automáticos, sin conflictos ni resolución manual. Son 12 rutas: nueve de contratos/registros/entorno/filtros y tres de la espera de rechazo Despacho. Todas conservan exactamente los blobs de su cabeza fuente, incluida la spec. Solo cambian pruebas y documentación; no hay delta de producto, permisos, consultas, acciones, configuración, lock o entorno de aplicación.

## VALIDACIÓN Y PROCEDENCIA

PASÓ: identidad Git de las 12 rutas; padres exactos; tres cotejos de todas las líneas en orden de SDD-0688 frente a base y ambas fuentes; ausencia de conflictos pendientes; `git diff --check 27b503950..52503f61e`. Los handoffs históricos se conservan completos, incluyendo el primer fallo de entorno y su posterior cierre 42/42; no se convierte el resultado anterior en una corrida nueva.

El recibo `.agents/handoffs/task_9a5dcc0a0309-procedencia.json` registra fuentes, ancestros comunes, pares de blobs SHA-1 Git, padres y manifiestos. No confunde objetos Git con SHA-256 de bytes crudos ni recalcula evidencia externa. Los ocho manifiestos cotejados siguen idénticos a la base: formato-salida-base, formato-icu-referencia, higiene-estilos-base, higiene-migracion-firmas, encabezados-pendientes, encabezados-matriz, encabezados-analisis-props y f12-rutas. `scripts/qa/encabezados.mts` combinado en la composición anterior también permanece idéntico.

Tracking no tiene delta y `git merge-base --is-ancestor 1075ac6e1 HEAD` devolvió 1: su nueva cabeza no está incorporada. `.env.example`, package.json y pnpm-lock.yaml conservan identidad. No se amplió inventario para introducir un nuevo parámetro de producto: se incorporó la clasificación QA exacta ya revisada y sus negativos por ruta/nombre.

La advertencia de whitespace del fixture Admin registrada en task_f8b705ac26bf permanece heredada en la base; no aparece en el rango nuevo ni se repara cosméticamente aquí. Los apéndices y decisiones anteriores siguen presentes.

NO EJECUTADO: install, suites, lint, tipos, build, verify, navegador, servicios o bancos auténticos. Solo Git, lectura y recibo estático. Los verdes de las dos fuentes pertenecen a sus SHAs medidos, no a esta composición. El diagnóstico siguiente de cuatro fallos de arranque y tiempos queda en la ventana de Dirección; este cierre no afirma haberlo resuelto ni ocupa esa ventana.

## CONTRATOS CONJUNTOS PRECISOS · PENDIENTES

La lista siguiente identifica las seis superficies de contrato que acaban de componerse; su ejecución requiere asignación posterior y no autoriza verify:

1. `scripts/__tests__/component-registry.test.ts`: lista explícita de 13 IDs, Pila `proposed`, implementación/consumidores de Academia y Diplomas, negativos y deprecación intactos.
2. `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs`: misma adopción deliberada de componentes, CMP-01, 29 políticas y controles read-only/A11Y/deprecación. No regenerar registro para esconder discrepancias.
3. `scripts/__tests__/env-example-contract.test.ts`: inventario completo vacío y las 41 parejas exactas QA, incluidos controles de ruta app/operativa, sufijo y mención parcial. El resultado previo 42/42 es antecedente, no resultado del merge.
4. `app/studio/_components/__tests__/url-filter-state-contract.test.ts`: contrato fuente y montaje de Facturación real con navegación doblada, navegación externa, debounce, borrador escrito después de confirmar, composición de orden/sentido y exportación del filtro confirmado. Reutilizar también `FacturacionClient.intencion.test.tsx` y `FacturacionClient.paginacion.test.tsx` bajo `app/studio/(app)/facturacion/_components/`, manteniendo sus casos completos o declarando exactamente los filtros/omitidos. La tanda histórica dejó el caso de limpiar fuera de su selección.
5. `app/studio/(app)/cn/_components/AlmacenCnClient.test.ts`: contrato de búsqueda por URL y preservación de parámetros ajenos. Junto a `app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx`, confirmar IDs visibles/efectivos, resultado del lote pendiente/error/éxito, selección posterior y barra sin remount. No presentar la selección histórica 21/28 como archivo completo verde.
6. `app/studio/(app)/despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`: suite completa, con A+B→B y promesa diferida; status de creación localizado por texto/lote, submit deshabilitado mientras espera, ausencia intermedia de alert, resolución bajo act y espera del alert final con texto/lote. Mantener selección B/cantidad/motivo, un solo envío y cero refresh. Repetir negativos de omisión y tono info solo si Dirección requiere evidencia adicional; el banco ya revisado los conserva como antecedente. Capacidad asociada: `lib/studio/naviera/__tests__/capacity-guard.test.ts` (antecedente 5/5; Despacho 16/16).

Además siguen pendientes los contratos de composición anterior enumerados en task_f8b705ac26bf: analizador Node de encabezados + Dashboard/notFound, Diario/CI y sintéticos de hijos, cifras Comprobante/Bodeguero, Admin/Shell, Enlaces y el chequeo F12/Calendario de task_64abd0311d25. No cambiaron sus fuentes ahora. Los cuatro arranques fallidos y tiempos/pool los diagnostica Dirección por separado; esta lista no los absuelve ni propone ampliar límites. Sin adopción nueva de Tracking hasta revisión.

## COMMITS / PR / BRANCH

Dos merges normales arriba y commit documental selectivo final. Rama/hijo conservados; claim liberado tras concluir escritura. Sin push, PR, main o publicación. SHA final comunicado por Orca con árbol limpio.

## PENDIENTES DE ESTA TAREA

Ninguno de la composición estática si el cierre confirma árbol limpio. Pendientes de integración: ejecutar contratos conjuntos en ventana asignada, resolver diagnóstico de arranque/tiempos y decisión de Dirección. No se levanta el bloqueo de publicación.

## FUERA DE ALCANCE DETECTADO / HANDOFF AL DIRECTOR

No se detectó conflicto funcional adicional. El cerebro compartido sigue divergido según la lectura/pull de esta sesión; no se reescribe ni publica. Este corte solo agrega procedencia Git ya cubierta por las reglas existentes, sin conocimiento normativo nuevo que publicar. El recibo JSON y este handoff son el registro durable de la composición, diferenciados de pruebas ejecutadas y de autorización de publicación.
