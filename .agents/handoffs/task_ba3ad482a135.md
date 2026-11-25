# Composición Git · CN/Despacho, Proveedores y Club

Task `task_ba3ad482a135`, dispatch `ctx_f0b236d7bfb3`; owner/sesión `68b503fc-b665-4998-a912-18a4e22931c7`.
Hijo Orca `rebrand-0688-componer-cn-proveedores-club`, rama `SoftAgentes/rebrand-0688-componer-cn-proveedores-club`; base exacta `b9fde4cb14a18ced9343fee9547966bb32c7b681`. Setup skip, raíz/rama/estado inicial limpios y guard/claim propios comprobados.

## OBJETIVO ORIGINAL Y ALCANCE

Integrar solo las tres cabezas indicadas por Dirección mediante merges normales, conservar los apéndices y blobs aprobados y dejar inventario/procedencia para una ventana de validación posterior. Solo Git y lectura: sin instalar, correr suites, tipos, verify, browser, SQL o servicios. No se promueven otras ramas, piezas canónicas ni publicación; no se toma una reserva de cargas.

## MERGES Y RESOLUCIONES

| Orden | Cabeza fuente autorizada | Merge local |
|---|---|---|
| 1 · CN/Despacho | `74354c9c1dac1d6a81fc25ceefbfc6ce4d104ccd` | `c634df09de80c51d0318caf2680a1007361ec4e2` |
| 2 · Proveedores | `b98c9a2008f980dd01150be2bda331e6182e208e` | `629dab38ea58f6aeebbfd970d486426a22344c2f` |
| 3 · Club | `19c8b7e8258df8a607b5428fa0eb985ee038a52c` | `21bdf707a52023cd4e379a57a7dce8d4f63eb3ae` |

Cada merge tiene como primer padre la composición anterior y como segundo padre la cabeza exacta indicada. CN/Despacho incluye el ancestro `2bde405e322b020e7ca0c90719c94f77194e88d5`, comprobado por Git. Las tres cabezas son ancestros del resultado final; no cherry-picks ni trasplantes de otras ramas.

Los tres merges tuvieron exactamente un conflicto cada uno, todos aditivos en `docs/specs/0688-rebrand-simetria-pantallas/spec.md`. Se inspeccionaron los apéndices y se conservaron completos ambos lados, retirando solo marcadores y agregando separación de línea. Ningún conflicto funcional, ninguna edición manual de producto. Después de componer se verificó que las líneas completas de la spec de la base y de cada una de las tres fuentes siguen presentes como subsecuencia, conservando su orden y contenido. No se reescribieron apéndices históricos ni sus atribuciones.

## INVENTARIO Y COTEJO DE BLOBS

Dieciséis fuentes/pruebas importadas, todas idénticas por blob a su cabeza autorizada: diez de producto y seis de pruebas. El recibo externo conserva cada ruta, cabeza y blob completo; no se normalizó el contenido para compararlo.

| Módulo | Producto preservado | Pruebas preservadas |
|---|---|---|
| CN/Despacho, 74354c9c1 | `cn/_components/AlmacenCnClient.tsx`; `despacho/_components/CreateOdDrawer.tsx`, `DispatchClient.tsx`, `DispatchQueueTable.tsx` | `cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx`; `despacho/_components/__tests__/DispatchClient.seleccion.test.tsx` |
| Proveedores, b98c9a200 | `proveedores/actions.ts`; `proveedores/_components/SupplierDrawer.tsx` | `proveedores/_components/SupplierDrawer.borrador.test.tsx`; `SupplierDrawer.transporte.test.tsx` |
| Club, 19c8b7e82 | `club/_components/ClubClient.tsx`, `ClubEventDrawer.tsx`, `EventRegistrationDrawer.tsx`, `EventsView.tsx` | `club/_components/ClubClient.rastro.test.tsx`; `Eventos.rastro.test.tsx` |

