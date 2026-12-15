# SDD-0105 · Borrado de borradores con 0583

Fecha 2026-12-14. Sesión escritora `worker-conciliacion-0583-borradores`, rama `codex/conciliacion-0583-borradores`, worktree `DTD-worktrees/conciliacion-0583-borradores`, base exacta `9c6ff4e71145ed70e73783ee59e7c51f21267f9c`.

## OBJETIVO ORIGINAL

Conservar el borrado físico, la cascada y el evento auditable de borradores manuales en READ COMMITTED y REPEATABLE READ con 0583 instalada, preservando los vínculos bancarios y las guardas concurrentes. Alcance de 0583, pruebas de regresión y SDD-0105. Encargo de implementación y commit local en laboratorio con datos ficticios.

## COMPLETADO

La guarda de Diario conserva READ COMMITTED para las operaciones que ya lo requerían y admite el borrado físico de borradores manuales en REPEATABLE READ. El borrado consulta los vínculos visibles, incluidos los históricos. Si el vínculo histórico se confirmó fuera del snapshot, la FK de 0167 aborta con `40001` y preserva el movimiento. Se conservaron el orden i3→fila para ligar y las guardas de conciliación del resto del Diario.

Actualicé SDD-0105 y añadí una variante de R13 que instala las migraciones 0167 y 0583 en el PostgreSQL del fixture. Comprueba DELETE, cascada y auditoría D2 antes de revertir la transacción de prueba.

## VALIDACIÓN

- **FALLÓ según lo esperado** `python scripts/qa/conciliacion-integridad/replay_native.py --pg-root <distribución-17.12> --migration-ref 9c6ff4e7`. La 0583 original rechazó DELETE de borrador manual en REPEATABLE READ con `25000`.
- **PASÓ** el mismo replay desde el worktree corregido. Reconstruyó 541 archivos y 18 excepciones canónicas de ledger. Confirmó DELETE en ambos aislamientos, cascada, un evento D2, conservación de los vínculos históricos visibles o fuera del snapshot, y nueve esperas de las carreras de Diario, Cobros, Compras y cierre. SHA256 del SQL ensayado `163580a2df70fb2ce3cadf171f3cf5227f9476f5599b2a6fd1acc3ac80e5cb4b`. Los dos clústeres del replay se retiraron. Los recibos `rojo-9c6ff4e7.log` y `verde-worktree.log` quedaron en `DTD-verify-evidencia/conciliacion-0583-borradores` de LocalAppData.
- **PASÓ** el contrato 0497 completo en PostgreSQL 17.12 portátil, con el montaje local y transporte TCP de la adaptación a Windows. La variante `R13-repeatable-read-0583` devolvió un borrado, cero cabeceras, cero líneas y un evento D2. Pasaron también el cierre del fixture y la retirada del clúster. Adaptador y evidencia `probar-0497-portatil.py` y `contrato-0497-portatil.log` en el mismo directorio local.
- **PASÓ** numeración, índice documental, candado, símbolos pendientes con cero rojos y `git diff --check`.
- **NO EJECUTADO** `pnpm verify` completo en este worktree. El encargo se acotó a SQL y pruebas nativas. El cierre canónico de GitHub queda para la cabeza de la PR.

## COMMITS

Un commit local contiene la corrección, el fixture alojado, el replay y este documento.

## PR / BRANCH

Corrección local candidata para el borrador #898.

## PENDIENTES DE ESTA TAREA

Revisión independiente y CI de la nueva cabeza en la PR #898.

## FUERA DE ALCANCE DETECTADO

La política de reversión en entornos compartidos conserva su revisión previa.

## HANDOFF AL DIRECTOR

Incorporar el único commit a la cabeza del borrador cuando corresponda. El SQL de 0583 cambió respecto al borrador previo y la evidencia nueva se vincula por SHA256. La sesión libera el claim al terminar la escritura.
