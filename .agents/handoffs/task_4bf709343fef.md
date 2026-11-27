# SDD-0688 F9 · Dictamen de geometría de Embarques 18–32

## OBJETIVO ORIGINAL

Dictaminar las quince instancias con evidencia existente sobre `0d7b2f006d557ead48c19ecfe138155b723c97fa`, separadas de los seis traslados. Task `task_4bf709343fef`, dispatch `ctx_25bccc7a0eb2`, sesión y owner `0febcc5b-eed2-4726-af1f-c68205e691a8`. Hijo propio `C:\Users\AKX generator\Desktop\Developer\Orca\DTDCARGO\f9-embarques-geometria-quince-0688`, rama `SoftAgentes/f9-embarques-geometria-quince-0688`. Guard y claim UUID adquiridos antes de escribir. Única escritura versionada: este handoff. Estado: diagnóstico y dictamen focal preparados para relectura; contraste incompleto.

## COMPLETADO

Se verificaron las huellas indexadas de los bancos `task_148aaae1f5b8`, `task_443f122cd256` y `task_391453d07f7e`, y las del recibo `f9-carga-relectura-director-30dc1051`. Se cotejaron todas las fuentes selladas del borrador vigente con la cabeza, scanner y baseline, y las doce dependencias en Git, índice y checkout. Se obtuvo `inventario(root)` canónico, conservando el orden interno del extractor. Las quince anclas y trazas actuales se conservan en el cotejo existente verificado; no se ejecutó su recálculo individual posterior al bloqueo descrito abajo. La continuidad de la fuente completa sellada permite utilizar esas anclas existentes en esta cabeza.

El dictamen por instancia usa `coverage-15.json`, `oracles-final.json`, `keyboard.json`, el dictamen independiente de copia manual `080fcdd8d`, la revisión de composición y `cotejo-sitios.json`. El registro externo `dictamen-15-existente.json` conserva firma, ordinal, selector medido, posiciones UTF-8, traza y oráculo por fila. Hay catorce firmas para quince sitios: los ordinales 1 y 2 de `5d450ff4fde4b32bda47d0ab` pertenecen respectivamente a Servicio y Estado. No son intercambiables.

