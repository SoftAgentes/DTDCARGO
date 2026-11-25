# Tracking · reconciliación de edición y confirmación

## OBJETIVO ORIGINAL

Corregir el bloqueo de la revisión independiente `ctx_74e9016e444e` sobre la base `1075ac6e14df18bb1afda2162b900b0154e0268a`. Mantener la decisión de Sam «una acción Editar datos por sección y mantener opciones de categoría visibles en filas en móvil». Preservar borradores, versión del Plan, puerta regional y payload de las acciones vigentes.

Hijo Orca `tracking-confirmacion-0688`, rama `SoftAgentes/tracking-confirmacion-0688`, owner `ead511c6-5a28-41fd-b4ba-cfab37a712d8`, despacho `ctx_393ba901e705`.

Allowlist exacta del corte, con prefijo `app/studio/(app)/tracking/[id]/` para las tres primeras rutas:

- `_components/ShipmentDataPanel.tsx`
- `_components/ShipmentPlanPanel.tsx`
- `__tests__/shipment-edicion-explicita.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- `.agents/handoffs/task_74a3cc48ac8f.md`

Aceptación local con componentes reales, acciones dobles, rerender y promesas. Ventana serial concedida para tipos, pruebas focales, lint y navegador con documento activo. Evidencia fuera de Git en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_74a3cc48ac8f/`.

## COMPLETADO

Datos compara el `FormData` al abrir y al enviar. Un campo intacto toma el valor vigente si cambió desde la apertura. Un campo editado conserva lo escrito. La reconciliación conserva las exclusiones de GPS reservado y medidas de contenedor, y usa la fila vigente para el modal. El banco cubre Destino A→B, GPS que aparece en props, medidas y payload completo con edición exclusiva de Notas.

Después de `ok`, Datos refleja los valores normalizados confirmados por la acción sobre la última fila observada. Una fila con `updated_at` posterior a la revisión vista al enviar y los valores confirmados retira esa proyección. Una fila de revisión temporal anterior a la conocida no revierte la vista. Plan compara `planning_version`, conserva la más alta y puede incorporar una fila de igual versión. El `ok` confirma la versión enviada más uno. El editor conserva zona, fechas y versión de apertura para el servidor y una nueva edición toma el valor confirmado o una revisión superior.

El primer error de categoría enfoca el aviso y describe el grupo de radios. Seleccionar una opción canónica retira la invalidez y la descripción asociada, y el foco queda en el radio. Un nuevo envío vuelve a usar la validación de servidor. Se ejercitó el cambio de envío o de permiso durante una promesa en ambos paneles. La respuesta tardía pertenece al montaje anterior.

## VALIDACIÓN

- **Baseline FALLÓ como se esperaba.** `baseline.log` y `baseline-exit.txt`. Sobre `1075ac6e1`, siete de once casos nuevos fallaron y el control de contexto en vuelo pasó en sus cuatro variantes. La corrida filtrada omitió los 20 casos previos del archivo.
- **Validación intermedia.** `candidato.log`. Los once casos nuevos pasaron. Un caso consumidor existente detectó que una fila de la misma versión del Plan podía traer una zona distinta. Se corrigió el criterio de incorporación y se repitió el alcance del cambio de Plan.
- **Candidata focal PASÓ.** `focal-final.log`, 67 pruebas en 4 archivos. Incluye edición explícita, contratos de forma y avisos y consumidor de Ficha. Vitest v5.1.0 con un worker y proveedor local de dependencias coincidente por lockfile. Se conservan por separado los 144 verdes de la corrida intermedia y los 67 de la final por solapamiento.
- **Tipos y lint PASARON.** `tsc --noEmit` focal con pruebas incluidas y ESLint canónico con `--max-warnings 0` para los dos paneles y la prueba. Salida 0 en `tipos.log` y `lint.log`. El primer intento de tipos consta en `tipos-falta-next-env.log`. Al hijo limpio le faltaban las dos referencias oficiales de Next a CSS y módulos globales. Se repusieron en el `next-env.d.ts` ignorado del hijo.
- **Foco en documento activo PASÓ.** Chrome instalado 158.0.8127.37 en perfil efímero, páginas locales con CSP y contexto offline. `navegador-activo.log` registró `document.hasFocus()=true`, `:focus-visible` y contorno sólido de 2 px en Origen, Zona horaria, el aviso, el radio corregido y los disparadores al cancelar. Datos a 320 px en oscuro y Plan a 390 px en claro, sin desbordes. En la línea base el error seguía asociado tras la flecha. En la candidata se retiró la asociación, quedaron los seis radios visibles y se conservó la nota. Se observaron los PNG del error, el radio corregido y el retorno en Plan. Lector de pantalla, teclado virtual y zoom quedan fuera de esta corrida.
- **Recibos de navegador.** Baseline HTML SHA-256 `89528ba2e066e222fd6d6630862528e571b54c1512e0264139b35d1af830f250`. Candidata `16da4a73dead3dcf3bbd0991925149455fb3da618f1fa5167d065e3ea21c5460`. Ambos manifiestos marcan `serverInputs: 0` y registran hashes TSX. El builder reutilizó el banco existente y añadió fuera de Git la respuesta simulada de categoría obligatoria.
- **Gobernanza.** PASÓ cápsula canónica, registro de componentes e índice de specs. El validador instalado sigue reportando `policy-registry.json está desactualizado`. R2. FRM-01 v1.1 y ERR-01 v1.0 con evidencia de conservación y corrección de campo. A11Y-01 v1.1 con semántica y asociación verificadas. PRG-01 no aplica.
- **NO EJECUTADO.** Verify, CI y pruebas de servidor o DB. Los recorridos usan acciones simuladas.

## COMMITS

Commit que contiene este documento, los dos consumidores, su regresión y la entrada del SDD. Base directa `1075ac6e14df18bb1afda2162b900b0154e0268a`. `entrega.json` verifica el SHA resultante, los blobs y sus correspondencias con los manifiestos.

## PR / BRANCH

Rama local `SoftAgentes/tracking-confirmacion-0688`, estado lista para revisión técnica. PR, CI e integración quedan con Dirección.

## PENDIENTES DE ESTA TAREA

Revisión técnica independiente del SHA de entrega. La aceptación previa de Sam sobre el patrón visual consta en SDD-0688.

## FUERA DE ALCANCE DETECTADO

**Límite del contrato de Datos.** `updateShipment` devuelve `ok` sin la revisión escrita y actualiza todos los campos editables. Con la API actual, la ficha puede conciliar cambios observados antes del envío y reconocer una relectura posterior con valores coincidentes. Una escritura concurrente aún invisible al enviar, o una revisión que ya vuelve a cambiar un campo confirmado antes de que aparezca su relectura, queda sin confirmación causal desde el cliente.

**Propuesta para revisión si se requiere cerrar ese límite.** En una tarea separada, añadir a la acción de Datos `expectedUpdatedAt` y ejecutar la escritura con condición de versión vigente, devolver conflicto recuperable si no se afectó la fila y devolver en la misma escritura la revisión persistida y los campos normalizados autorizados. La puerta reservada mantendría el GPS en servidor y excluiría el GPS de la respuesta. Mantener la versión RPC de Plan. La propuesta requiere revisión del contrato y pruebas del servidor antes de aplicarse.

## HANDOFF AL DIRECTOR

La ventana ligera quedó libre al cerrar el perfil de Chrome y comprobar el inventario de procesos de este banco. Se cede a `ctx_74e9016e444e` por Dirección con el recibo y el claim liberado después del commit. `dtd-cerebro` rechazó el fast-forward por divergencia y la observación técnica queda en su buzón local.
