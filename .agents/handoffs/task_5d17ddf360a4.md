# task_5d17ddf360a4 · censo RBAC de la relectura de Tracking

## OBJETIVO ORIGINAL

Owner b56d38bb-b014-407d-9e63-d3922830fd68; dispatch ctx_90b3ecd6a3da. Hijo local rebrand-rbac-censo-lector, rama SoftAgentes/rebrand-rbac-censo-lector, base 322488230cd17e9a9c72e437b1a192ac2213c2df. Cerrar solo los dos rojos de censo introducidos por leerDatosEnvio, sin alterar producto ni permisos.

## ALCANCE Y ACEPTACIÓN

Allowlist exacta: lib/studio/rbac-actions-guard.test.ts; docs/specs/0688-rebrand-simetria-pantallas/spec.md; este handoff. Sin lock/config, listas EXCEPCIONES/DEUDA, guardas, lector ni su banco. Cambios propuestos: censo 89/61/28 a 90/61/29 y 506 a 507, título y procedencia escrita. Conservar aserciones por acción y listas, sin nuevas exclusiones.

Antes de editar: guard y claim adquiridos, base limpia; cotejo por identidad de los90archivos y prueba histórica con SHA256 validado, única alta tracking/[id]/datos-lectura-actions.ts::leerDatosEnvio. El reporte conservador reconoce moduleViewDenial y moduleEditGate antes del primer SELECT; firstWrite=null. Las64diferencias anteriores son de coordenadas, sin otras identidades añadidas/retiradas ni diferencias semánticas del reporte.

Lectura de cobertura existente:14casos del lector ejercitan datos mínimos, tres denegaciones, filas de otro tenant/eliminadas, membresía activa/privacidad CN/carga, contexto manipulado, errores y entrada malformada; el doble aplica filtros, copia filas y registra escrituras/RPC. Esto acredita el contrato del lector con dobles, no RLS ni acceso directo a PostgREST; el límite regional de base ya documentado en privacidad-cn.ts no se amplía ni se resuelve aquí. No se detectó un defecto nuevo del lector que exigiera producto fuera de allowlist.

## VALIDACIÓN PREPARADA

Una matriz serial, sin retries: baseline real RBAC+lector; candidato con esos mismos archivos; controles negativos externos que quiten la guarda de vista o el alta y deban ponerse rojos por la aserción pertinente. Fixtures construidos con fuentes versionadas, sin env ni servicios. Tipos/lint focales pertinentes con configuración vigente y dependencias frozen verificadas, caches propias. Sin suite global/verify/build/navegador/DB remota. Evidencia externa LOCALAPPDATA/DTD-rebrand-evidencia/task_5d17ddf360a4; resultados todavía pendientes al crear este handoff.

## COMMITS / PR / BRANCH

Commit selectivo pendiente. Sin push/PR/main/publicación. Revisión independiente y aceptación posterior pendientes; no release ni cierre SDD.

## PENDIENTES / FUERA DE ALCANCE DETECTADO

No reparar higiene, timeouts, flakies ni ledger/SQL/rebuild de la cabeza original. La evidencia roja original se conserva en task_b676da553ea6. Completar matriz, registrar SHA/blobs, cerrar procesos y liberar claim al concluir.

## COMPLETADO Y VALIDACIÓN

Censo corregido:90archivos (61exactos,29con prefijo) y507acciones. Comentarios de procedencia en ambos contadores; no cambian aserciones por acción, igualdad exacta, tamaño de listas ni EXCEPCIONES/DEUDA. Comparación AST del contrato: misma estructura, solo cuatro literales distintos (título89→90 y números89→90,28→29,506→507); inicializadores de las listas idénticos. Reporte fresco del lector: moduleViewDenial:28, moduleEditGate:29, primer acceso read user_tenants:32, firstWrite=null, gated=true; caso por acción aprobado.

Única matriz serial sin retries, con Vitest5.1.0 y configuración externa que importa la real, pool forks de1worker, caches distintas por fase y reporter JSON+default:

| Fase | RBAC | Lector | Resultado observado |
|---|---|---|---|
| Baseline322488230 |510/512, dos fallos de censo|14/14|524/526, exit1 esperado|
| Candidato |512/512|14/14|526/526, exit0|
| Negativo sin guarda de vista |512/512|12/14|524/526, exit1 en el caso positivo por ausencia de llamada a la guarda y en la denegación de vista|
| Negativo sin alta |509/511, dos fallos de censo|no ejecutado|509/511, exit1 por ambos contadores|

El negativo de guarda modifica por AST únicamente la expresión await moduleViewDenial a false en una copia externa. El analizador RBAC todavía reconoce moduleEditGate como protección suficiente de lectura; la cobertura específica de denegación de vista la aporta el banco real del lector, que sí queda rojo. No se atribuye ese control al censo. El negativo sin alta renombra el archivo copiado fuera del patrón del colector, sin importarlo en ese control: el resultado es89/61/28 y506, no un error de importación. Se comprueban títulos y denominadores, no solo exit distinto de0. Los negativos usan fuentes actuales versionadas de app/studio+lib y soporte, con datos ficticios, sin env ni servicios; no son modificaciones de producto.

Tipos focales: opciones del tsconfig real, dos raíces de test más declaraciones ambientales incluidas por el proyecto,650archivos transitivos,0diagnósticos; único override incremental=false para no escribir cache de compilación. No es typecheck global. Lint focal de los mismos dos archivos: exit0,0errores y0advertencias, config vigente intacta. git diff --check pasó. No se ejecutaron suites globales, verify, build, navegador ni DB. La prueba de tipos usa la implementación real de los imports, no stubs añadidos.

Dependencias propias: pnpm11.19.0, instalación offline/frozen/ignore-scripts exit0,0descargas; lock SHA256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D intacto. Node24.22.1, TypeScript6.0.3 y ESLint9.39.5. Los100enlaces de paquetes de los fixtures se retiraron al cerrar; caches externas propias, proveedor anterior intacto. No se copió ningún entorno.

## COMMITS Y EVIDENCIA POR SHA

Se ejecutó la matriz sobre el árbol candidato antes del commit; el recibo externo registra el SHA final y comprueba que el blob ejecutable confirmado es el mismo que se midió. El baseline es322488230cd17e9a9c72e437b1a192ac2213c2df, conservado intacto con su evidencia roja anterior. El commit final tiene como padre esa base y solo las tres rutas permitidas. La evidencia durable y sus huellas están en LOCALAPPDATA/DTD-rebrand-evidencia/task_5d17ddf360a4: pre-edicion.json, baseline/candidato/sin-guarda/sin-alta.json y logs, matriz-resultados.json, tipos.json, invariantes-candidato.json, fixtures.json y cierre de enlaces; el recibo final y SHA256 completan el cierre. No se cuentan repeticiones o mutantes como cobertura adicional.

## HANDOFF AL DIRECTOR / PENDIENTES

Reparación focal preparada para revisión independiente, sin aprobación de permisos nueva, integración ni release. Los rojos de higiene, timeouts, flakies y críticos sin medir del verify anterior permanecen en su recibo original y no se declaran solventados. Preservados producto, contrato de escritura/API, foco y manifiestos previos por identidad; no hay nueva evidencia de datos/autenticación/RLS reales. Impacto documental: adenda en SDD0688 y este handoff; sin nuevo ID ni cambio de estado global de SDD. Cerrar con claim liberado, procesos propios ausentes y Git limpio tras el commit selectivo.
