# SDD-0688 ? Copiar contenedor a320

## OBJETIVO ORIGINAL
Investigar intercepci?n desde base7b633fbe86fb13fca4eabbc9a1c12e345f1de4c4 y reparar solo presentaci?n de cabecera si se confirma. Task task_7d7d5189ba8b, dispatch ctx_2e08badc58d3, owner b1221e82-ab91-4273-9f4e-930a03fe19bd, rama SoftAgentes/f9-embarques-recepcion-copiar-0688, worktree hom?nimo. Guard y claim antes de editar. Sin instalaciones, servicios, DB, verify integral, push, PR o publicaci?n.

## COMPLETADO
Solo CSS local: apilado inicial ?640 y franja del monto con wrap y padding tokens. Ninguna interacci?n JS cambia. Evidencia externa %LOCALAPPDATA%/DTD-rebrand-evidencia/task_7d7d5189ba8b: build.mjs, entry.tsx, css.mjs, run.mjs, candidate-run.mjs, controls.mjs, independence.mjs, selection.mjs, inputs.json y JSON/PNG. base-build reconstruye fuente exacta con git show sin alterar ?rbol. Dependencias por junction del proveedor rebrand-qa-gate-reparado con hash de lock id?ntico, sin env. Preflight:8GB libres aproximados; banco headless offline; p?ginas bloquean peticiones no file. No se levant? servidor.

La Page y Layout se importan completos; rbac-guard y rbac son reales, createClient/auth/filas y servicios se doblan expl?citamente. listShipments se sustituye individualmente conservando helpers puros; los otros m?dulos doblados constan en inputs.json. Los fallos iniciales por dobles incompletos contarAdjuntos/rpc fueron corregidos antes de aceptar muestras. No se acredita SSR/hidrataci?n Next ni RLS real. Normalizador real aplicado a `cosu 123 4567`: COSU1234567, types.ts:350 y validators.test.ts:178. Entrada ConsolidationDrawer no impone maxLength; validateConsolidationInput y updateContainerNo normalizan sin tope observado. No se us? cadena larga ni se infiri? validez ISO/longitud universal de esa ausencia.

## DIAGN?STICO Y VALIDACI?N
base.json:20 muestras dos roles ? cinco anchos ? rat?n/touch; admin320 entrega al span total-sin-facturar, cero calls; operations320 y otras18 entregan Copiar. candidato.json:20/20 primer centro recibe Copiar, una llamada COSU1234567; cada rechazo abre manual y reintento deja dos llamadas exactas. Registra bot?n/heading/expander/monto/topbar, viewport/scroll, elementFromPoint y click isTrusted. Ning?n force/Enter/handler para juzgar puntero. El expansor ya inicia abierto: se compara estado true/true al copiar. selecci?n.json adicional: foco real del input y rango completo0..11, valor exacto y reintento por puntero; no se adjudica selecci?n autom?tica antes de enfocar.

controles.json:16 contrastes reversibles de row/column ? monto presente/oculto ? sticky/static ? scroll normal/forzado. En row y monto presente falla aun con barra static; ocultar monto resuelve en posici?n normal. En column funciona con monto presente. Forzar scroll hasta y5 debajo de barra intercepta con ambas direcciones y sin monto; static lo elimina. Son controles diagn?sticos, no cambios entregados. La barra ahora dice Embarques por pathname correcto; el r?tulo Tracking anterior era del adaptador. Sigue verificable la obstrucci?n por barra con ese desplazamiento; no se atribuye todo al monto.

independencia.json: ?xito directo sin manual, monto muestra valor ficticio y expansor true?false por clic propio; calls permanece una. Tab registra monto/Copiar/expansor y focus-visible por separado. Capturas revisadas visualmente; la franja monetaria se hizo envolver para conservar lectura al apilar. selecci?n manual usa focus(), nunca reemplaza el ensayo de puntero. Recibos previos de CopiarCodigo se conservan, fuente sin cambios; no se extrapola su presi?n larga a formato ordinario.

PAS?:25 tests/3 archivos existentes (copia-contenedor, cajas-monto, Page monto por rol), focal-comprobado.exit0. Primer intento con --minWorkers rechazado, conservado focal.log; segundo PowerShell mostr?25/25 pero wrapper1; corrida Node spawnSync confirma exit0 sin esa ambig?edad. Lint PAS? con exit0; docs:check, governance:check, components:check y sdd:check PASARON; numeraci?n conserva excepciones hist?ricas. Builds esbuild/CSS actuales offline, no build Next. Verify integral NO EJECUTADO por instrucci?n. No se declara aceptaci?n global ni del scroll oculto bajo barra.

## CONTABILIDAD
Scanner oficial residual92,90 firmas,0 cr?ditos,2 pendientes. Scanner antes.json fue lanzado mientras ya estaba aplicado el cambio: NO representa inventario f?sico base; se conserva esa limitaci?n. Se preservan el recibo de la tarea precedente y base exacta. despues.json conserva digest de ensayo da55e4259a1a2925326363e16a07713962aff62a3452bd155f7eb8eebc2390d1 y FUENTE_CADUCADA EmbarquesClient por cambio CSS. Cat?logo no editado, ensayo70/22 en nueve archivos no promovido. Hashes externos sellan recibos al cierre.

## COMMITS / PR / BRANCH
Commit local selectivo en rama propia; SHA revisable y cierre f?sico en cierre.json externo. Sin push/PR/merge/deploy. No se borran rama ni worktree.

## PENDIENTES DE ESTA TAREA
Revisi?n del Director del candidato y l?mites. No se ejecutaron servicios reales ni navegador Next completo. No se prob? contenedor extraordinario largo. La correcci?n focal no resuelve scroll que coloque controles bajo la topbar.

## FUERA DE ALCANCE DETECTADO
Posici?n pegajosa y scroll del shell: evidencia discriminante, reparaci?n fuera de allowlist. Dos obligaciones F9 y resto de SDD siguen pendientes.

## HANDOFF AL DIRECTOR
Adenda y handoff propios; no modifica pol?ticas, cat?logo ni otros componentes. Gobernanza: cumplimiento VIS-01/VIS-02 por tokens y lectura separada, A11Y-01/BTN-01 por controles nativos/foco y ensayos de puntero; ERR-01 conserva fallback; CMP-01 no aplica a creaci?n de componente. Riesgo R1 presentaci?n, permisos/c?lculos intactos. Conservar distinci?n reparaci?n local, revisi?n, integraci?n y publicaci?n.
