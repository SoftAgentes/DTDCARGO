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

- Actualizar el borrador externo sobre la composición actual. El cotejo de las 18 fuentes del borrador anterior y las 12 dependencias externas encontró un único blob distinto, `EmbarquesClient.tsx`. Revisar las seis asociaciones de traslado y sus doce conjuntos de origen y destino con el producto medido y la evidencia de la copia manual. Cualquier cambio de contexto o de testigo se documenta por sitio antes de proponer una nueva identidad.
- Cerrar el catálogo y las dos obligaciones sobre el candidato revisado. El recorte de 98 a 63 corresponde al contraste con autoridad ficticia del corte anterior. Resolver los residuales e iniciar la verificación completa de la composición cuando el candidato esté listo.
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

## FUERA DE ALCANCE DETECTADO

El foco cae en `BODY` tras seleccionar una opción de CityPicker, comportamiento observado tanto en la base como en el candidato. La activación del catálogo operativo, CI remoto, publicación y producción conservan sus propios pasos.

## HANDOFF AL DIRECTOR

Candidato parcial listo para incorporar las siguientes entregas revisadas en este worktree. Guard y claim adquiridos antes de componer. Liberar el claim después de cerrar el registro local y volver a reclamarlo para la próxima escritura.
