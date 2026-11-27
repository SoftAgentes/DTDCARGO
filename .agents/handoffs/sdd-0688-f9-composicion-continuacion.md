# SDD-0688 · Composición local de Embarques y vigencia F9

## OBJETIVO ORIGINAL

Reunir las entregas revisadas sobre la base `5690fdb007316f0a6a3bc93f00f6d8e5c1d48e7e` para continuar la validación de la tanda. Worktree propio `f9-composicion-continuacion-0688`, rama `SoftAgentes/f9-composicion-continuacion-0688`, owner de harness `codex-f9-continuacion-0688`. Coordinación Orca en `run_31c6634809ff`.

## COMPLETADO

- Embarques aprobado para la corrección de copia manual estrecha en `136eb48b915c77ca26cd9055f341ddaefbc61101`. El dictamen independiente `080fcdd8d1848b755a6f036333e8b9b3e99bed47` conserva las 20 discrepancias de paridad histórica y su alcance. [Dictamen](task_9d26c5ba708b.md)
- Vigencia F9 aprobada por el Director para uso local sobre `c28cb663826564533cb34a94e5b75657d13088cc`. La comprobación exige la identidad del catálogo suministrada por quien revisa y coteja doce rutas en Git, índice y checkout. El arnés rechaza cambios de CSS con inventario fijo y cambios binarios WOFF2. [Entrega](task_08c04667c40e.md)

## VALIDACIÓN

| Comprobación en `0a60031d91f6ada8d141008154b4dd1966660575` | Estado |
| --- | --- |
| `node --test scripts/tests/higiene-vigencia-f9.node.mjs` | PASÓ 9/9 |
| Índice de documentación | PASÓ, 697 specs |
| Cápsula de gobernanza | PASÓ, 29 políticas |
| Cotejo Git de Embarques y de la comprobación de vigencia | PASÓ, archivos de código y prueba idénticos a sus entregas |
| Cotejo Git de conciliador, fixtures y workflows | PASÓ, idénticos al corte base |
| `git diff --check` | PASÓ |
| `pnpm verify`, CI y recorrido visual de la composición completa | NO EJECUTADO, pendiente de reunir el resto de la tanda |

El último recibo del gate productivo corresponde al corte previo y registra 98 incrementos, cero créditos y dos obligaciones pendientes. El catálogo de prueba registra 63 residuales después de 35 créditos ficticios. La composición conserva la autoridad y el manifiesto vigentes. [Recibo de ese corte](task_0f555bf2fd65.md)

## COMMITS

La composición `0a60031d91f6ada8d141008154b4dd1966660575` reúne el dictamen de Embarques y la entrega de vigencia F9. El commit de este handoff registra el cotejo.

## PR / BRANCH

Rama local `SoftAgentes/f9-composicion-continuacion-0688`. Publicación de rama y PR pendientes.

## PENDIENTES DE ESTA TAREA

- Cerrar el catálogo y las dos obligaciones sobre el candidato revisado. El gate operativo registra 82 residuales, cero créditos y dos obligaciones pendientes. El contraste de prueba del mismo corte deja 24 residuales.
- Resolver la contabilidad de gap y altura táctil de Admin móvil. En el contraste de la composición quedan 4 sitios del CSS de edición de Tracking, 5 de Migas, 5 de CopiarCodigo y 10 en otras rutas. Los 15 sitios del bloque de Embarques están resueltos en este corte focal, con 12 cuotas de prueba y tres bajas reales. En Tracking, las filas 39 y 48 se admiten en prueba y las filas 36, 40 y 42 se retiran. Las filas 41, 45 y 47 quedan pendientes de volver a medir la ficha con el menú superpuesto móvil elegido por Sam. Guardar Plan está acreditado en el banco ficticio y la fila 50 conserva cobertura parcial de superficie y brazos. La validación integral requiere cerrar los residuales y fijar la cabeza.
- Delimitar las fases para integración con `origin/main` en `d26a2e787`. A la altura de `c69041fc` hay 72 commits exclusivos de main y 507 exclusivos de la composición, con 1028 archivos en el diff desde la base común. El alcance técnico de esta tanda parte de `5690fdb0`. La integración requiere cotejar dependencias y preparar las PR de cada fase.

## Entregas incorporadas el 27 de noviembre

- Shell táctil aprobado por el Director para composición local en `ab21e41c771e3ec3d0fd376b959299f21023dcef`. Se cotejaron 76 huellas del banco y el blob de producto medido en `5245b8fe`. Reproducción A/B en Chromium a 390 px. El candidato capturó el gesto y guardó y recuperó 240 px. Pasaron los controles de botón, límites, cancelación, scroll, ratón y teclado. Las 32 firmas conservan sus multiplicidades. El registro del plugin derivado sigue desactualizado según el recibo. [Handoff Shell](task_2c45ab97a6cb.md)
- Factura sitio 33 acreditado a 320 y 1280 px. Ruta sitio 17 conserva el nombre accesible y la geometría. El acceso visual al nombre completo falló en la opción abierta a 320 y 541 px. Las mediciones y su cierre físico se incorporaron desde `d6478c7d`. [Handoff Factura y Ruta](task_dcbadbc6701a.md)
- `68c74e94` agrega Shell y conserva las adendas de Embarques y Shell en la spec. `c69041fc` agrega el handoff de Factura y Ruta. Pasaron el cotejo de blobs de Shell, la identidad del gate, fixtures y workflows respecto de la base, `git diff --check`, el índice de documentación y la cápsula de gobernanza. Verify integral y gate F9 de la composición, NO EJECUTADO en este corte.
- Ruta, CityPicker aprobado para la opción abierta e integrado en `03e1d1d3eec0109f79c6be0162e8b6e98ab3f6ff` desde `3b9d55cd852ee9e88584ca94de9cccd5046c535d`. Producto y handoff cotejados por Git. El banco se verificó con 46 huellas, 18 combinaciones únicas aprobadas a 320 y 541 px y el hash del cierre físico. El nombre completo se muestra en la lista abierta. El disparador cerrado sigue compacto con nombre accesible. El sitio 17 conserva su huella, y siete fragmentos de CityPicker cambian de huella al editar la opción. [Handoff CityPicker](task_60d86cd6aebf.md)

### Gate F9 de la composición con Ruta

| Comprobación en `03e1d1d3eec0109f79c6be0162e8b6e98ab3f6ff` | Estado |
| --- | --- |
| `node --test --test-reporter=tap scripts/tests/higiene-estilos.node.mjs` | FALLÓ, 25/26. El inventario real registra 96 firmas, 98 ocurrencias e incrementos en 25 rutas y cero créditos. |
| `node --test --test-reporter=tap scripts/tests/higiene-vigencia-f9.node.mjs` | PASÓ, 9/9. |
| Índice, cápsula y `git diff --check` | PASÓ. |
| Identidad del conciliador, fixtures y workflows respecto a `5690fdb0` | PASÓ. |
| `pnpm verify` integral y CI | NO EJECUTADO en esta composición. |

