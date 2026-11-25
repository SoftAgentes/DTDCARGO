# Tracking · fila vigente después de guardar Datos

## OBJETIVO ORIGINAL

Resolver el bloqueo de `ctx_329062da4137` sobre `16bcfa3fe9a6c944fdcd6b679e096e934c85a99c`. En A → enviar B → recibir C → ok de B, C gobierna la lectura, reapertura y segundo envío al editar solo Notas. Un `ok` y una relectura son hechos distintos. El corte preserva la decisión de Sam «una acción Editar datos por sección y mantener opciones de categoría visibles en filas en móvil».

Hijo Orca `tracking-fila-vigente-0688`, rama `SoftAgentes/tracking-fila-vigente-0688`, owner `ead511c6-5a28-41fd-b4ba-cfab37a712d8`, despacho `ctx_9bb1530ee431`. Ventana ligera autorizada.

Allowlist exacta con prefijo `app/studio/(app)/tracking/[id]/` para las dos primeras rutas:

- `_components/ShipmentDataPanel.tsx`
- `__tests__/shipment-edicion-explicita.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_abcce04f96b4.md`

## COMPLETADO

El panel mantiene separadas la respuesta `ok` y la fila observada. Elimina la proyección del payload en la vista y en la reapertura. El modal y la reconciliación previa al submit usan esa misma fila del servidor. Los campos intactos toman el valor más reciente que recibió la ficha, y los cambios del borrador conservan su valor. GPS reservado y medidas de contenedor mantienen sus exclusiones.

Tras `ok`, el botón Guardar espera si sigue disponible solo la revisión anterior al envío. El aviso de estado informa que falta actualizar la ficha y la ayuda asociada al botón explica que el borrador sigue disponible. Una nueva lectura posterior según `updated_at` habilita el próximo envío sobre esa fila. La identidad del objeto solo dispara la lectura de props. Ni la identidad, ni la coincidencia de campos, ni `updated_at` prueban qué escritura produjo la fila. El código conserva estas dos evidencias por separado.

## VALIDACIÓN

Evidencia en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_abcce04f96b4/`.

- **Baseline FALLÓ como se esperaba.** Antes de editar producto, `baseline.log` cargó el blob de Datos de `16bcfa3fe` y el mismo focal del revisor. Dio B en lectura, reapertura y segundo payload. Exit 1, un caso y 31 excluidos por filtro.
- **Candidata focal PASÓ.** `focal-candidato.log`, exit 0, un caso y 32 excluidos por filtro. El caso se añadió al test canónico con el mismo contenido de `focal.tsx`, SHA-256 `c7a112fadde4ca571674932d657695292786fc7746b5cf4d19a1574892642b1c`. Las tres aserciones dieron C y el segundo payload conservó la nota editada.
- **Regresiones PASARON.** `regresiones.log`, 84/84 en siete archivos, exit 0. Incluye el mismo focal. Vitest 5.1.0, forks seriales, un worker y proveedor local verificado por lockfile `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`. Config y caché del banco en el directorio de evidencia.
- **Tipos y lint PASARON.** TSC focal con pruebas incluidas y `--noEmit`, ESLint canónico sobre el panel y la prueba con `--max-warnings 0`. Ambos exits 0. Las referencias oficiales de Next se habilitaron en `next-env.d.ts`, ignorado por Git.
- **Gobernanza R2.** FRM-01 v1.1, ERR-01 v1.0 y A11Y-01 v1.1 con evidencia del borrador en espera, ayuda asociada a Guardar y validación corregible del radio. BTN-01 v1.3 conserva disparador y acciones. PRG-01 no aplica. Cápsula, registro de componentes e índice canónico PASARON. El validador instalado mantiene el diagnóstico previo `policy-registry.json está desactualizado`.
- **NO EJECUTADO.** Navegador en este corte, servicios, DB, verify y CI. El alcance de interfaz usa el botón, el párrafo de ayuda y el anunciador existentes. La asociación accesible y la recuperación se midieron en el componente real con dobles.

Regresiones incluidas en la tanda focal. La matriz de Datos cruza la llegada de una lectura antes o después de `ok`. El escenario C posterior a `ok` reabre un borrador en espera, fuerza un submit y demuestra que otra prop con el valor enviado y la misma revisión sigue bloqueada. Cuando llega C, se guarda la nota con destino C. Se conservan los controles de permisos y cambio de envío en vuelo, Plan, radio y el caso original de Destino B antes de enviar.

## COMMITS

Commit con los cuatro archivos de la allowlist, incluido este documento. Padre directo `16bcfa3fe9a6c944fdcd6b679e096e934c85a99c`. `entrega.json` fija el SHA y los blobs. Plan, acciones y CSS mantienen sus blobs previos.

## PR / BRANCH

Rama local `SoftAgentes/tracking-fila-vigente-0688`, lista para relectura independiente. Integración a cargo de Dirección.

## PENDIENTES DE ESTA TAREA

Relectura independiente sobre el SHA entregado.

## FUERA DE ALCANCE DETECTADO

El contrato transaccional de Datos pertenece a una evaluación separada. `updated_at` se usa como señal conservadora de que la ficha observó una fila más reciente, con la precisión de `Date.parse`. Una revisión empatada mantiene la espera. La interfaz no puede ordenar causalmente una escritura invisible a la ficha ni identificar qué revisión produjo un `ok` de la acción actual. El contrato anterior y la propuesta de compare-and-set quedan descritos en el handoff precedente.

## HANDOFF AL DIRECTOR

Dirección recibe el SHA exacto y el recibo del caso independiente. La ventana ligera queda disponible al cerrar los procesos del banco y liberar el claim. `dtd-cerebro` rechazó el fast-forward por divergencia y la nota técnica `buzon/2026-11-25-codex-ok-tardio-y-fila-vigente.md` quedó local.
