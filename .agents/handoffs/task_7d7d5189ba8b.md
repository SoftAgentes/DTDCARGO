# SDD-0688 · Copiar contenedor a 320

## OBJETIVO ORIGINAL
Investigar intercepción desde base7b633fbe86fb13fca4eabbc9a1c12e345f1de4c4 y reparar solo presentación de cabecera si se confirma. Task task_7d7d5189ba8b, dispatch ctx_2e08badc58d3, owner b1221e82-ab91-4273-9f4e-930a03fe19bd, rama SoftAgentes/f9-embarques-recepcion-copiar-0688, worktree homónimo. Guard y claim antes de editar. Sin instalaciones, servicios, DB, verify integral, push, PR o publicación.

## COMPLETADO
Solo CSS local: apilado inicial ≤640 y franja del monto con wrap y padding tokens. Ninguna interacción JS cambia. Evidencia externa %LOCALAPPDATA%/DTD-rebrand-evidencia/task_7d7d5189ba8b: build.mjs, entry.tsx, css.mjs, run.mjs, candidate-run.mjs, controls.mjs, independence.mjs, selection.mjs, inputs.json y JSON/PNG. El directorio base-build archivado contiene el CSS candidato. Dirección recompiló la base desde Git y repitió el contraste en un expediente separado. Dependencias por junction del proveedor rebrand-qa-gate-reparado con hash de lock idéntico, sin env. Preflight:8GB libres aproximados; banco headless offline; páginas bloquean peticiones no file. No se levantó servidor.

La Page y Layout se importan completos; rbac-guard y rbac son reales, createClient/auth/filas y servicios se doblan explícitamente. listShipments se sustituye individualmente conservando helpers puros; los otros módulos doblados constan en inputs.json. Los fallos iniciales por dobles incompletos contarAdjuntos/rpc fueron corregidos antes de aceptar muestras. No se acredita SSR/hidratación Next ni RLS real. Normalizador real aplicado a `cosu 123 4567`: COSU1234567, types.ts:350 y validators.test.ts:178. Entrada ConsolidationDrawer no impone maxLength; validateConsolidationInput y updateContainerNo normalizan sin tope observado. No se usó cadena larga ni se infirió validez ISO/longitud universal de esa ausencia.

## DIAGNÓSTICO Y VALIDACIÓN
base.json:20 muestras dos roles × cinco anchos × ratón/touch; admin a 320 entrega al span total-sin-facturar, cero calls; las otras 18 muestras, incluidas las de operations a 320 px, entregan el evento a Copiar. candidato.json:20/20 primer centro recibe Copiar, una llamada COSU1234567; cada rechazo abre manual y reintento deja dos llamadas exactas. Registra botón/heading/expander/monto/topbar, viewport/scroll, elementFromPoint y click isTrusted. Ningún force/Enter/handler para juzgar puntero. El expansor ya inicia abierto: se compara estado true/true al copiar. seleccion.json adicional: foco real del input y rango completo0..11, valor exacto y reintento por puntero; no se adjudica selección automática antes de enfocar.

controles.json:16 contrastes reversibles de row/column × monto presente/oculto × sticky/static × scroll normal/forzado. En row y monto presente falla aun con barra static; ocultar monto resuelve en posición normal. En column funciona con monto presente. Forzar scroll hasta y5 debajo de barra intercepta con ambas direcciones y sin monto; static lo elimina. Son controles diagnósticos, no cambios entregados. La barra ahora dice Embarques por pathname correcto; el rótulo Tracking anterior era del adaptador. Sigue verificable la obstrucción por barra con ese desplazamiento; no se atribuye todo al monto.

independencia.json: éxito directo sin manual, monto muestra valor ficticio y expansor true→false por clic propio; calls permanece una. Tab registra monto/Copiar/expansor y focus-visible por separado. Capturas revisadas visualmente; la franja monetaria se hizo envolver para conservar lectura al apilar. selección manual usa focus(), nunca reemplaza el ensayo de puntero. Recibos previos de CopiarCodigo se conservan, fuente sin cambios; no se extrapola su presión larga a formato ordinario.

PASÓ: 25 tests/3 archivos existentes (copia-contenedor, cajas-monto, Page monto por rol), focal-comprobado.exit0. Primer intento con --minWorkers rechazado, conservado focal.log; segundo PowerShell mostró 25/25 pero wrapper1; corrida Node spawnSync confirma exit0 sin esa ambigüedad. Lint PASÓ con exit0; docs:check, governance:check, components:check y sdd:check PASARON; numeración conserva excepciones históricas. Builds esbuild/CSS actuales offline, no build Next. Verify integral NO EJECUTADO por instrucción. No se declara aceptación global ni del scroll oculto bajo barra.

## CONTABILIDAD
Scanner oficial residual92,90 firmas,0 créditos,2 pendientes. Scanner antes.json fue lanzado mientras ya estaba aplicado el cambio: NO representa inventario físico base; se conserva esa limitación. Se preservan el recibo de la tarea precedente y base exacta. despues.json conserva digest de ensayo da55e4259a1a2925326363e16a07713962aff62a3452bd155f7eb8eebc2390d1 y FUENTE_CADUCADA EmbarquesClient por cambio CSS. Catálogo no editado, ensayo70/22 en nueve archivos no promovido. Hashes externos sellan recibos al cierre.

## COMMITS / PR / BRANCH
Commit local selectivo en rama propia; SHA revisable y cierre físico en cierre.json externo. Sin push/PR/merge/deploy. No se borran rama ni worktree.

## PENDIENTES DE ESTA TAREA
Revisión del Director del candidato y límites. No se ejecutaron servicios reales ni navegador Next completo. No se probó contenedor extraordinario largo. La corrección focal no resuelve scroll que coloque controles bajo la topbar.

## FUERA DE ALCANCE DETECTADO
Posición pegajosa y scroll del shell: evidencia discriminante, reparación fuera de allowlist. Dos obligaciones F9 y resto de SDD siguen pendientes.

## HANDOFF AL DIRECTOR
Adenda y handoff propios; no modifica políticas, catálogo ni otros componentes. Gobernanza: cumplimiento VIS-01/VIS-02 por tokens y lectura separada, A11Y-01/BTN-01 por controles nativos/foco y ensayos de puntero; ERR-01 conserva fallback; CMP-01 no aplica a creación de componente. Riesgo R1 presentación, permisos/cálculos intactos. Conservar distinción reparación local, revisión, integración y publicación.
