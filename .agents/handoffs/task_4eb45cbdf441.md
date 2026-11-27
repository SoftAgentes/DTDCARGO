# SDD-0688 F9 · corrección del desacople de huella/aplicación del alias

## OBJETIVO ORIGINAL

Task `task_4eb45cbdf441`, dispatch `ctx_0da84887bffe`; Worker `d2e54bee-4faa-46c7-9de7-7cb9898f8026`, Director `14b98827-b1e5-41f3-aee0-c72c837f96fc`. Worktree `f9-scanner-tipo-local-0688`, rama `SoftAgentes/f9-scanner-tipo-local-0688`, inicio exacto `844c3d4965a1479be028f0122f26c82dbe0f483d`, árbol limpio, guard y claim propio. Sin subagentes.

Atender únicamente CHANGES_REQUESTED del sellado de la llamada al predicado. Allowlist: scanner, archivo Node de tests, contrato focal `higiene-f9.md` y este handoff. Producto, baseline, fixture versionado, locks, workflows, digest operativo, protocolo y demás reglas permanecen intactos. Expediente nuevo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_4eb45cbdf441/`.

## COMPLETADO

**Desacople concreto corregido y contraste íntegro comprobado.** Se mueve `guardasPrevias` intacta antes del delimitador, junto a `aliasTipoLocalPrevio`. Su punto de llamada ahora queda en el tramo sellado. `resultado.json.movement` compara por AST el texto completo de ambas funciones y, al retirar el bloque movido de las dos fuentes, exige igualdad exacta del resto. No hay cambio semántico de guardas ni ampliación de efectos/eligibilidad respecto al candidato844c3d49.

El nuevo test versionado `unidad F9: quitar la aplicación del alias cambia la huella sellada` retira el texto único de la llamada en memoria y exige huella distinta, sin posiciones de línea ni otro archivo mutante. El contraste externo usa **una única copia alterada** para ejecutar la regresión exacta de Dirección. Los casos previos se ejecutaron juntos con el nuevo test, todos en el SHA de código final.

### Cobertura y límite de la huella

Quedan cubiertos el helper, su aplicación dentro de `guardasPrevias` y el cuerpo intacto de esa función. No se amplía la huella globalmente al archivo completo ni se introduce versión manual. `preparacion`, `salidaGarantizada`, descriptor/validación posterior y sus puntos de llamada externos conservan el alcance de sellado previo. El control acredita la mutación específica archivada; no afirma cubrir toda mutación posible fuera del tramo.

El scanner sigue sin modelar efectos de React. Los probes de alias de valor, hook, mutación y condicional solos conservan unsupported vacío; junto al tipo, el rechazo anterior de b15bf414 era sólo el tipo y desaparece en el candidato. Eso sigue siendo nueva elegibilidad **sintáctica**, no equivalencia semántica ni permiso de traslado. Runtime de Sidebar, nueve residuales y dos obligaciones operativas permanecen pendientes.

### Custodia

- Se verificaron las33 huellas de task_5d0cc96b83b6 y las27 del diagnóstico task_30a9e7939d43, sin alterar esos expedientes.
- El contraste previo `continuacion-0688-tanda/f9-scanner-review-844c3d49/` se conserva. Sus cuatro archivos se cotejan por hash; candidato archivado igual a Git844c3d49 y mutante igual a esos bytes menos la llamada única. Su igualdad histórica de huellas10e8ec2d… queda registrada en `resultado.json.review`, no se sobrescribe.
- Proveedor existente `rebrand-qa-gate-reparado` sólo lectura; tres locks iguales `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`. Baseline y fixture comparados por bytes con b15bf414, hashes en resultado/cierre. Sin instalación, navegador, servidor o servicios.
- Una junction temporal propia al proveedor se retira al cerrar. El worktree anterior de Sidebar permanece limpio y de sólo lectura.

### Contraste exacto nuevo

Mismo probe y nombre de archivo de Dirección: `function C(){\ntype Unit={x:number};\nreturn <button style={{width:32}}/>\n}`, `app/studio/__f9_alias_probe__.tsx`. En la única copia externa `sin-efecto-del-alias.mjs` se quita exclusivamente `if (aliasTipoLocalPrevio(statement)) continue;` con su espacio/salto exactos, una ocurrencia. No cambia producto.

| Resultado | Candidato | Mutante |
|---|---|---|
|Firma del probe|a627d803f22a70a8c8ca98a5|misma|
|unsupported|vacío|TypeAliasDeclaration previo|
|Huella cruda|891001907e28791cf294799e6f7b657d6d27a9e162de7fe7ae30a4037f5d081a|c92cd6a206d265b9f6bf9b58407d2f758c61cd3d4c96da056a72ebe9db35e283|
|Catálogo ligado al candidato, digest correcto|pasa como prueba|SCANNER_HUELLA f9-sitios-v2|

`contraste.json` contiene coordenadas de identidad, probe, bytes omitidos, huellas, hash de la copia y rechazo. El catálogo suministrado al mutante es la nueva copia ligada a la huella candidata, con su digest correcto; el rechazo no se obtiene mediante un digest falso.

### Tanda íntegra y saldos

**SHA de código probado: `e5ba0458be1b7bfbae5814c57069cee33252204b`.** Commit de scanner/tests/contrato antes de iniciar la tanda. No hay modificaciones posteriores en esas tres rutas. La entrega agrega únicamente este handoff en un commit documental; `cierre.json` compara las tres rutas del SHA probado con el SHA documental final por bytes/blob.

Preflight inmediato `preflight.json` exige cero otros bancos antes del Node focal. **23 tests,23 PASÓ,0 FALLÓ,0 SKIP**, en una única ejecución íntegra de `unidad F9:` del código final. Negativos previos de if/for/try, alias en guarda, enum/namespace/clase, modificadores/decoradores/sintaxis inválida, callback arbitrario, guarda cambiada y anclas permutadas siguen pasando. No se repite una selección parcial ni se reutiliza el21+1 del encargo anterior como esta aceptación.

`nueve-sitios.json`: comparación b15bf414/candidato exige igualdad profunda de todos los campos salvo `owner.unsupported`, que cambia sólo de `['TypeAliasDeclaration previo']` a `[]`. Firmas, owner restante, ramas, fragmentos y anclas idénticos. Emisión de Unit con/sin alias en memoria sigue idéntica. No se mueve Unit en producto.

Inventario canónico base/candidato por clave: **7.639 filas idénticas**, incluidos valores/cantidades; operativo completo profundamente idéntico, **91 residuales/0 créditos/2 pendientes**. Los hashes de baseline/fixture permanecen exactos y la comparación Git de cierre cubre producto, locks y workflows sin diff.

### Catálogos externos, sin autoridad

- Histórico `d22fcb333192caed985bb14efe5345f7b61700e49890807428cb721c5a88eff1`, con su identidad correcta: candidato rechaza `SCANNER_HUELLA`.
- Copia previa `04d2742ed166119a04706e74a158df75cec59b0fa1ecf09ddd3b7461d774d862`, con identidad correcta: candidato rechaza `SCANNER_HUELLA`.
- Nueva copia sólo cambia `reviewed.scannerSha256` (sustitución única64 caracteres y cotejo inverso del objeto). Digest canónico de prueba **`8c4d837d4a33117f709276916b5eecf017fd6189fad25e9d667f8ca0e30058b0`**; conserva **62 créditos de prueba/29 residuales/2 PASO**, resultado completo y las29 claves exactas iguales al catálogo histórico.
- Usar el digest anterior d22 en la nueva copia falla `AUTORIDAD_DIGEST`. El mutante con esta copia y el digest nuevo correcto falla `SCANNER_HUELLA`.

No se agregan sitios, cuotas, traslados o evidencia al catálogo. Ninguna copia se publica, autoriza o activa; manifiesto versionado y digest operativo intactos. Los nueve residuales de Sidebar permanecen en las29 claves.

## VALIDACIÓN

- **PASÓ:** una tanda íntegra23 tests en SHA de código final,22 probes comparativos y nueve sitios; negativo nuevo y contraste exacto externo discriminan.
- **PASÓ:** identidad del movimiento de función; inventario/operativo/catálogos y rechazos con identidades correctas; custodias anteriores preservadas.
- **PASÓ:** sintaxis Node scanner/tests; ESLint focal sin avisos; docs:check; governance:check, cápsula vigente29 políticas; diff/allowlist y `git diff --check`.
- **NO APLICA:** typecheck de aplicación para scripts JS (`allowJs:false`); no se afirma typecheck semántico del scanner o producto. AST/emisión y sintaxis están comprobados.
- **PASÓ:** cierre registra SHA probado y documental, mismos bytes de código, árbol limpio, claim liberado, junction retirada y cero procesos/puertos propios.
- **NO EJECUTADO:** verify global, navegador/runtime, instalación, servicios/DB/auth/SSR, CI, PR/push/main/publicación. Sin cambio de plugin o autoridad.

Paquete: `prepare-bank.mjs` coteja33 huellas y adapta el instrumento previo; `bank.mjs` ejecuta las pruebas y controles; `resultado.json`, `contraste.json`, inventarios/operativo, nueve sitios/probes, copias/resultados de catálogo y logs permiten reproducir. Se corrigió antes de iniciar el banco un escape de newline al generar el driver (Node --check); no fue una corrida de tests ni cambio de código candidato. Reproducción futura en carpeta externa nueva con los históricos y proveedor, desde checkout exacto del SHA probado usando `bank.mjs --sha=<SHA probado>`; no se ejecutó otra tanda en esta entrega.

## COMMITS

Código probado: `e5ba0458be1b7bfbae5814c57069cee33252204b`. Commit documental posterior sólo de este handoff; SHA final en `cierre.json` y worker_done. Sin merge o aprobación implícita.

## PR / BRANCH

`SoftAgentes/f9-scanner-tipo-local-0688`; sin PR/push/main/publicación.

## PENDIENTES DE ESTA TAREA

Nueva revisión independiente de Dirección de este SHA y del control archivado. Integración posterior no autorizada en este encargo. Sin pendientes de ejecución focal; runtime/adopción de nueve sitios y dos obligaciones operativas siguen abiertos.

## FUERA DE ALCANCE DETECTADO

No se amplía el modelo de efectos ni el sellado global. La nueva igualdad de saldos de prueba no confiere autoridad productiva. No se reclama equivalencia de ramas de React ni cobertura móvil de Sidebar.

## HANDOFF AL DIRECTOR

Verificar `contraste.json`,23 tests y `cierre.json`; los históricos permanecen intactos. La mutación exacta ahora cambia la huella y rechaza el catálogo candidato. Código y evidencia listos para revisión, sin integración, crédito nuevo o cierre de obligaciones. Ventana serial devuelta con cierre físico comprobado y claim liberado.