| Fila | Firma / ordinal | Propietario y cotejo | Dictamen y oráculo pendiente |
|---|---|---|---|
|18|`34bcd88fc9bbb15b96aba512` / 1|Código de contenedor; minWidth 0; 124,305 px estrecho, 437,617 al forzar nowrap/min-content.|Parcial. El negativo combina propiedades; aislar minWidth manteniendo envoltura y restaurar en cabecera actual. La corrección de copia no demuestra causalidad de este mínimo.|
|19|`1c764325fff29af3fe1994da` / 1|Envoltorio GroupedTable; minWidth 0; forzar 2000 supera padre 1238 y se restaura.|Suficiente para propuesta focal del mínimo y contención del banco. No prueba omisión ni necesidad universal.|
|20|`df8f88ca72ad863848267e98` / 1|Mismo envoltorio; maxWidth 100 % observado.|Parcial. El control alteró minWidth; omitir solo el máximo, medir padre estrecho y restaurar.|
|21|`0434b0d47dad41871936e501` / 1|TableFrame A1; minWidth 0; 250→2000→250 aun ocultando overflow del body.|Suficiente para propuesta focal de contención local.|
|22|`c476d89ff3ef9456c5189642` / 1|Mismo marco; maxWidth 100 % observado.|Parcial. Omitir solo maxWidth y restaurar con scroll local y cuerpo estable.|
|23|`428388343736df868ca73fc2` / 1|Selección: col/th/td slot 1, 48 px.|Suficiente para propuesta de ancho/identidad dentro del contrato conjunto de columnas. No acredita tacto de la casilla.|
|24|`789dd8dc28b7cf1c4577bf76` / 1|Código: slot 2, 180 px; celda con texto largo, 156 px útiles; nowrap alcanza 382,915.|Suficiente para propuesta focal de ancho y reflujo; Tab llega al enlace y desplaza localmente. El negativo de nowrap no aísla causalidad de 180.|
|25|`eb95caec8d241708712139ec` / 1|Ruta: slot 3, 200 px; nowrap mantiene ancho y sube scrollWidth a 637.|Suficiente para propuesta focal dentro del contrato conjunto; no causalidad aislada del ancho.|
|26|`5d450ff4fde4b32bda47d0ab` / 1|Servicio: slot 4, 140 px, propietario svc.primary/sub.|Suficiente para propuesta focal; set completo de dos sitios obligatorio. El negativo duplica Estado conservando conteo y rechaza el propietario.|
|27|`5d450ff4fde4b32bda47d0ab` / 2|Estado: slot 5, 140 px, propietario de estado distinto de Servicio.|Suficiente para propuesta focal propia; comparte firma, no sitio ni cuota, con fila 26.|
|28|`7d5afb8e68ccd8924bc6ade7` / 1|Progreso: slot 6, 190 px, Rastrear.|Límite de producto. Tab permite verlo con scroll local en el banco; el recorte histórico del contorno al enfocar programáticamente conserva su alcance. Resolverlo o aceptar explícitamente ese límite antes de una cuota más amplia.|
|29|`6b437cb1ebdb73dc0ff70a6c` / 1|CBM: slot 7, 90 px, volumen.|Suficiente para propuesta focal del contrato conjunto de columnas.|
|30|`9c695f81cb1dedc606904336` / 1|Adjuntos: slot 8 cuando existe, 108 px, presente en cinco de nueve configuraciones.|Suficiente para propuesta focal solo en ramas con Adjuntos; ausencia opcional no es fallo ni cobertura de todas las ramas.|
|31|`95226ebdebfa003922daaf6e` / 1|Creado: slot 9 con Adjuntos, slot 8 sin ellos, 110 px; extremo visible tras scroll máximo.|Parcial. Falta llegada por flechas en DDP con marco enfocado, foco y documento estables. La lectura temprana DDP registra scrollLeft 0; fallback registra 40.|
|32|`9d2bea117c288aa71a47bf85` / 1|CSS de tabla width 100 %; 1234→1206 al usar 50 %→1234 restaurado.|Suficiente para propuesta focal de ocupación del marco, sin paridad histórica entre sesiones.|

Diez sitios tienen evidencia suficiente para una **propuesta focal**, cuatro quedan parciales y uno conserva límite de producto. Las nueve columnas se observan conjuntamente: eliminar col Servicio produce 8 col/9 th/9 td y duplicar Estado conserva dos valores 140 pero rompe identidad. Esto no transforma las quince filas en quince experimentos causales aislados. Los anchos declarados y los efectivos se distinguen: la celda de Código tiene 180 px y su contenido 156; el banco posterior mide tabla 1206 a 320 y 1209,60 a 1280. El marco posterior mide 251,20 y 1211,20. El control de width 100 % pertenece al banco histórico, con otro ancho efectivo.

Los seis traslados `traslado.07.01` a `traslado.12.01` permanecen separados, con sus testigos y cuotas previas. Ninguna firma geométrica sustituye una de esas seis. No se agregan excepciones por CityDrawer/BulkBar ni se alteran obligaciones. Las cuatro cuotas srOnly se mantienen indivisibles en el borrador de entrada. La copia de entrada y toda autoridad operativa quedan intactas.

Se conservan las 20 discrepancias de 144 aserciones del banco posterior: ocho de outline (1,6 px frente a 2), ocho de tabla de escritorio (1209,60 frente a 1208) y cuatro del expansor ordinario estrecho. No se atribuyen a la corrección local ni se usan como aprobación de paridad. El banco inicia algunos recorridos con foco programático; Tab y selección de copia no equivalen a navegación completa. Zoom, lector real, Next autenticado y aceptación global no están acreditados.

## VALIDACIÓN