El gate requiere evidencia revisada para `globalsearch.dos-anclas` y `carga.srOnly`. Los mayores grupos son edición de Datos y Plan de Tracking (30), Embarques (21) y la superficie de carga (13 en `OperacionCargando.module.css`). Los logs y su recibo por SHA se guardaron en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-composicion-03e1d1d3`.

### Revalidación del borrador F9 en la composición

El handoff `fd01ada8376bd5f99d58f5c78801ba40b5cb53c9` se incorporó en `dbbc1529410b3efac2562257e0a01f676cc18222`. La revisión del Director cotejó 22 artefactos, las 18 fuentes, las 12 dependencias externas y la contabilidad de las 98 filas. El borrador actualiza una única huella de fuente y 36 coordenadas en seis conjuntos de destino de Embarques. Todas las coordenadas avanzan 289 bytes. El contraste aceptó los seis traslados y rechazó el sello anterior con `FUENTE_CADUCADA` al presentar el blob actual. Se conservan las 15 instancias geométricas residuales y las 20 discrepancias históricas de paridad. [Handoff de revalidación](task_391453d07f7e.md)

| Escenario en `b0cf4a654` | Créditos | Residuales | Obligaciones |
| --- | ---: | ---: | --- |
| Borrador externo con identidad de prueba | 35 | 63 | Dos pasan en el contraste. |
| Catálogo operativo y autoridad vigentes | 0 | 98 | Dos pendientes. |

La incorporación añade solo documentación respecto a la cabeza medida. CityDrawer y BulkBar siguen fuera del borrador. La identidad operativa requiere revisión independiente en una cabeza que acredite las cuotas y obligaciones.

### Dictamen focal de edición de Tracking

Se incorporó `ff576f2162c6fc30f911de84dbbc55d45211f785` por merge `329a53794a68879d29b3ec2b7b6dc45eaf6b1eca`. El Director cotejó las 25 huellas de evidencia, las 15 firmas con el mapa anterior y el cierre de navegador y servidor. El handoff se normalizó para que sus caracteres y columnas Markdown se lean correctamente. Los artefactos con sus hashes se conservaron. [Handoff del banco Tracking](task_5a82d2a51d73.md)

| Resultado en el corte `b392213d3` | Sitios | Evidencia pendiente |
| --- | --- | --- |
| PASÓ focal | 1, límite `65ch` de la ayuda | El contraste de caja se acredita con el texto ficticio en los estados medidos. Sigue pendiente la decisión de cuota. |
| NO DISPONIBLE | 12, resets y límites de caja | La omisión individual conservó la geometría en la matriz. Identificar cascada y un escenario que distinga cada declaración. |
| NO DISPONIBLE | 1, ancho de fecha nativa | La media cambia al cruzar 600/601 px. La caja se mantiene al omitir el literal. Falta atribuir la medida a la declaración efectiva. |
| NO DISPONIBLE | 1, objetivo de 44 px | Falta cubrir todas las ramas del selector, el estado posterior al guardado y la superficie que recibe el toque. |

El banco observó geometría, DOM y árbol AX en doce combinaciones únicas. La ventana no tenía foco activo. Se acreditaron cero créditos nuevos y el gate conserva 98 residuales operativos por identidad de producto, scanner, baseline y catálogo.

### Atribución del ancho y del objetivo de 44 px

Se incorporó `be1d26322b21a8d6541f3170518f323788c9bcac` en `fa8760bf74d2cce01f6340f362212a673b1b41f6`. La revisión cotejó 15 huellas nuevas, 27 huellas históricas conservadas, 83 entradas idénticas del banco y el cierre de recursos. Producto y gate conservan los blobs del corte anterior. [Segundo dictamen](task_141005dc7e26.md)

- Fila.49. La omisión de `width: 100%` del módulo conserva 576 y 577 px a 600 y 601 px porque `.studio-input` fija el mismo ancho. Los tres campos de fecha de Plan usan esa clase. La propuesta focal retira únicamente ese literal y conserva la tipografía compacta. La aceptación queda sujeta al contraste A/B en los tres campos reales.
- Fila.50. Se acreditó que la altura de un control pasa de 44 a 36 px al retirar el mínimo, y vuelve a 44 px al restaurarlo. El sondeo de cinco puntos encontró un punto de esquina del select que recibió el fieldset. Quedan el gesto confiable, el estado posterior a guardar, la reapertura y el foco en documento activo. La causa del punto externo sigue abierta.
- Filas.36–47. El dictamen distingue valores que cambian sin alterar caja, resets con valores iguales y causas aún abiertas. Se conservan como evidencia parcial.

### Retiro verificado del ancho duplicado de fecha

Se incorporó `af821c55e42111daf878c925d5728c34337aa4d1` por merge `f984860bd51be1386660b48ea7321ed2a031ba96`. La revisión cotejó 25 artefactos y 83 blobs de entrada en cada corte. Las 15 comparaciones de caja, estilo y estado de los tres campos de fecha a cinco anchos son iguales. El recorrido de teclado y Cancelar se acreditó para Salida planificada. El picker nativo y el anillo de foco activo quedan fuera de esa evidencia. [Handoff de la corrección](task_d3eb49cddcd7.md)

El scanner retira únicamente `401fa9dd6c633017127bc1eb` y registra cero altas. La firma y huella del selector de fila.50 se conservan, con sus rangos desplazados 13 bytes. La lectura directa de la composición confirmó **95 firmas, 97 incrementos, 0 créditos y 2 obligaciones pendientes**, con exit 1 del diagnóstico. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-composicion-f984860b`. Pasaron `git diff --check`, docs y la cápsula versionada. Verify integral y CI siguen pendientes.

### Recepción táctil y recuperación de Datos

Se incorporó el handoff `c809c29de7f3f67b6ccd1e494e1b13bcd9fe769e` en `36e6fea8bc64b104d4c88b1632d1e72a6a72b798`. La revisión cotejó 16 huellas, 57 muestras de eventos táctiles confiables y el cierre sin navegador, servidor o puertos propios. El banco aislado en Chromium emuló toque con CDP y registró guardado, lectura, error, reintento, reapertura y foco visible de Datos con acciones ficticias. GPS se interceptó antes de navegar. [Handoff de toque y recuperación](task_1db7f822c639.md)

La altura del select de Plan registró 44→36→44 en el contraste reversible. A 320 y 390 px diez de 64 puntos de la esquina inferior derecha recibieron el fieldset. El control reversible demuestra que el radio de 7 px causa ese resultado. Quedan parciales el rectángulo íntegro de fila.50, la consecuencia de Guardar Plan y la equivalencia de todas las fuentes transitivas históricas. Se conserva el gate de 97 residuales, cero créditos y dos obligaciones por identidad de blobs.

### Cinco retiros de espaciado de Tracking

Se incorporó `dfd2f33f986ca7cb890378df219a73c328f871a2` en `f33578d0cef72d40d2d787bfbdf7ccbfcec04483`. La revisión cotejó 24 artefactos, los siete insumos versionados de PostCSS/Tailwind, el cambio CSS por bytes, 25 comparaciones de estado y 10 pares de espera y error. La salida compilada de `globals.css` conserva margen y padding por su reset de base. Se retiran únicamente cinco firmas, con cero altas y la firma táctil preservada. El banco acredita Datos y Plan con sus estilos de esta cabeza, en densidad compacta, tema claro y puntero fine. [Handoff de los cinco retiros](task_692c80ed86fc.md)

| Escenario medido en `f33578d0` | Créditos | Residuales | Obligaciones |
| --- | ---: | ---: | --- |
| Catálogo operativo | 0 | 92 | Dos pendientes. |
| Borrador externo con identidad de prueba | 35 | 57 | Dos pasan en el contraste. |

La medición operativa terminó exit 1 con 90 firmas. Cotejadas por Git las 12 dependencias externas del borrador. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-composicion-f33578d0`. Pasaron docs, cápsula y `git diff --check`. Verify integral y CI siguen pendientes.

### Retiro del margen y padding duplicados en Migas

Se incorporó `f81f305474d0e3f6c21c33a9bd51ce3a2555f887` por merge `576dca5deba08c56869ac5cf97574a01b0aec1de`. La revisión cotejó 22 artefactos, 66 fuentes Git del pipeline, cinco hojas compiladas y el retiro exacto de las dos declaraciones. El banco original tenía dos etiquetas mal codificadas. Un contraste adicional con las etiquetas correctas de Facturación y Catálogo de Agentes conservó las 18 comparaciones y los 48 pasos de foco activo. El CSS de los bancos y los recibos originales se conservaron. La corrección de codificación en el handoff es documental. [Handoff de Migas](task_70e22b02f176.md)

El banco con el marco Admin reproduce un documento de 324 px a 320 px en ambos cortes. Con la etiqueta real, el enlace de Catálogo ocupa de x=280 a x=324 y conserva un ancho de 44 px. La causa precisa en el marco completo y el zoom nativo 200 % quedan pendientes. Recibo de revisión en `%LOCALAPPDATA%/DTD-rebrand-evidencia/migas-relectura-director-f81f3054`.

| Escenario medido en `576dca5d` | Créditos | Residuales | Obligaciones |
| --- | ---: | ---: | --- |
| Catálogo operativo | 0 | 90 | Dos pendientes. |
| Borrador externo con identidad de prueba | 35 | 55 | Dos pasan en el contraste. |

El diagnóstico operativo terminó exit 1 con 88 firmas. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-composicion-576dca5d`. Pasaron docs, cápsula y `git diff --check`. Verify integral y CI siguen pendientes.

### Zoom nativo de Migas y atribución del desborde de Catálogo

Se incorporó `43d729e019b6f159fe38be488586ec5a3f69455d` en `ebb59515cd2ed57c7882437c42fa49737407b881`. La revisión cotejó ocho artefactos, doce muestras con Chrome `getZoom=2` en la URL exacta, 48 llegadas por Tab con documento activo y siete controles restaurados. Se conservaron el nombre, el enlace padre y la ubicación actual en DOM y AX. El recibo acredita un banco con los cuatro casos, con shell autenticado y lector real fuera de la medición. [Handoff de zoom y atribución](task_96d0a15d46d2.md)

A 320 px el marco de Admin tiene 272 px útiles. El menú ocupa 240 px, la separación ocupa 16 px y el contenido recibe 16 px. El enlace de mínimo 44 px termina en x=324. Los dos controles atribuyen el desborde en el banco a la combinación del ancho disponible y el mínimo del enlace. A 390 y 1280 px el documento cabe. El mínimo del enlace queda acreditado en ese caso y los otros cinco sitios tienen evidencia parcial de causalidad. La corrección se propone sobre la presentación móvil del marco. Se conserva por identidad el gate operativo 90/0/2.