Todas las rutas de la tabla son relativas a `app/studio/(app)/`. Los nueve handoffs importados de esos módulos también se conservan como archivos de sus fuentes. La base b9 mantiene sus reparaciones previas de ESM, pruebas de Embarques e inventarios; no se editaron al componer.

Contrato revisado de Avisos preservado exactamente frente a `50cb322f76497291a8127ea0c0799c6e0e42be55`:

- `app/studio/_components/__tests__/avisos-t4d-contract.test.ts`: blob `1e52d08a85b461abf913b406cf0d2252abfb459a`.
- `app/studio/_components/__tests__/avisos-contract.test.ts`: blob `0a758d9b43b284a8c252035dbe15cc898f323393`.

No se cambiaron sus mínimos, comentarios, allowlist ni expectativas para acomodar las nuevas fuentes. La conservación de blobs no equivale a volver a ejecutar el contrato en esta composición.

## EVIDENCIA ATRIBUIDA, SIN NUEVAS CORRIDAS

Dirección comunicó en el encargo que repitió:

- Contrato de Avisos de 50cb sobre sus 50 archivos: 79 Avisos y dos del cajón. La entrega task_2d83d76f75fe documenta la proyección de CreateOdDrawer sobre fuentes originales del contrato: control 2bde con 78/1 y violación del mínimo, corrección con 79/2. Se conserva el contrato original; no se acredita una nueva cuenta global sobre todos los cambios de esta composición.
- Transporte PostgREST de Proveedores con pérdida dentro y fuera del SDK, una fila simulada y bloqueo tras pérdida. Fuentes y pruebas preservadas desde b98c9a200; los dobles no autorizan acceso o mutaciones reales.
- SSR de Club: 24/24 frente al control anterior 21/24, con precedencia de miembro y reacción a datos nuevos. La fuente de esta composición coincide con 19c8b7e82.

Son comprobaciones de Dirección y recibos de los autores en sus versiones, no ejecuciones propias en 21bdf ni en la cabeza documental posterior. Se conservan los handoffs originales task_2d83d76f75fe, task_ff06b2b441e9 y task_7a216871eae1 y sus antecedentes para la trazabilidad. No se declaran cerrados los rojos del verify previo, aceptación global ni release.

## VALIDACIÓN DE ESTA TAREA

PASÓ: Git guard/ownership, padres y ascendencia, inventario de dieciséis blobs, contrato 50cb inalterado, conservación de las líneas de ambos apéndices en cada merge y `git diff --check`. Son cotejos estáticos de procedencia.

NO EJECUTADO aquí: suites Node/Vitest/SSR, tipos, lint/gates de producto, verify, build, navegador, SQL, servidor o servicios. No se creó junction node_modules ni se instaló nada. Ningún proceso de carga propio ni cesión de turno que reclamar.

Recibo durable: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_ba3ad482a135/procedencia.json`. Identifica base, tres fuentes, cabeza de merges, dieciséis rutas/blobs, contratos 50cb y conservación de SDD; el cierre añade cabeza documental limpia y hashes del recibo. El único cambio propio después de los merges es este handoff.

## PENDIENTES Y HANDOFF AL DIRECTOR

Composición Git terminada. Ventana de validación conjunta PENDIENTE: el Director decide la cabeza exacta y reserva recursos antes de cualquier tanda. Debe distinguir evidencia heredada, los rojos pendientes del acumulado y resultados nuevos que se midan sobre esa cabeza. Esta preparación no inicia pruebas, promueve otras ramas ni sustituye el verify del integrador.

Entrega local con árbol limpio y claim liberado. Sin push, PR, merge a main o publicación. No queda tarea de ejecución propia pendiente de este encargo; la validación posterior requiere asignación aparte.

## FUERA DE ALCANCE DETECTADO

El pull inicial ff-only de dtd-cerebro rechazó la divergencia preexistente; no se alteró su historia. Se leyeron índice y coordinación. No se divulgaron datos privados ni se convirtieron hallazgos en políticas.
