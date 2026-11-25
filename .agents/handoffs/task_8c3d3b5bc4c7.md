# task_8c3d3b5bc4c7 — saldos de Conciliación y literal de Reportar pago

## OBJETIVO ORIGINAL

Hijo aislado desde `2dc010e08683de31a78f9cd2cecef619cf7b5dde`. Integrar por merges normales los cortes APPROVED `ee6ffbaba333c5f8259e016943630ffd0af0256b` (incluye743ea9206) y `2263bc52fa4efecb3a000d99c93bb6f97c08addb`, conservando apéndices/procedencia. Una sola tanda focal serial de sus recibos sobre SHA congelado después del carril Compras/Nómina. Sin navegador,verify global,DBreal,push ni publicación.

## COMPLETADO / PROCEDENCIA

Owner50114a64-b830-43fd-b352-02f14811a1c4. Hijo Orca `rebrand-qa-saldos-pago`, rama SoftAgentes/rebrand-qa-saldos-pago; claim/guard propios antes de escribir. No se encontró rama con ambos cortes y no estaban integrados en2dc. No cambios previos de producto/tests afectados entre las bases comunes y2dc.

- ee6ffbaba tiene base común918cc096f8bf52ceaac00ea49f42edf5e042cee6:6rutas incluyendo prueba de lectores de743 y dos componentes. Merge normal d8002b1125ba09cc0ae2e79b864bc779378a4d47, sin conflicto. La presentación de saldo conserva signo en detalle/lista/preview;diferencia absoluta y signos vecinos permanecen explícitos. No se modifica formatter compartido,acciones,CSV niDTO.
- 2263bc52f tiene base común0f8f5f1ec20e974cbe40a35e6400a7efa18dce05:6rutas. Merge normal45d6eec01325c3d2492daa4cbea17b796f22859b. Único conflicto de apéndices0687,ambos bloques completos preservados sin ours/theirs. Input de pago mantiene literal visible con text/inputMode decimal y ayuda asociada;validador compartido y camino de envío permanecen. No se ejecuta la acción real.

Diez blobs no-spec idénticos a las cabezas revisadas,incluido el banco CJS,pruebas y handoffs. Cero líneas añadidas de la spec ausentes en el cotejo UTF-8.18cabezas revisadas inventariadas comprobadas ancestrales. Las adendas nuevas se agregan a las existentes sin cerrar SDDglobal. Scope propio esperado desde2dc:11rutas de fuentes más este handoff. Original y bases/recibos anteriores intactos.

Inventario de firmas propio PASÓ: nuevos=[]/retirados=[],exit0. Baseline reconciliado en2dc,lib/shared/cifras.ts y formattercontable permanecen idénticos al padre. No nuevas bajas ni regeneración de firmas. Artefactos fuentes-dos.json,blobs-dos.json,ancestros18.json e inventario-firmas.json en evidencia externa de esta tarea.

## RELEVO Y DEPENDENCIAS

Director msg_41470db26376 fijó Compras ctx_5551fa2ef56c→Nómina ctx_2b98b4b278b7→integrador,con cesión directa del último. Se comunicó a ambos;Compras confirmó cierre147/147/lint/tipos,sin procesos y cesión aNómina,msg_9c71d4dbbf75. Nómina cerró físicamente311/311+21/21,l int/tipos y sin procesos/navegador/servidor;cesión directa msg_8688dac630a5. Ninguna permuta ni permiso inferido del tiempo. Solo después se preparó runtime.

Dependencias canónicas reutilizadas en lectura desde directorio real `rebrand-qa-nomina-portal/node_modules`,conjunction propia de este hijo. Se verificaron destino físico,lockidéntico yTS6.0.3/Vitest5.1.0/React19.3.1/Next16.4.6/Playwright1.65.1. No instalación duplicada,no envcopiado,ni instalación/regeneración/borrado por junction. LockSHA256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D.

## VALIDACIÓN — tanda fijada antes de medir

Después de este commit se fija target-final.txt;HEAD no se mueve durante la tanda. Un solo banco Vitest maxWorkers1/sin paralelismo de archivos,reporters default+JSON,cinco rutas exactas en focal-lista5.json/bloques-vitest.json:

- `app/studio/(app)/contabilidad/__tests__/lectura-consumidores-ve.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/conciliacion-abrir.test.tsx`
- `lib/studio/accounting/__tests__/bank-statement-types.test.ts`
- `lib/portal/__tests__/payment-report-literal-0687.test.tsx`
- `lib/portal/__tests__/payment-report-ui.test.tsx`

Denominadores recibidos:35saldos en3archivos y60pago en2archivos. Se deben confirmar propios,no sumarlos como cobertura nueva junto a sus recibos. Los tests ejecutan componentes/SSR/hidratación yvalidadores reales con acciones/carga simuladas;no DB,RPC,archivo de negocio ni clipboard delSO.

Checks adicionales acotados:docs/SDD/governance/diffcheck y sintaxis Node del banco CJS. No ejecutar modosbuild/serve/verify del banco de80recorridos porque navegador sigue conCosting y cola. Tampoco otras suites,tipos generales,buildNext ni verifyglobal. Si hay fallo,conservarlo sin repetir o debilitar aserciones.

Al escribir esta nota el focal aún NO EJECUTADO. Cierre posterior propio en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_8c3d3b5bc4c7/cierre.md` y recibo-final.json,contarget,exit,listas,JSON/log,HEAD/lockposteriores. Se conservan resultados externos para no mover el SHA medido.

## RECIBOS RECIBIDOS Y LÍMITES

Director revisó los deltas de producto/saldos,reprodujo10entradas de pago en2263exacto y cotejó80filas. Autor de pago registró60/60 y80recorridos(16antes+64después)+2recuperaciones inciertas en Chromium/WebKitheadless,acciones en memoria. No se repiten ni atribuyen como navegador propio del nuevo SHA. Autor de saldos35/35,tipos/lint y canon/CSVidénticos;743aporta lectores7/7/37posiciones recibidos,no una prueba visual global.

Pendientes:recibo de navegador del compuesto,noSafari/iOS/tecladovirtual o pegadoOS;aceptación humana deproposed,QA3trasF18,ledger externo,timeout600s ydecisión de futuroverifyglobal. Este corte repara presentación aprobada,no concilia negocio ni cambia el signo canónico de datos. Mantener separados los recibos previos368/116/427 y sus SHAs.

## COMMITS / HANDOFF AL DIRECTOR

Dos merges normales y este handoff propio. Padre2dc permanece intacto;sin push,PR,main,publicación,seed,migraciónreal niDBremota. Comunicar cierre físico y margen para el siguiente carril;no borrar dependencias/recursos ajenos. Se libera claim tras la escritura y se preserva el worktree para reproducción.