**Decisión móvil de Sam, 27 de noviembre de 2026.** `Botón «Secciones» arriba (recomendado)`. El botón desplegará las secciones sobre el contenido en el marco angosto. Esta decisión desarrolla la opción B de SDD-0708 y abre una implementación local con validación focal. Los blobs de layout, AdminNav y SDD-0708 coinciden entre `37b5db1e` y el `origin/main` local `d26a2e787`. La hoja compartida de Studio difiere. El traslado a una fase sobre main requiere un cotejo y validación propios.

### CopiarCodigo en sus cuatro consumidores

Se incorporó `b5b6a876755bd1a78a892b10a10667a4e05562b6` por merge `b5d25d5c57b12a488e523e703424803b02a259b6`. La revisión cotejó 31 artefactos y la adenda externa del ledger, 24 muestras únicas, 144 contrastes restaurados y 120 recepciones del botón. Se aporta causalidad geométrica para el mínimo vertical del botón y el ancho de la entrada manual. Las otras cuatro declaraciones conservan evidencia parcial. El portapapeles se simuló y se comprobó la selección íntegra del valor ficticio. [Handoff de CopiarCodigo](task_56f28d8dad76.md)

El chip de Shipping Mark provocó desborde bajo un literal sintético de 168 caracteres en el fixture equivalente. Los códigos cortos no reprodujeron el desborde. La ruta de renombrado versionada limita el código a 40 caracteres. Un seguimiento debe reproducir con el chip real, entradas admitidas o históricas justificadas y el marco de Clientes, antes de plantear una corrección. El gate operativo conserva 90/0/2 por identidad de producto y arnés.

### Revisión de la candidata Admin móvil

**CHANGES_REQUESTED en `53f4538049a3c7697b3046fae8a021043ff7ec7c`.** Se cotejaron los 29 artefactos, los tres hashes de producto con los CRLF del checkout medido y las 111 comprobaciones reportadas. El banco independiente leyó los HTML archivados con Chromium local, bloqueó tráfico externo y cerró todos los recursos. Resultado y recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/admin-relectura-director-53f453804`.

1. Al elegir Catálogos, enfocar Secciones y pasar al marco ancho, la sección activa permanece en `/studio/admin?section=masterdata` y el foco llega a `/studio/admin?section=company`. La consulta con ambos selectores devuelve el primer enlace que coincide por orden DOM. El banco de origen comprobaba la etiqueta del elemento enfocado. La spec exige priorizar el enlace activo.
2. En escritorio, el corte anterior mantiene separación y anclaje sticky en 16 px. La candidata usa `--s-4` y mide 12 px en compacta y 10 px en ultra. El presupuesto documentado y la presentación de escritorio deben conservar 16 px.

El candidato separado registra 100 residuales, cero créditos y dos obligaciones pendientes. Son cinco firmas con cambio de contexto por el wrapper y cinco sitios nuevos. Queda pendiente su revisión de F9 por sitio después de la corrección funcional. La composición actual mantiene 90/0/2 y el producto del corte anterior.

### Relectura focal de la corrección de Admin móvil

**APPROVED focal para los dos hallazgos en `533e93240f96de3a81f5f7839dd253a7fb71bde9`.** El contraste independiente confirmó foco en Catálogos con `aria-current=page` al ensanchar el marco a escritorio y columna de 240 px con separación y anclaje de 16 px en compacta y ultra. Se cotejaron 19 artefactos, tres fuentes Git normalizadas y las 51 comprobaciones reportadas. El cierre `8daa6721fae34918449bd4a82fa4bb1004682736` conserva los blobs de producto. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/admin-relectura-director-533e93240`. El handoff de la entrega declara que el claim inicial no cubrió la edición y documenta la comprobación de ownership al cierre. La revisión se hizo por SHA y recursos cerrados.

F9 de esa candidata pasa de 100 a 101 residuales con una alta exacta, `2226dbc3180c89ee024ba85c` para `.grid gap: 16px`. El baseline registra `dfc394c08a1d396a11431dbd` para `gap: 16` en el mismo marco antes de pasar a CSS. Es un sexto traslado candidato a cotejo por sitio. Las otras cinco declaraciones nuevas requieren dictamen propio. El corte de composición conserva 90/0/2 y la candidata de Admin sigue separada, pendiente de F9 e integración.

### Contraste del borrador de conciliación Admin

Se revisó el handoff separado `6e42cc20dd9e117c1c0d0b3aa60c682bca976480` sobre producto `533e93240f96de3a81f5f7839dd253a7fb71bde9`. El primer proceso conserva `INVENTARIO_NO_RECONCILIA` en OperacionCargando. Su inventario armado por archivo y firma iguala al canónico en las 7650 claves y difiere en el orden interno que el extractor conserva para cada fuente. Se cotejaron 12 artefactos, 12 dependencias y el digest de borrador antes de repetir el contraste con `inventario(root)`. El cuerpo LF y su identidad de prueba se conservaron.

El positivo externo admite 40 créditos y deja 61 residuales y dos obligaciones en PASO. Incluye los cinco traslados de AdminNav bajo identidad de prueba. Con el mismo inventario y multiplicidad, la permuta del ancla se rechazó por `ANCLA_CADUCADA` con firma `118396370a9111ac46dfd0ec`. El gap conserva la misma geometría medida y queda fuera por cambio de ruta y de valor crudo `16` a `16px`. Las cinco reglas nuevas permanecen fuera. El positivo, negativo y cierre operativo se registran en `%LOCALAPPDATA%/DTD-rebrand-evidencia/admin-f9-relectura-director-6e42cc20`. La candidata operativa sigue en 101/0/2, la composición sigue en 90/0/2 y la autoridad real conserva valor nulo.

### Baja de ancho máximo y contraste conjunto de Admin

**APPROVED focal de la única baja en `a6ac1ea39bbb9ad8ff449997605dfe0f5f722e34`.** Se cotejaron 44 artefactos, el diff por bytes y la baja de `9b8061fb42dfe68b8f96555c`, con cero altas. La candidata separada pasa de 101 a 100 incrementos operativos, 0 créditos y 2 obligaciones pendientes. La altura mínima de 44 px sigue acreditada como necesaria en el banco anterior: al omitirla, cayó a 36 px en 16 muestras móviles.

El banco suplementario conservó las tres variantes archivadas y esperó `document.fonts.ready` antes de medir. Las 72 muestras conservan 24/24 pares para la baja de max-width y 24/24 para la variante que retira los mínimos de etiqueta, menú y ancho del botón, cada una contra su control restaurado. La variante de tres bajas conserva max-width y por eso queda pendiente el contraste de las cuatro juntas. El resultado no atribuye por sí mismo la diferencia inicial a la carga de la fuente. Recibos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/admin-max-relectura-director-a6ac1ea3`, con recursos cerrados. La composición conserva 90/0/2.

### Baja conjunta y zoom de la candidata Admin

**APPROVED focal para `92f9be00b274896096449541182194f7fb097a87`.** Se cotejaron 24 artefactos y 24 pares con fuentes cargadas. El diff retira los mínimos de etiqueta, menú y ancho del botón sobre la baja de max-width ya acreditada. El suplemento independiente confirmó zoom nativo 200 % en siete muestras a CSS320, 390, 623, 624 y 1280 px, sin desborde, con caja mínima de 44 × 44 px y foco en el botón al cerrar por teclado en marco estrecho. Se usó banco offline con fronteras simuladas. Recibos `%LOCALAPPDATA%/DTD-rebrand-evidencia/admin-zoom-director-92f9be00-intento2`. La primera preparación se cerró antes de medir porque la sonda CDP de procesos se aplicó al target de página. La segunda registra cierre por perfil y extensión propios.

F9 registra 97 incrementos operativos, 0 créditos y 2 obligaciones pendientes. Se derivó una copia LF del borrador externo con fuente y anclas actuales de los cinco traslados de AdminNav. El borrador previo se rechaza por `FUENTE_CADUCADA` y la permuta de ancla por `ANCLA_CADUCADA`. El positivo actualizado da **40 créditos de prueba y 57 residuales**. Quedan dos sitios de Admin fuera del contraste, el gap fijo de 16 px y la altura mínima de 44 px. Recibos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/admin-f9-relectura-director-92f9be00-intento2`. El primer intento de lectura se conserva, falló antes de medir el inventario por interpretar el índice de huellas como un array. La segunda preparación cotejó el objeto de huellas y preservó el BOM al comparar la hoja CSS con el archivo de fuentes de la entrega.

La composición conserva 90/0/2 y Admin continúa en rama separada con gate operativo rojo. La aprobación corresponde al cambio y al alcance del banco. Quedan CI, verify integral, revisión de integración por fase y publicación.

### Dictamen de nueve sitios de Carga y contraste corregido