Un único proceso Node offline, con código real archivado en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_4bf709343fef/contraste.mjs`. Se usó NODE_PATH de proceso hacia `rebrand-qa-gate-reparado/node_modules`, sin instalar ni enlazar dependencias. Los tres locks (candidato, proveedor e instalación) fueron cotejados antes del inventario y coinciden; sus hashes constan en `entradas-sha256.json`.

- PASÓ: integridad de bancos indexados, identidad del borrador LF vigente, scanner, baseline, fuentes selladas, doce dependencias y tres locks.
- PASÓ: inventario canónico, operativo 88 residuales / 0 créditos y borrador previo 42 créditos ficticios / 46 residuales en esta cabeza. Estos resultados se alcanzaron antes del fallo, pero el proceso no escribió `resultado.json`; son comprobaciones internas anteriores a la línea fallida, no un cierre positivo del contraste.
- FALLÓ: cotejo adicional de las 65 fuentes de copia manual. El lector aplicó `fuenteCanonica` a WOFF2 y produjo `TypeError: The encoded data was not valid for encoding utf-8` en `contraste.mjs:44`. `diagnostico.json`, `stderr.log`, `stdout.log` y `cierre.json` conservan el intento y exit 1. Es fallo del arnés externo de este despacho; no del producto ni una incompatibilidad demostrada del modelo.
- NO EJECUTADO por ese bloqueo: generación de la copia LF con diez cuotas nuevas, positivo del subconjunto y negativo por permuta de las anclas de Servicio/Estado con el mismo conteo. El código preparado conserva esos pasos posteriores, que no se ejecutaron. No se afirma 52/36 como resultado observado.
- NO EJECUTADO por alcance: navegador nuevo, instalación, servicios, verify, CI, DB, PR, push, main y publicación.

El oráculo mínimo de recuperación es corregir **solo el arnés externo** para cotejar WOFF2 por bytes Git crudos y reservar UTF-8 LF sin BOM para fuentes textuales; fijar los 65 hashes, revalidar el inventario canónico y luego completar positivo/operativo/permuta en una corrida expresamente retomada. Esa corrida debe construir el set completo para la firma repetida, una cuota por sitio, testigos por hash, rutas de evidencia en orden ordinal y conservar todas las cuotas, traslados, exclusiones y obligaciones previas. No se repitió el contraste por rutina ni se modificó el scanner para salvar el error.

## COMMITS

El commit que contiene este documento agrega únicamente el handoff propio; base `0d7b2f006d557ead48c19ecfe138155b723c97fa`. Los artefactos externos conservan el código realmente ejecutado, inventario, entradas y sus hashes, dictamen por sitio y cierre; `sha256.json` los indexa. Producto, baseline, catálogo, autoridad, tokens, spec y gates sin cambios.

## PR / BRANCH

Rama local propia indicada arriba. Sin PR ni push. Guard, diff y ownership se revalidan al cierre; liberación del claim posterior al commit comunicada por Orca.

## PENDIENTES DE ESTA TAREA

Relectura independiente del dictamen y recuperación del contraste según el oráculo anterior. Las diez propuestas geométricas no son cuotas admitidas ni aprobación del modelo. La identidad operativa sigue nula; el último escenario operativo cotejado conserva 88/0/2.

## FUERA DE ALCANCE DETECTADO

La actualización inicial de dtd-cerebro por `pull --ff-only` falló por divergencia; se consultó índice local y la página de medición. No se reconcilió esa historia ni se escribió conocimiento allí: el diagnóstico de arnés queda en este handoff, sin convertirlo en regla compartida. Impacto documental limitado al handoff propio.

## HANDOFF AL DIRECTOR

Revisar cada firma/ordinal de la tabla y el JSON externo antes de promover propuestas. El bloqueo no habilita completar los pasos omitidos por inferencia ni dar por aprobados nuevos créditos. Los parciales y límites requieren sus oráculos individuales y conservan los alcances históricos descritos.
