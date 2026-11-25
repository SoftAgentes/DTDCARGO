# Composición local CBM · Bitácora · Back

Owner 0b23abbb-4ed1-40a3-a097-9193205dcc0a; task_ec6978ab3f3b, dispatch ctx_74f29ae69ccb.
Hijo Orca composicion-cbm-bitacora-back; rama SoftAgentes/composicion-cbm-bitacora-back.

## OBJETIVO ORIGINAL

Reunir tres cabezas aprobadas por Dirección mediante merges normales desde dc2bacf5724fe75bffaa3732eb7d085a61d06f36. Solo Git y recibo de procedencia durante el verify ajeno; no modificar el candidato global, ejecutar suites/navegador ni publicar.

## COMPLETADO

| Origen aprobado | Merge propio | Procedencia |
|---|---|---|
| CBM 86b0069310fd9b335144f4db4656d3f74f88578b | e3beb55527a241b6afaf14fe0b6da6d10b711fc4 | Primer padre: base dc2bacf5724fe75bffaa3732eb7d085a61d06f36 |
| Bitácora 6dbfdfb834f3c8e23ef4a91394f036817261f969 | 6b375d10cae6d5f00ff856213153e7e560e45e06 | Primer padre: merge CBM |
| Back d04f4bfaa78c2b55e6787cb89de6199cc9169703 | ccd1eea9aa8adde7734d0ea81feee5aa1f9d4073 | Primer padre: merge Bitácora |

Los tres commits son merges de dos padres; sin squash, cherry-pick, rebase ni edición de implementación. Los dos primeros fueron automáticos. Back generó un único conflicto en el apéndice final de spec0686: se retiraron solo los marcadores y se concatenaron íntegros los bloques Bitácora y Back, conservando también el grupo CBM situado antes en la spec.

Inventario frente a la base: 16 archivos, 792 inserciones y 53 eliminaciones antes de este recibo; este handoff añade el archivo17. CBM aporta content.html/route.ts, banco/README y handoff; Bitácora aporta reports.ts/reports.test.ts y handoff; Back aporta BackSidebar.tsx, dashboard, login, back.css, layout y dos handoffs; la spec compartida reúne los tres apéndices. Lista exacta y blobs en el recibo externo.

## VALIDACIÓN

Comprobación exclusivamente Git: las tres cabezas son ancestros del resultado y cada una es segundo padre de su merge. Los **15 blobs no compartidos** coinciden exactamente con sus orígenes aprobados; el archivo compartido spec conserva completos los tres apéndices cotejados por texto. git diff --check sin errores ni marcadores pendientes. Ningún cambio manual a producto durante la composición.

La aprobación de Dirección y la evidencia de origen se conservan atribuidas: CBM con27 contrastes recalculados por Dirección; Bitácora con HTML regenerados/CSV/marca cotejados por Dirección; Back aprobado para CSS con límite de puntero nativo. No son pruebas ejecutadas en este hijo. Back conserva **puntero nativo NO VERIFICADO**; esta composición no lo convierte en interacción observada.

NO EJECUTADO: instalación, suites focales o generales, verify, tipos, build, navegador, servidor, endpoint o servicios. Durante el verify ajeno solo se realizaron operaciones Git y escritura/lectura del recibo. No se avanzó ni alteró la rama del candidato global.

Recibo externo: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_ec6978ab3f3b/procedencia.json` registra base, cabezas, padres de merges, nombres de archivo, OIDs originales/compuestos, apéndices y límites. `recibo-final.json` enlaza el SHA final, estado limpio y este documento.

## COMMITS

Tres merges normales y un commit documental propio. SHA exacto final en recibo y aviso al Director; el merge que contiene todo el producto aprobado es ccd1eea9aa8adde7734d0ea81feee5aa1f9d4073.

## PR / BRANCH

SoftAgentes/composicion-cbm-bitacora-back. Entrega local; sin push, PR, merge a main o despliegue. Se conservan los hijos de origen y sus ramas.

## PENDIENTES DE ESTA TAREA

Revisión/uso de la composición por Dirección; sin validación de producto nueva ni reemplazo del gate global. Cotejo editorial separado de la frase histórica descrita abajo; no se modifica en esta entrega.

## FUERA DE ALCANCE DETECTADO

En `app/admin/cbm-estudio/content.html:1167` permanece literalmente **«La elegida se pinta en wine.»**. Es texto histórico del estudio, conservado por contrato; la selección implementada en CSS ya usa tinta. La frase queda para cotejo editorial separado: no expresa una nueva aprobación de selección wine ni autoriza cambiar contenido durante esta composición.

Orca create devolvió runtime_timeout, pero la inspección posterior confirmó el worktree nuevo ya creado en la base y rama correctas, sin cambios previos; no se repitió la mutación ni se creó otro hijo. Runtime volvió a responder. Pull ff-only de dtd-cerebro rechazado por divergencia anterior; se preservó sin rebase/push.

## HANDOFF AL DIRECTOR

Esta rama reúne únicamente los tres orígenes aprobados más su recibo. Apéndices y blobs preservados, histórico señalado, árbol entregado limpio y claim liberado al terminar. No hay procesos de pruebas, navegador ni servidor propios de esta tarea. No se modificó producto para resolver el conflicto documental; no publicación ni acceso a negocio.