Se incorporó el handoff `7f68cc22019b9a6c332bf5869d300eba36516341` por merge `a2540ab9cfb0408f4e2ff9c96e5fa8205f2e12ba`. El primer proceso conserva exit 1 por `EVIDENCIA_INCOMPLETA`. La relectura comprobó que el único cambio en la copia es el orden ordinal de las rutas de seis evidencias. El inventario canónico conserva su hash y la guarda coteja las doce dependencias. [Dictamen anterior](task_0667d849c554.md)

El contraste corregido admite **41 créditos de prueba, 49 residuales y las dos obligaciones en PASO**. Incluye seis propuestas por geometría focal, con los límites de las formas list, board y dashboard y de la media640. Desplazar un extremo del ancla en la firma `1f549252e06c7585205a19d2` rechaza el negativo por `ANCLA_CADUCADA`, aun con el mismo SHA e inventario. Salidas, manifiestos LF y recibo exit 0 en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-carga-relectura-director-7f68cc22`.

Las filas 2, 4 y 7 conservan 0 créditos en ambos escenarios. Corresponden al mínimo de ancho de la sección, el mínimo de los bloques decorativos y el mínimo de altura de las columnas. Requieren contraste de omisión en sus consumidores. El gate operativo registra **90 residuales, 0 créditos y 2 obligaciones pendientes**. Los archivos de producto, baseline, scanner y autoridad conservan sus blobs medidos.

### Dos bajas de Carga y relectura de anclas

Se incorporó `0ddb59055b027da1ec9c3edf9d39851ac65f6622` por merge `30dc10511d1593cf4f287a7b770a6ba7ab5ef964`. Se cotejaron 12 artefactos, los dos cambios CSS por bytes y 120 casos con fuentes cargadas y sustitución por contenido. Pasaron los 120 pares de la candidata conjunta para `.root` y `.block`, y se verificó la conservación de sección, aviso accesible, decoración y comportamiento sin animación en el banco. Al omitir `.column min-height: 18rem` cambian diez casos board compacta/ultra. La regla conserva su declaración. El banco usó el componente real en un host equivalente offline. [Handoff de los tres mínimos](task_d3ab3da8dae1.md)

El gate operativo medido en `30dc1051` pasa de 90 a **88 residuales**, con exactamente dos bajas, cero altas, cero créditos y dos obligaciones pendientes. Se actualizaron la fuente y diez anclas del borrador externo, incluidas las cuatro de srOnly. Las doce dependencias conservan sus huellas. El borrador anterior rechaza por `FUENTE_CADUCADA`. Tras reanclar, el contraste conserva **41 créditos de prueba y 47 residuales**. Al agregar la propuesta focal para los 18 rem, con recibo de diez divergencias de geometría, pasa a **42 créditos de prueba y 46 residuales**, con las dos obligaciones en PASO en ese contraste. El negativo altera el ancla de esa firma y se rechaza por `ANCLA_CADUCADA`. Recibo exit 0, manifiesto LF y huellas en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-carga-relectura-director-30dc1051`. La autoridad operativa conserva valor nulo.

### Geometría de Embarques y conciliación de ocho sitios

El merge `4197e72e2859ab1d181d512c013f199b9311037d` incorpora únicamente el [dictamen de quince sitios](task_4bf709343fef.md) de `183fd3517cde056559d79d601e6ef9de34a3c5aa`. La revisión en `0d7b2f00` cotejó los 65 archivos del banco medido, las doce dependencias externas, los tres locks y el inventario crudo. El arnés original queda archivado con su fallo al decodificar WOFF2. Las dos copias intermedias registran `ESQUEMA selector JSX` y `CONJUNTO_SIN_FUENTE` por la forma del selector y la falta de huella de `embarques-grupos.css`. La copia final coteja bytes del banco y Git, compara WOFF2 como binario y registra la fuente CSS en el manifiesto externo.

El contraste final salió 0 con **50 créditos de prueba, 38 residuales y dos obligaciones en PASO**. Admite las filas 19, 21, 23, 24, 25, 29, 30 y 32. Rechaza una permuta de las anclas de Selección y Código por `ANCLA_CADUCADA`. Servicio y Estado (26 y 27) tienen el mismo selector en el scanner aunque el banco distingue sus posiciones. El negativo exige `ANCLA_AMBIGUA` y ambas se conservan pendientes. Siguen parciales las filas 18, 20, 22 y 31. La 28 conserva el límite de foco de Rastrear. Se mantienen registradas las 20 discrepancias de paridad histórica. La corrida operativa confirmó **88 residuales, cero créditos y dos obligaciones pendientes**. El recibo por SHA, el manifiesto LF, los dos negativos y el digest exclusivo de prueba están en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-embarques-modelo-sellado-prueba-183fd351`.

### Sitio 18 de Embarques retirado

**APPROVED focal en `698e8f65eeed480a48dc29d0b642fbb57db545be`.** La revisión cotejó 33 artefactos del banco, 19 del contraste anterior y 65 fuentes contra checkout y Git. Los 18 pares compilados coinciden por escenario, con el sitio 18 ejercitado en los 12 montajes DDP. Los 6 fallback carecen de ese span. Se confirmó acceso al último dato por desplazamiento local y cero desborde horizontal del documento y cruces de cabecera en las muestras. Forzar ancho de 2000 px con el máximo omitido ensancha el div exterior de 262 a 2000 px y el marco de 260 a 2000 px. Este control artificial justifica conservar 20 y 22 para este corte. Se conservan los intentos sin expansión y con codificación inválida, las 20 discrepancias históricas y los límites del banco. [Evidencia del Worker](task_29c5bb9b243a.md)

El merge local `5618e4fa10e81e4e4c3e844debc42e7bac76163b` tiene árbol idéntico al SHA medido. El scanner confirma una baja, cero altas y **87 residuales operativos, cero créditos y dos obligaciones pendientes**. Se revalidó la fuente y se actualizaron 13 anclas del catálogo de prueba para Embarques. Esas 13 conservan su huella de fragmento. El catálogo anterior se rechaza por `FUENTE_CADUCADA` y restaurar un ancla anterior se rechaza por `ANCLA_CADUCADA`. El contraste actualizado conserva **50 créditos de prueba y 37 residuales**, con dos obligaciones en PASO bajo digest de prueba. La autoridad operativa sigue nula. Recibo, manifiesto, inventario, anclas y contraste en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-embarques-revision-director-698e8f65`.

### Teclado de Embarques

El merge documental `8b2697466e67570a6a7e9c70d2744c738a64290a` incorpora el [handoff de teclado](task_82243ea8b226.md) de `83daf5b99af7c909bbf4bcf57479f759b9469e02`. La revisión cotejó 23 artefactos, 65 fuentes con bytes medidos y Git, ocho combinaciones de 320/390, DDP/fallback y Adjuntos, y 48 eventos confiables de flecha dirigidos al marco enfocado. **Creado (31)** llegó a su extremo horizontal en los ocho casos, con encabezado y primera celda visibles. El contraste reversible entre cero y el extremo distingue su visibilidad horizontal. **Rastrear (28)** conservó caja y contorno en los ocho recorridos Tab. El foco normal impuesto recortó 3,67 px del contorno en fallback sin Adjuntos a 390. Ese camino impuesto queda registrado por separado del recorrido Tab.

El control de contorno ampliado empezó con el enlace fuera del viewport y dio falso tanto antes como durante la intervención. El bundle incluyó dependencias de la instalación preexistente del hijo y faltan huellas de resolución de esos paquetes. Estas dos condiciones dejan la evidencia parcial para conciliación. La próxima comprobación requiere un control con caja visible, anillo ordinario completo, anillo ampliado recortado y restauración observada, además de un bundle con procedencia de dependencias comprobable. Recibo de revisión en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-embarques-teclado-revision-director-83daf5b99`. Producto, inventario y autoridad conservan sus blobs. Operativo 87/0/2, contraste 50/37.

### Control de contorno y procedencia de Embarques

**APPROVED focal en `bebcf40e8994c0dbf8987a8d6780831bc352ccc5`**, incorporado por merge documental `d5e9bd44928cd520985db5f8ffee26f3ac54fa71`. Se cotejaron 43 artefactos, 65 fuentes Git, 141 registros de inputs efectivos y 25 de runtime suplementario. Los paquetes del build y runtime registrados resuelven al proveedor validado. El control previo del Worker quedó en ENOENT y acredita una ruta ausente del hijo. La revisión también confirmó que un archivo existente fuera del proveedor incumple el predicado de pertenencia por ruta real. La primera corrida del contraste de Dirección interpretó mal el formato del recibo de locks. Quedó archivada y la corrida corregida volvió a cotejar los tres locks.

La fila 28 pasó 8/8 recorridos Tab. En el control reproducible, el anillo ordinario está completo, el anillo ampliado recorta con la caja visible y el estado restaurado coincide con el ordinario, incluidas sus capturas PNG. El foco impuesto en fallback a 390 sin Adjuntos vuelve a recortar 3,67 px y queda fuera de la afirmación de Tab. La fila 31 pasó 8/8 recorridos de flechas hasta el máximo horizontal, con encabezado y primera celda en el marco y viewport. [Entrega focal](task_8a444fa95b9f.md)

El contraste suma dos cuotas individuales de prueba para las filas 28 y 31, conservando sus anclas y testigos por separado. La permuta de anclas se rechaza por `ANCLA_CADUCADA`. Resultado **52 créditos de prueba, 35 residuales y dos obligaciones en PASO** con digest exclusivo de prueba. El inventario crudo y la conciliación operativa coinciden con el corte anterior: **87 residuales, cero créditos y dos obligaciones pendientes**. Producto, fixtures y autoridad versionados idénticos. Manifiesto LF, testigos, negativo y recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-embarques-teclado-revision-director-bebcf40e`.

