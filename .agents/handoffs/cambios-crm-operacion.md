# Studio · CRM, Operación y nota de entrega

Worker Codex · sesión CAMBIOS · rama SoftAgentes/CAMBIOS · worktree CAMBIOS. Base revisada 541fc0209. SDD-0655, 0709, 0689 y 0718. La PR y sus checks son el registro de la cabeza publicada.

## Alcance y comprobación manual

1. En Comercial comprobar que solo queda CRM y que se retiró el icono antiguo de la barra superior. Con permiso y bandera de Chatwoot, abrir Bandeja. Sin ese acceso, comprobar el respaldo de Soporte solo con su permiso anterior. Un enlace histórico con identificador debe conservar el control de acceso de su módulo.
2. Comparar Operación abierta y flotante. Almacenes reúne el inventario y Embarques reúne Naviera. Los roles sin acceso a un módulo no deben verlo.
3. Embarques abre en En camino. Contrastar filtros, alcance secundario, columnas de DDP, FCL y Sin contenedor. Abrir primero un contenedor y después otro. Clientes, Envíos y Facturación comparten un solo espacio. Verificar teclado y vista móvil.
4. Con una cuenta de prueba autorizada, elegir una segunda línea en una pre-orden y crear un ítem en m³. Probar una referencia repetida, una cuenta agrupadora y una cuenta de otra empresa. Verificar que la selección conserva el envío, la cantidad y las otras líneas. No emitir en esta revisión.
5. Probar volúmenes por debajo, exactamente sobre y por encima de un mínimo. El mayor mínimo alcanzado fija el precio de toda la línea, por lo que el importe puede bajar al pasar de tramo. Si falta parte de la carga, se pide cantidad manual. Una línea con código de envío toma solo su carga, y una sin código considera el cliente del contenedor.
6. Cerrar un grupo con subtotal y descontar solo el siguiente, por porcentaje o importe. Verificar base antes del IVA, total positivo y relectura. La vista del cliente excluye los subtotales internos. Los precios enviados se verifican en servidor. No se copian reglas de tarifas al documento.

## Evidencia anterior a la revisión

- PASÓ Vitest dirigido por etapas. CRM, navegación y Embarques sumaron 429 pruebas en la primera etapa. En las siguientes pasaron 232 de catálogo y facturación, 352 con descuentos y 243 con tarifas. No sumar corridas solapadas. Tras errores al iniciar cuatro procesos de Vitest se repitieron esos archivos en serie y pasaron 62 pruebas. PGlite ejercitó la tabla y sus políticas con identidades sintéticas.
- PASÓ revisión local de interfaz con Chromium, componentes reales y acciones simuladas. Comparación de métricas en cuatro anchos, alta desde la nota, edición y previsualización con datos ficticios. Se verificaron los modelos de importes del PDF y el portal. No se emitió un documento oficial.
- PASÓ en las comprobaciones focales el análisis de tipos, lint, límites RSC, numeración, documentación, componentes y gobernanza. La verificación integral y su cobertura se registran en la PR. Las pruebas anteriores no sustituyen el CI de la cabeza final.

## Entrega al Director

La PR #911 quedó fusionada en `main` el 2026-12-21T08:25:32Z mediante `fd52c040d4c3b74c961ddc5efe895b3d903eb98e`, con revisión independiente APPROVED y CI verde. La aplicación de la migración y la publicación web fueron operaciones posteriores, verificadas por el Director.

### Apply y publicación verificados · 2026-12-21

- `0598_catalogo_productos_servicios` se aplicó en producción el 2026-12-21T08:29:18Z con `aplicar-remoto.sh`/`aplicar.sh`, en COMMIT y con su fila del ledger. La verificación encontró una fila, MD5 `183557c7d83171b45f30d84126b2ce78`, 3211 bytes y cuerpos vivos iguales al archivo. Evidencia: `/srv/ops/evidencias/apply-0598-dtd-cargo-20261221T082918Z`.
- El paquete se preparó desde `802d56c17149ecb3bfeda6dc2bb75296f79e450e`; blob SQL `c16ec34484cd2a22355cce659b8dc1cc539c2ad4`; MD5 de `aplicar.sql` `d73a36d6372f64ffa16ec007b3330549`. PostgREST recargó su schema cache mediante SIGUSR1.
- La web `fd52c040d4c3b74c961ddc5efe895b3d903eb98e` quedó publicada el 2026-12-21T08:31:45Z. La prueba rápida registró 14 PASÓ · 0 FALLÓ, el contenedor usa la imagen de ese SHA y la web respondió 200. Evidencia: `/srv/ops/evidencias/publicar-web-20261221T083145Z-publicar-fd52c040`.
- El cierre posterior retira la espera y las declaraciones de 0598 y conserva su sello con SHA-256 `604c8250aaeeadc2b9d4ab89573d4445704e34c0212add886cb7442843ae5ac2`. Detalle y validaciones: `.agents/handoffs/cierre-espera-0598.md`. El SQL queda intacto; no se habilitaron banderas ni se cambiaron roles.

Si la tabla no está disponible, el catálogo muestra error y se bloquea el guardado con referencias no verificadas. Para revertir la web conservar la tabla y las líneas existentes. Revisar las notas con descuentos antes de editar desde una versión anterior que normalice importes negativos a cero.

## Fuera del alcance

Sin importación de tarifas reales, integración externa con QuickBooks, edición de tarifas ya creadas, cambios en asientos por ítem, emisión de PDF previo, migración de mensajes ni cambios sobre producción. La cuenta de ingresos queda asociada a la ficha del ítem.
