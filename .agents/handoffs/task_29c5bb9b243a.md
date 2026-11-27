# SDD-0688 - Embarques, sitios 18, 20 y 22

## OBJETIVO ORIGINAL
Task task_29c5bb9b243a, dispatch ctx_2bd943290252, owner/sesion
184a8ce7-2763-4013-aa16-5edd5a34c35d. Hijo f9-embarques-tres-limites-0688,
rama SoftAgentes/f9-embarques-tres-limites-0688, base exacta
513e15573fb3a2c60455b2d899f4782e0d2a97ca. Guard y claim antes de editar.

## COMPLETADO
Retiro exclusivo de minWidth: 0 del span del numero del contenedor (18,
34bcd88fc9bbb15b96aba512). Se conservan overflowWrap:anywhere y envoltura.
Sitios 20 (df8f88ca72ad863848267e98) y 22 (c476d89ff3ef9456c5189642)
conservados con sus minimos y scroll. Referencias: [dictamen](task_4bf709343fef.md)
y [Geometria de Embarques y conciliacion de ocho sitios](sdd-0688-f9-composicion-continuacion.md#geometría-de-embarques-y-conciliación-de-ocho-sitios).
Se consulto dictamen-15.json del contraste sellado de prueba 183fd351.
El 50/38 externo conserva autoridad real nula; no fue modificado ni reanclado.

## VALIDACION
Banco externo reproducible en %LOCALAPPDATA%/DTD-rebrand-evidencia/task_29c5bb9b243a.
Reutiliza server.mjs de task_443f122cd256, generador y datos sinteticos de
task_148aaae1f5b8, consumidor actual, tokens y fuentes locales cargadas.
Fronteras Next/acciones/clipboard simuladas; CSP impide conexiones reales.
Preflight: 8447548 KiB libres de 32896324, sin procesos DTD navegador/verify
focales. Tres locks identicos en locks.json; proveedor rebrand-qa-gate-reparado
solo lectura. Sin instalar ni verify integral. Un banco Chromium local serial.

18 escenarios: 320/390/1280, DDP y fallback, numero largo/corto, copia manual
DDP. El contenido corto cambia solo el numero del contenedor en el DOM:
los otros datos siguen largos, y fallback corto/largo es una repeticion sin
sitio 18. No se afirma cobertura de dos datasets enteros distintos.
DDP alcanza 1 span, 3 GroupedTable y 5 marcos; fallback 0/1/5.
Selector 18: span hoja cuyo texto empieza FICT0000001. Selector 22:
[data-embarques-group-frame]. Selector 20: abuelo del marco, cotejado con
fuente y maxWidth inline antes de medir. Se pulsa Expandir todo real.

PASO: omision individual/restauracion CSSOM en mismo documento para cada
sitio, manteniendo las otras propiedades; igualdad completa de las mediciones
ordinarias. 18/18 bases finales compiladas coinciden con bases originales.
measurements-base.json y measurements.json contienen cajas de contenedor,
marco y tabla, maximo local, scrollLeft al extremo, caja del ultimo dato,
scroll del documento y cruces de cabecera. Documento con maximo horizontal 0,
ultimo dato accesible en todos los marcos y cero cruces en todas las cabeceras.
No hay candidato conjunto de varias bajas: solo se retira 18.

Control sensible 18: minWidth 2000 altera geometria, luego se restaura.
No prueba necesidad de cero: la omision con anywhere no discrimina.
Controles 20/22: width 2000 con y sin maximo manteniendo minimo y scroll.
A 320 DDP el div exterior pasa de 262 a 2000 y el marco de 260 a 2000.
Aqui el maximo ES necesario para contener ese ancho impuesto; es control
artificial, no fallo observado del layout ordinario. Conservacion prudente
de ambas declaraciones, sin extrapolar necesidad universal.

El intento1-sin-expandir.json tenia cero tablas: sin cobertura 20/22.
intento2-codificacion.json se invalido por escritura con codec de Windows.
Se corrigio desde bytes Git y se reconstruyo/midio la candidata correcta;
diff final exactamente una linea de producto eliminada. No se ocultan intentos.
El primer servidor requirio cierre por PID propio al carecer de stdin; los
siguientes cerraron mediante close. Navegador final cerrado, servidor cerrado,
puertos 50711/21266/44685 sin listener, junctions propias retiradas.

PASO lint focal exit 0, tipos con configuracion real focal exit 0,
docs:check, numbering (con excepciones historicas) y git diff --check.
Inventario canonico invocado directamente: 7642 firmas; TSX 60 a 59 sitios.
Conciliacion operativa: 87 instancias residuales (85 claves), cero creditos,
dos obligaciones PENDIENTE. Delta sitio18 -1, 20/22 cero, cero altas reales.
Anclas en sitios.json y anclas-delta.json; 48 usos cambian coordenadas,
5 fragmentos cambian huella por incluir descendientes. Firmas/ordinales:
ae74af8cc42b9a867cee01c1/1, 40cc9bc2ef78a2306687d281/1, 276affbebf0910ce04435759/1, d9df8a708b4987d2531a9577/1, a64254826a7e4d24dfb968f6/1.
Direccion debe revalidar fuente y conjuntos sellados que la citen; no
se adapta borrador ni autoridad aqui. Scanner/baseline/fixtures intactos.

Gobernanza R1 focal: A11Y-01 v1.1 reflujo y TBL-01 v1.0 acceso al ultimo
dato con evidencia local; VIS-01 v1.1 conserva tokens/jerarquia. No acredita
conformidad global. Plugin 0.1.2 FALLA por policy-registry desactualizado;
fuentes normativas versionadas consultadas. Sin excepciones nuevas.

Las 20 discrepancias historicas siguen separadas: 8 outline, 8 anchos tabla
escritorio y 4 expansor ordinario estrecho. No se usan como paridad ni se
borran. Filas 26/27/28/31 fuera de alcance. Zoom nativo, lector, tactil,
Next autenticado, negocios reales y aceptacion global NO EJECUTADOS.

## COMMITS
Commit local de producto, spec y este handoff; SHA exacto en recibo externo
entrega.json y mensaje worker_done. Sin push.

## PR / BRANCH
Solo rama local indicada; sin PR, merge, DB ni publicacion.

## PENDIENTES DE ESTA TAREA
Relectura independiente y reanclaje por Direccion si decide promover modelo.

## FUERA DE ALCANCE DETECTADO
Pull ff-only de dtd-cerebro fallo por divergencia; indice local y pagina de
pruebas consultados. No se reconcilio historia ni se propusieron reglas nuevas.

## HANDOFF AL DIRECTOR
Impacto documental: adenda focal en spec y este documento. Preservados todos
los recibos previos. Resultado tecnico local, pendiente revision/integracion.