### Identidad individual de Servicio y Estado

**APPROVED focal en `e17fcfb2998ca4e6591bb345c6de0bb7b414b80f`**, incorporado por merge `907246ae1b81355bfa4d0b6b839ecd65fb2d82c6` con árbol idéntico al SHA revisado. El producto añade dos atributos `data-columna` a los `col` de Servicio y Estado. Cotejados 180 artefactos, 65 fuentes y 141 inputs por variante. En los ocho pares A/B se conserva exactamente la geometría de `col`, `th` y `td`; los 140 px declarados se conservan y los anchos efectivos se expanden igual en escritorio. Las ocho permutas de identidades rompen la asociación con los encabezados aunque los anchos y la multiplicidad coincidan. La edición inicial precedió a la adquisición válida del claim y el handoff registra la incidencia. Para tipos, el recibo externo de la entrega solo contenía el fallo inicial de resolución. El lint y los tipos focales se comprobaron de nuevo con salida 0 desde una copia aislada del commit exacto, incluyendo el módulo público omitido en el staging inicial. [Entrega de Servicio y Estado](task_7e89847917f1.md)

El inventario crudo sigue idéntico y la firma compartida conserva dos ocurrencias. El catálogo de prueba anterior se rechaza por `FUENTE_CADUCADA`. Tras actualizar la huella de Embarques y 12 anclas, recupera **52/35** antes de agregar las dos cuotas. Con los selectores individuales obtiene **54 créditos de prueba, 33 residuales y dos obligaciones en PASO**. La permuta de anclas de la firma compartida se rechaza por `ANCLA_CADUCADA`. El gate operativo conserva **87 residuales, cero créditos y dos obligaciones pendientes**. Autoridad nula y recibos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-embarques-columnas-revision-director-e17fcfb2`.

### Cierre focal de los dos máximos de Embarques

**APPROVED focal en `18a4f90d38030333840bff3937a73190dc892794`**, incorporado por merge `c4a40e8de289bab1d29a4b5d9d00536851e646b5` con árbol idéntico al SHA revisado. El diff retira exclusivamente `maxWidth: "100%"` del exterior de GroupedTable (20) y de TableFrame (22). Los mínimos, el scroll local y las identidades de columnas se conservan. Se cotejaron 176 artefactos, 65 fuentes y 141 inputs por variante, y ocho pares de mediciones iguales en un host flex con sidebar simulada a 640 y 1600 px. En 20 marcos estrechos se observó llegada al extremo local y visibilidad horizontal de Creado. El control de ancho forzado se conserva como calibración aparte. Lint y tipos focales acreditados con salida 0, con el primer intento de tipos preservado. [Entrega de los dos máximos](task_a2b1b7d0c5fd.md)

El scanner confirma dos bajas y cero altas. El contraste actualiza la huella de Embarques, 17 anclas y dos selectores de sus mínimos conservados. El catálogo anterior se rechaza por `FUENTE_CADUCADA` y recuperar el selector anterior de TableFrame se rechaza por `ANCLA_HUERFANA`. Resultado **54 créditos de prueba y 31 residuales**, dos obligaciones en PASO bajo digest de prueba. Operativo **85 residuales, cero créditos y dos obligaciones pendientes**. Las corridas preliminares de revisión se conservaron al ajustar el formato de cierre y la comparación entre la caja exterior del marco y el ancho interior de la tabla. Manifiesto y recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-embarques-topes-revision-director-18a4f90d`. La autoridad sigue nula.

### Dictamen de cajas y ayuda de Tracking

El merge documental `642f8338f3afd78cc20c8af212b48c1381ab3e5b` incorpora el [dictamen de ocho sitios](task_4f96206655f3.md) de `a1731d67dc668e99dd7d11d1e13cbe24b609f873`. Se cotejaron 17 artefactos, 89 fuentes del staging contra Git, 93 inputs físicos reconstruidos desde la lista del build, los tres locks y 160 restauraciones en 20 muestras. El manifiesto abreviado del builder solo enumera tres fuentes locales. Las rutas físicas se comprueban con el staging, el proveedor y los dos archivos generados del banco. Las huellas de paquetes se recabaron en la revisión.

**Fila 48 admitida en prueba.** En seis muestras con texto original de Datos y Plan a 600, 601 y 1280 px, el máximo de 65ch aplica 468 px y omitirlo cambia ancho y reflujo. En Datos a 601 px, la caja pasa de 468 × 36 a 577 × 18 y se restaura exactamente. A 320 y 390 px el contenedor limita antes. El resultado mide geometría en densidad compacta, tema claro y viewport emulado. Los sitios 36, 39, 40, 41, 42, 45 y 47 conservan sus declaraciones por falta de prueba suficiente de redundancia. El dictamen identifica las condiciones pendientes y distingue cambios de valor computado de cambios de caja.

El contraste conserva idéntico el inventario crudo y el gate **85 residuales, cero créditos y dos obligaciones pendientes**. El catálogo de prueba suma solo la ayuda y queda en **55 créditos de prueba, 30 residuales y dos obligaciones en PASO**. Coteja CSS y ambos consumidores. La corrida preliminar del arnés se conserva. Se corrigió para reutilizar la huella del consumidor que ya estaba sellado. El negativo con huella de ancla alterada se rechaza por `ANCLA_CADUCADA`. Recibo y catálogo LF en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-tracking-ayuda-revision-director-a1731d67`. La autoridad sigue nula.

### Guardar Plan y objetivo táctil de Tracking

El merge documental `7cc48b439b486834c95d1bfe35340b83b9ab508d` incorpora el [banco focal de Guardar Plan](task_94c6615bdcb2.md) de `c87eed70a32ef48209662e1a0dc6483022cc3890`. Se cotejaron 17 artefactos nuevos, 76 antecedentes, 89 fuentes Git, 93 rutas físicas del bundle y tres locks. El contraste de Dirección conserva los dos intentos preliminares de lectura de ruta y formato de huellas.

**PASA la consecuencia focal de Guardar Plan.** En dos ciclos offline a 320 y 390 px con 14 toques confiables se verificaron campos y fechas UTC, bloqueo de envíos duplicados, alerta enfocada con borrador conservado, reintento, anuncio de éxito y retorno a Editar plan. La versión local sube a 2 y Cancelar descarta el nuevo motivo. El banco usa respuestas ficticias y no acredita persistencia tras recargar.

**Fila 50 parcial.** El select pasa de 44 a 36 y vuelve a 44 al restaurar la declaración en los estados donde aplica la media. A 601 px el puntero fine conserva 36 px, mientras coarse activa 44 px. A 390 px el breakpoint activa el mínimo con puntero fine. Se confirmaron toques interiores fuera del centro, control reversible de receptor y puntos de esquina que pertenecen al fieldset por el borde redondeado. Con la cobertura disponible no se concede una cuota para todos los brazos de la regla. No se acredita conformidad integral. El contraste operativo volvió a medir **85 residuales, cero créditos, dos obligaciones pendientes** y conservó el catálogo de prueba en **55/30** con autoridad nula. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-tracking-plan-revision-director-c87eed70`.

### Dos bajas y mínimo del fieldset de Tracking

**APPROVED focal en `826618a8ec32b1f407d59929f629682292df4034`**, incorporado localmente en `b0e5c0364ba1c1ca2c0cb6a2695737ce7cf07c21` con árbol idéntico al SHA revisado. Se cotejaron 36 artefactos, 3668 insumos del staging con los objetos Git y 68 entradas del bundle. Las 44 comparaciones de geometría, scroll y foco focal coinciden. Se retiran únicamente los mínimos de `.section` (36) y `.grid > div` (42), con dos bajas y cero altas. La prueba reproduce los ancestros de la ficha offline, sin shell autenticado. Se conservan el primer timeout del control invisible y la recuperación registrada. Cápsula versionada y docs pasan. La validación del plugin y `components:check` quedaron sin acreditar en el banco del Worker. [Handoff de atribución y bajas](task_df191295c89e.md)

