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

- Shell táctil `task_2c45ab97a6cb`. Revisar la corrección y el resultado de persistencia. Recalcular las huellas F9 pertinentes sobre el conjunto.
- Factura y Ruta `task_dcbadbc6701a`. Banco preparado. Medición en espera del cierre confirmado del turno de Shell.
- Cerrar el catálogo y las dos obligaciones sobre el candidato revisado. Resolver los residuales e iniciar la verificación completa de la composición cuando el candidato esté listo.

## FUERA DE ALCANCE DETECTADO

Activación del catálogo operativo, CI remoto, publicación y producción conservan sus propios pasos.

## HANDOFF AL DIRECTOR

Candidato parcial listo para incorporar las siguientes entregas revisadas en este worktree. Guard y claim adquiridos antes de componer. Liberar el claim después de cerrar el registro local y volver a reclamarlo para la próxima escritura.