La fila 39 se admite en prueba. A 320 px, con sidebar colapsada, el mínimo nativo ensancha el fieldset de Plan de 166 a 189 px al omitir la declaración. La restauración recupera la caja medida. Las filas 41, 45 y 47 se conservan. Sus dos diferencias por fila aparecen solo en Datos a 320 ultra, con sidebar expandida, zona de 36 px, scroll de 106 px y sin ancho interior útil tras el padding de la tarjeta. Ese caso requiere validación de layout antes de usarlo como testigo funcional. La fila 40 se conserva por cobertura insuficiente de estados internos. La fila 50 queda fuera de esta entrega.

El catálogo anterior se rechaza por `FUENTE_CADUCADA`. Tras reanclar la ayuda de fila 48 y admitir solo la fila 39, el contraste pasa con **56 créditos de prueba, 27 residuales y dos obligaciones en PASO**. Alterar el ancla de la nueva cuota se rechaza por `ANCLA_CADUCADA`. El corte operativo baja a **83 residuales, cero créditos y dos obligaciones pendientes**. Recibo y manifiesto LF en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-tracking-cajas-revision-director-826618a8`. Autoridad nula.

### Baja del mínimo de controles de Tracking

**APPROVED focal en `210d6ec715c4941e913dc222d9d6243835570b77`**, incorporado por merge `ab4466be13ccb979eef0e2b21ccbf52ebb0483a6` con árbol idéntico al SHA revisado. Se cotejaron 34 artefactos, 62 fuentes, 68 entradas del bundle y los tres cierres de navegador. Se conservan el fallo del localizador y las dos ventanas autorizadas. La extracción directa de Git confirma el retiro exclusivo de `min-width: 0` del selector de controles y conserva `max-width: 100%`. [Handoff de controles de Tracking](task_9fdc52879d26.md)

La comparación por clave reproduce 56 estados iguales de geometría, scroll, foco, validez, espera, acciones y alertas. La muestra adicional de textarea a 320 del candidato carece de pareja base y queda fuera del conteo. El banco acredita expresiones y transiciones con transporte ficticio. El contenido emergente del picker sigue fuera del alcance. No hubo altas. El corte operativo pasa a **82 residuales, cero créditos y dos obligaciones pendientes**.

Se actualizan la huella del CSS y el ancla de la ayuda. El contraste queda en **56 créditos de prueba, 26 residuales y dos obligaciones en PASO**. El manifiesto anterior rechaza por `FUENTE_CADUCADA`. Tras actualizar la fuente, el ancla anterior rechaza por `ANCLA_CADUCADA`. Se conservó el primer intento de revisión con la huella original mal transcrita y se cotejó su valor físico antes de la corrida final. Recibo y catálogo LF en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-tracking-minimo-revision-director-210d6ec7`. Autoridad nula.

### Ancho útil de la ficha con sidebar real

El merge documental `fc934abb11308c2ea86ccd14319b5f750fcf0736` incorpora [la reproducción de ancho útil](task_8d2fdfdec463.md) de `706b022522aa499f9c9d83b03a8aeab25d77ed19`. Se cotejaron 25 artefactos, los cierres, las 70 fuentes del recibo de staging, dos fuentes Git adicionales del bundle, las 80 entradas del build y los tres locks. Se retiró una línea en blanco final del handoff para que pase `git diff --check`. La lectura por estado confirmó cuatro fuentes cargadas durante las mediciones principales y una pendiente en los dos estados de recarga. Las mediciones se hicieron offline con StudioSidebar y ShipmentDataPanel reales, la estructura de ficha reproducida y acceso ficticio.

| Escenario ultra | Sidebar inicial | Caja útil al abrir | Caja útil tras arrastrar a 280 | Caja útil al cerrar |
| --- | ---: | ---: | ---: | ---: |
| 320 px | 248 px | 0 px | 0 px | 170 px |
| 390 px | 248 px | 56 px | 24 px | 240 px |

Con Enter se cierra y se recupera la selección de categoría por teclado. El banco comprueba persistencia de 280 px y del estado cerrado tras recargar. A 320 px, el estado abierto inicial alcanza zona de 36 px y tarjeta sin ancho interior útil. Este hallazgo permite tratar el caso como alcanzable sin extrapolar a SSR autenticado ni coordenadas verticales completas. Fila 41, 45 y 47 conservadas sin cuota. Dirección solicita decisión sobre navegación móvil superpuesta o barra compacta, con preferencias de escritorio independientes. El inventario y catálogo conservan sus blobs. Operativo **82/0/2**, prueba **56/26**. Recibo de revisión en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-tracking-sidebar-revision-director-706b0225`.

### Seis sitios de Migas en anchos útiles

El merge documental `063d334970e8328b26f2b795940d4ebdd7752762` incorpora el [dictamen de Migas](task_8d88afdc3545.md) de `c219ceda189558a11f814e4340a010ae9ee86e11`. Se cotejaron 27 artefactos, 3600 blobs del staging contra Git, 14 inputs físicos y tres locks. La primera lectura de inputs se corrigió para resolver sus rutas relativas desde el staging. Los 40 estados acreditan llegada por Tab, foco visible, centro receptor y anillo computado dentro del viewport. El conjunto registra 400 restauraciones comprobadas por el runner. El supuesto candidato HTML es idéntico a la base, coherente con la entrega documental.

El mínimo de altura del enlace conserva **44 px** en 40/40 y omitirlo reduce su altura a **19,5 o 39 px**. Las otras cinco declaraciones conservan las cajas en el contraste; la redundancia general queda pendiente. La cobertura de toque confiable, activación local y clip por ancestros se mantiene abierta antes de proponer una cuota de objetivo táctil. Se conserva la medición previa de zoom nativo con su alcance. Producto intacto. Por identidad de blobs, operativo **82/0/2** y prueba **56/26**. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-migas-revision-director-c219ceda`. La elección de navegación móvil continúa pendiente.

### Activación táctil del enlace de Migas

El merge documental `9b304807674fee6ef10c95b6d5b986dcc861c9d4` incorpora el [banco táctil de Migas](task_0b7ad0b92d25.md) de `0bf1d8df1f57a6d00ea15d60b900807baaa6ec08`. Cotejados 15 artefactos, HTML idéntico al banco archivado, 66 fuentes Git, 14 inputs físicos y tres locks. En Tracking, Facturación, Cotizador y Catálogo el mismo punto de la banda adicional activa el href interceptado con 44 px, pasa a un `div` al omitir el mínimo y recupera el enlace al restaurarlo. El contraste verifica eventos confiables, caja, posición y scroll. El anillo ordinario queda dentro de los recortes medidos con foco activo. El control ampliado se recorta en el ancestro diagnóstico y su restauración conserva las cajas y el foco. La evidencia corresponde a cuatro puntos de un banco offline.

**Mínimo de altura de Migas admitido en prueba.** El contraste queda en **57 créditos de prueba, 25 residuales y dos obligaciones en PASO**. La huella de ancla alterada se rechaza por `ANCLA_CADUCADA`. Cinco sitios de Migas quedan pendientes. El inventario, gate operativo **82/0/2** y código de producto conservan su identidad. Autoridad nula, recibos y catálogo LF en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-migas-toque-revision-director-0bf1d8df`.

### Ancho útil de la copia manual

El merge documental `6da4444885031f5443983fd8296a82b3c6d0aa34` incorpora el [contraste de CopiarCodigo](task_ae336a19d5be.md) de `eeb56726b8c3b4d5f108220abbebeec8d45c52b1`. Se cotejaron 55 artefactos de la entrega, 31 del antecedente, 13 fuentes Git y 12 inputs del bundle. La revisión corrigió el nombre del ámbito del input a `CopiaActual` y conservó el intento preliminar. Los tres escenarios manuales de fila 54 producen 1/0/1 llamadas con altura 44/32/44. En reposo el toque sigue llegando al botón con 32 aunque el hit test geométrico quede fuera. La fila 54 conserva dictamen parcial.

**Fila 57 admitida en prueba.** En Embarques a 320 px, el ancho de 254 px permite un prefijo estimado de 33 caracteres completos y requiere 872 px para alcanzar el final mediante End. Con ancho nativo de 164 px el prefijo estimado es de 19 y End desplaza 962 px. La restauración recupera las mediciones. Con texto corto se conserva el prefijo completo en ambas fases. La selección íntegra y la recuperación funcionan en los seis casos con portapapeles ficticio. El beneficio acreditado es geométrico y de desplazamiento local en códigos largos.

El contraste del catálogo pasa con **58 créditos de prueba, 24 residuales y dos obligaciones en PASO**. La huella de ancla alterada se rechaza por `ANCLA_CADUCADA`. El gate operativo cotejado registra **82 residuales, cero créditos y dos obligaciones pendientes**. La autoridad sigue nula. Recibos y catálogo LF en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-copiarcodigo-revision-director-eeb56726`.

### Límites de ancho de CopiarCodigo

El merge documental `f27de6888088cddea7be3425d14a6d90608f1d46` incorpora el [dictamen de tres anchos](task_9c7a0176f863.md) de `466c132fc7ef255f4a10f748d4be441a93e4097b`. Se cotejaron 13 artefactos nuevos, 31 del antecedente, 13 fuentes Git y 12 inputs del bundle. Diez escenarios y 40 estados conservan las cajas bajo 90 omisiones y restauraciones. Se conservan 52, 53 y 56 por cobertura insuficiente de los presupuestos de ancho cuando los hermanos condicionales están completos. El desborde anterior del chip queda fuera de la decisión. El CSS y el producto conservan sus blobs. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/f9-copiarcodigo-anchos-revision-director-466c132f`. Operativo **82/0/2** y prueba **58/24**.

### Decisión sobre navegación móvil de Studio

Sam eligió **menú superpuesto**. El menú muestra los nombres completos sobre la ficha, se puede cerrar y su apertura conserva el ancho disponible del formulario. El ancho y el estado elegidos en escritorio se conservan por separado. La implementación se asigna en un worktree aislado con validación a 320 y 390 px y en el límite de cambio a escritorio. Dirección propone comenzar con el corte de 640 px y una entrada compacta para móvil. Criterios de cierre, teclado, toque, scroll, transición y persistencia quedan en el encargo. Las tres declaraciones de Tracking ligadas al ancho se volverán a medir sobre el comportamiento resultante. Aplican A11Y-01, BTN-01 y MOT-01 a la revisión de interfaz. El validador del plugin vuelve a informar que su registro derivado está desactualizado. La fuente normativa es el registro versionado del repositorio.

- [x] Implementación local entregada. La cabeza `d6fd51b758c448d505e4de728b47c509fd8bc9a4` contiene el producto de `8de09b4c5` y un ajuste documental del recibo. Dirección cotejó las seis rutas, las 40 huellas y los resultados archivados de 20 combinaciones y dos casos adicionales. El banco usa la sidebar y los paneles reales dentro de un marco local con dobles de Next. Recibos en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_a8609a853a88`.
- [x] Revisión independiente `task_749886d8d86d` / `ctx_ea7aee1a094c` cerrada como **CHANGES_REQUESTED** sobre `d6fd51b7`. El mínimo offline inspeccionado reproduce que Ctrl+K abre la búsqueda detrás del diálogo nativo, donde queda inerte, y un Escape cierra las dos capas. El caso observa el orden de montaje y el hook real con una búsqueda simulada. Dictamen y recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_749886d8d86d/`.
- [x] Corrección entregada por el autor en `task_db60ae0d699d` / `ctx_72b94cec68e1`, cabeza `5e215c103a16feae29ee41d47dc897fd1936e951`. Dirección cotejó el diff de cinco rutas, 39 huellas del expediente y 76 fuentes del banco con la cabeza exacta. Los resultados archivados conservan el rojo de base y el control que abre la búsqueda prematuramente. Las diez combinaciones candidatas muestran traspaso de una capa a otra, foco en la búsqueda y cierre con Escape. WiringProvider se dobla en el banco. El scanner del seguimiento registra cero altas y bajas frente a `d6fd51b7`.
- [x] Relectura `task_ead8da984441` / `ctx_e97a6f454d86` cerrada **APPROVED** sobre `5e215c103a16feae29ee41d47dc897fd1936e951`. Cotejó 39 huellas, 76 inputs candidatos, 75 de base y el control negativo durante la transición. El dictamen conserva los límites de WiringProvider, SSR, zoom y accesibilidad integral. Recibo en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_ead8da984441/`.
- [x] Integración local mediante merge `a895dac528fa6a585e0350e2d04bb5185aec641c`, padres `3665ac034e9e1b734fed029fceb9dc0077d35da1` y `5e215c103a16feae29ee41d47dc897fd1936e951`. Git cotejó identidad de producto con el candidato, sin conflictos. Pasaron `diff --check`, índice de 697 specs y cápsula de 29 políticas. La rama sigue local.
- [x] F9 medido sobre el merge limpio con scanner canónico y tres locks idénticos. **96 incrementos residuales en 25 rutas, 94 firmas, 0 créditos y 2 obligaciones pendientes**. El corte anterior al menú registraba **82/0/2**. El delta concuerda con siete reidentificaciones de sitios TSX y siete altas CSS detectadas. La versión del scanner no registra todas las expresiones `min()` y `dvh`. Recibo externo `continuacion-0688-tanda/f9-menu-a895dac5/inventario-a895dac5.json`, SHA-256 `5533ad4569fa06c28204cbedad5e0bb483c00a791b1ff5b96781d95ecb2a9410`.
- [x] Medición focal de las filas 41, 45 y 47 entregada en `task_69b73086234b` / `ctx_26e14370b671` sobre `a895dac5`. Dirección cotejó 36 huellas, 48 muestras, 16 estados de transición y 144/144 restauraciones. La omisión detecta paridad focal. Hay 48 muestras aplicables para 41 y 24 de Datos para cada una de 45 y 47. A 320 px el ancho útil de Datos es 178 px en compacta y 190 px en ultra. Abrir el menú conserva ambos anchos y el borrador, con 44 px reservados al disparador. Los casos históricos de 0 px interiores conservan su validez fechada. [Handoff](task_69b73086234b.md)
- [x] Evidencia incorporada mediante merge documental `5032b51474e2d180d97394bf38848ab0f5211732`, con entrega `562b58692382b956b85787d2a9a097cbfee5e6e5`. Producto y verificación idénticos al merge medido. F9 operativo **96/0/2** por identidad del corte.
- [x] Candidatos compilados de las filas 45 y 47 en `task_1451078687b0` / `ctx_a26aa55c76e4`. Aprobación focal de Dirección sobre `8fc268e0ba46c850fc5e556754faf05d49973771`. Cotejo independiente de 51 huellas, 304 verificaciones de inputs contando las cuatro variantes y 56 controles de sensibilidad. Cada candidato conserva los 42 estados de la base, incluidos selección, error de acción doblada, corrección y reintento. Se verificaron los bytes probados, las omisiones exactas y la validez de los controles. Recibo de Dirección en `continuacion-0688-tanda/f9-categorias-review-8fc268e0/cotejo.json`. [Handoff del candidato](task_1451078687b0.md)
- [x] Integradas ambas bajas en merge local limpio `8f4902bf3d221bf38484fa934ce9c9ac0fb5a572`. Al medir ese merge, el scanner canónico registró **94 incrementos residuales, 92 firmas en 25 rutas, 0 créditos y 2 obligaciones pendientes**. Quedaron PASÓ el índice de 697 specs, la cápsula de 29 políticas y `diff --check`. Recibo `continuacion-0688-tanda/f9-categorias-review-8fc268e0/inventario-8f4902bf.json`, SHA-256 `ffcba72c1c88b684640430a228eff2dd49cc3ceed4c6147ca43ca9066db646ff`.
- [x] Fila 41 aprobada por Dirección en `990dd56b46ae25e1a10f9c1381dc12426cc62cd3`, entrega `task_aebb80c3de7e` / `ctx_4fb6f19bce80`. El cotejo independiente verificó 43 huellas, 76 inputs por variante, 186 pares, 216 controles visibles sensibles, 72 hidden separados y 24 casos por cada control de bloqueo nativo, espera y recuperación. Los bytes del candidato solo retiran la regla de `max-width:100%` y conservan las dos bajas anteriores. El banco dobla la acción de guardado y no acredita picker nativo. [Handoff](task_aebb80c3de7e.md)
- [x] Retirada integrada por merge local limpio `679aaa6802c559d3f5ee6cb960b125d6d427b42a`. Scanner canónico **93 incrementos residuales, 91 firmas en 25 rutas, 0 créditos y 2 obligaciones pendientes**. Índice de 697 specs, cápsula de 29 políticas y `diff --check` pasaron. Recibos en `continuacion-0688-tanda/f9-fila41-review-990dd56b/`, inventario `inventario-679aaa68.json`, SHA-256 `da74c078caf2ef7bffef6a3124743d6c4276bab7270d07de16ceaac9595369cf`.
- [x] Primer intento de revalidación `task_cdf318d94bdc` / `ctx_d9c453813d03` documentado como **FALLÓ por formato de entrada**. Dirección cotejó 13 huellas del expediente nuevo y 13 del paquete anterior. PowerShell convirtió las filas `[ruta, huella]` en objetos `value/Count`; la ejecución terminó antes de la guarda, sin saldo hipotético actual. Código de salida del primer launcher **NO DISPONIBLE**. El merge documental `bc2f2b9cd9c57228497b729b2305ea3d94296d14` preserva el fallo por identidad de producto. [Handoff del primer intento](task_cdf318d94bdc.md)
- [x] Reintento `task_2f5de69e7cf9` / `ctx_2283980eabaf` **parcial con exit 1**. Pasaron la guarda con 12 dependencias, las 11 fuentes históricas, 23 actuales, los dos cotejos de anclas y los negativos de fuente y ancla caducadas. En etapa 09 el arnés omitió `expectedDigest: null` en el control operativo y terminó antes de persistir el positivo. Merge documental `a1fde44fc3a5e580531c3f1ebb1495a67381525f`. [Handoff](task_2f5de69e7cf9.md)
- [x] Dirección reconstruyó el modelo externo a partir del catálogo sellado y los dos cotejos de anclas. El contraste de cierre confirmó **56 créditos de prueba, 37 residuales individuales y 2 obligaciones en PASO de prueba**. Se mantiene la suspensión de Tracking 39 y 48 por falta de revalidación funcional. Pasaron el control operativo explícito sin autoridad **93/0/2** y el negativo `AUTORIDAD_DIGEST`. El primer launcher de Dirección se detuvo antes de probar el catálogo por confundir la huella del archivo completo con la del tramo del protocolo. Ese recibo se conserva en `continuacion-0688-tanda/f9-catalogo-cierre-679aaa68/`. El cierre corregido salió 0 y guardó cada resultado por separado en `continuacion-0688-tanda/f9-catalogo-cierre-validado-679aaa68/`, sello SHA-256 `85bb4b27acc0d65799933c74ffa355cfa64f29f754f10b4200d7cc9626147de1`. Autoridad operativa nula.
- [x] Dictamen externo de Sidebar completado en `task_3aab12130971` / `ctx_77989ef2b0e5`. Dirección cotejó ocho objetos Git y 17 anclas únicas con el inventario. Hay siete sitios reidentificados por contexto, siete altas CSS y tres sitios previos. Las siete firmas anteriores existen en el baseline congelado, pero el flujo actual de sus siete destinos JSX tiene `TypeAliasDeclaration previo` y el conciliador exige ausencia de flujo sin modelar. La continuidad léxica tampoco acredita la nueva rama móvil. Se conservan los 17 sin crédito ni cambio de catálogo. Recibo `continuacion-0688-tanda/f9-sidebar-revision-director-679aaa68/cotejo.json`.
- [x] El primer contraste de `min-height: 0` en `.mobilePanel nav`, `task_166bbf5f1dff` / `ctx_8e3ef2346a34`, se incorpora por merge documental `09b156c2be4d97330ff9d3e0605b7e8702776441`. Dirección cotejó 19 huellas, 24 pares, 20 pares con scroll natural y ocho controles artificiales restaurados. Cero diferencias usadas en ese alcance. Se conserva CSS por tres brechas: caso sin scroll, recompilación actual de globals y recepción/clip de los dos botones de cierre. La enumeración anterior de cierres mezcla también botones de navegación. [Handoff](task_166bbf5f1dff.md)
- [x] Seguimiento `task_944eef90d7e4` / `ctx_454f5287a6c5` aprobado en `594bce7d5903e288ea7c0e2093d1c9c714a3917e`. Dirección cotejó 41 huellas, 4054 entradas del archive, el CSS exacto, cuatro pares y 32 clics automatizados de cierre. Marketing ejercita el caso sin scroll. Los otros casos verifican extremo, alcance por Tab y cruce a escritorio. Los estilos globales actuales añaden dos reglas de carga que no tienen consumidores en estos hosts. Esbuild advierte sobre una utilidad generada, registrada fuera del cambio focal. El plugin derivado sigue obsoleto y el validador de componentes del repo pasó con el proveedor. [Handoff](task_944eef90d7e4.md)
- [x] Baja exclusiva `50ccdc7952844850c7aac776` integrada en merge limpio `b4dbce3d4c836d4461ec16a2381b7bac88275de4`. Queda intacto `overscroll-behavior: contain`. Docs, cápsula y diff pasaron. En el merge, scanner operativo **92/0/2** y catálogo de prueba sin cambios de cuerpo o digest **56 créditos / 36 residuales**, dos obligaciones en PASO de prueba. Se verificó que el único residual de prueba retirado es el del nav. Recibos `continuacion-0688-tanda/f9-nav-revision-director-594bce7d/operativo-b4dbce3d.json` y `catalogo-prueba-b4dbce3d.json`, SHA-256 `dd7c2e4a0437e94eaf555203903506d2971f884fe27c6fd2923733be8a1550f2` y `08dee428f1ae520873cd46352a4e1dd17acd61c79fc76b5433a5a68d3ce965a2`. Autoridad operativa nula.
- [x] Testigos Tracking 39 y 48 revalidados en `task_74ffb61d4cbc` / `ctx_b4bc2ef33a40` sobre `b4dbce3d`. Dirección cotejó 28 huellas, 76 blobs, 12 páginas y 14 restauraciones. En Plan, omitir el mínimo del fieldset ensanchó la caja de 186 a 189 px a 320 y de 202,578125 a 207,5 px a 901. En Datos1280, omitir 65ch amplió la ayuda real de 468 a 513,484375 px y pasó de dos líneas a una. Datos600/601 y las ayudas probadas de Plan no discriminaron. Banco offline con acciones simuladas y sin prueba de comprensión.
- [x] Recuperadas solo esas dos cuotas en el catálogo externo, con huellas de testigos del corte actual. El conciliador confirmó **58 créditos de prueba / 34 residuales**, dos obligaciones en PASO de prueba y el rechazo `AUTORIDAD_DIGEST` de la huella anterior. Operativo **92/0/2** con autoridad nula y producto idéntico. Recibo en `continuacion-0688-tanda/f9-tracking-testigos-revision-b4dbce3d/resultado.json`, sello SHA-256 `95e6a4c0e5fff15ac631e7fbdd93df3f444fa2ba92a06eb4bd54d6ed07091fe5`.
- [x] `task_40f4b539ed13` / `ctx_bfbab20f4c00` se incorpora por merge documental `cb91fba8c902b87387023af1c16c5f59e95525a5`. Se cotejaron 39 huellas, dos intentos preservados y tres módulos compilados. El banco se detuvo en el control de padding de la base; los candidatos no se observaron. Producto intacto. [Handoff](task_40f4b539ed13.md)
- [x] Los diagnósticos focales de Dirección reprodujeron `20px` en el mismo nodo y `0px` computado de inmediato y al primer frame. Con prioridad explícita Chromium informó transiciones activas en los cuatro lados de padding y margin. El bloque global de movimiento reducido aplica duración `0.01ms` al diálogo. La muestra inicial del control estaba afectada por la transición. No se modificaron fuentes y ambos navegadores de diagnóstico cerraron. Recibo en `continuacion-0688-tanda/f9-dialogo-diagnostico-prioridad-6e9bb580/diagnostico.json`, SHA-256 `6fe80bba63f3e4e724e24428f0fe77179bbd29da24363595b76de77e04908ea8`.
- [x] Recuperación `task_61503c284df4` / `ctx_3eeef5ab77c7` aprobada en `297ffeaaca31a85aadbd77809b68d8ab35a8834e`. Dirección cotejó 58 huellas nuevas, 39 históricas, 4054 insumos de globals, 304 verificaciones de entradas y los bytes de las cuatro variantes. Cada control usó 20 px, desplazó la caja y restauró exactamente el estado. Los tres candidatos guardan paridad en cuatro pares cada uno y 64 cierres automatizados sumando la base. La cascada CDP atribuye los valores cero al reset global. [Handoff](task_61503c284df4.md)
- [x] Bajas exclusivas `ea0ed0848fbec8c6e5b97716` y `9f26eaaddca45600d6a081cd` integradas en merge local `66273b927727f46043b651d83243fe0b772caa73`. Docs, cápsula y diff pasaron. Operativo **90/0/2** y catálogo externo con el mismo digest **58 créditos de prueba / 32 residuales**, dos obligaciones en PASO de prueba. El primer cotejo salió 1 por exigir el mismo orden de filas del inventario archivado. La comparación corregida por clave confirmó dos bajas y ningún otro cambio de inventario o catálogo. Recibos `continuacion-0688-tanda/f9-resets-revision-director-297ffeaac/operativo-66273b92.json` y `catalogo-prueba-66273b92.json`, SHA-256 `fc0cdaf8f60986443e20dfe52f5e7b795da827ae02ba20e3467a5cb34b7acf13` y `cab77442dd58612ffcee25998d641375bb5627609b7554f0a3ec08e72a029665`.
- [ ] Contraste de `max-width: 100vw` asignado en `task_25af4dc91b25` / `ctx_ef5732f7d578`. Se verificará el efecto del máximo nativo del diálogo en el borde de 320 px. El literal permanece. Zoom nativo, lector de pantalla, toque físico y verify integral pendientes.

## FUERA DE ALCANCE DETECTADO

El foco cae en `BODY` tras seleccionar una opción de CityPicker, comportamiento observado tanto en la base como en el candidato. La activación del catálogo operativo, CI remoto, publicación y producción conservan sus propios pasos.

## HANDOFF AL DIRECTOR

Candidato parcial listo para incorporar las siguientes entregas revisadas en este worktree. Guard y claim adquiridos antes de componer. Liberar el claim después de cerrar el registro local y volver a reclamarlo para la próxima escritura.
