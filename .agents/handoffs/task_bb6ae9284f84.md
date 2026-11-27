# SDD-0708 — corrección de revisión independiente

## OBJETIVO ORIGINAL
Task task_bb6ae9284f84 / ctx_f879a2ae8fcf. Owner y sesión escritora
orca_session_id:d097e9e8-3bc6-47ce-8d1c-37868cf170df.
Worktree admin-secciones-revision-0708; rama SoftAgentes/admin-secciones-revision-0708.
Base 53f4538049a3c7697b3046fae8a021043ff7ec7c; guard confirmado; ver desviación de claim abajo.
Corregir exclusivamente priorización de foco y geometría efectiva de escritorio.

## COMPLETADO
AdminNav prioriza enlace activo explícitamente y usa primer enlace como fallback.
CSS restaura gap/top a 16px y conserva columna240 y container query menor de576.
Decisión móvil de Sam preservada. Adenda propia en SDD-0708; resto intacto.

## VALIDACIÓN
PASÓ reproducción mínima sobre 29 huellas del banco archivado: ambos defectos.
PASÓ candidato compilado exacto: 51 checks,12 muestras seriales offline.
Identidad/href/aria-current de Catálogos; fallback sin activo; estrechar conserva
el enlace y abre lista; cierre conserva botón; resize no roba foco a contenido.
Compacta/ultra en CSS320/390/623/624/625/1280: gap16, columna240/top16 donde
el marco es ancho, reflujo por ancho útil, objetivo44 y contenido sin desborde.
PASÓ tipos focales, lint AdminNav, docs697, cápsula29 y components13.
PASÓ diff --check. No se repitieron los111 checks históricos.
Primer intento del script focal falló por URL file con %20 al construir ruta;
se corrigió a ruta local explícita antes de medir. Primer comando de cápsula
apuntó a ruta inexistente; comando canónico posterior pasó.
NO EJECUTADO verify/build general/CI por alcance. Sin instalación ni red/DB.
Banco conserva fronteras servidor y router simulados: no shell autenticado,
router real, lector real ni aceptación global A11Y. A11Y/BTN: cumplimiento
focal; VIS tokens: literal geométrica pendiente de revisión, sin excepción aprobada.

## F9 por sitio
Producto base100/0/2; composición90/0/2; nuevo corte operativo101/0/2.
Alta adicional: AdminFrame.module.css, .grid, gap16px, familia espacio,
firma2226dbc3180c89ee024ba85c, useSpan[128,138], fragmentSha256
 e201830aac422c0cfa7577027065be1f7a4dc6db87969d600bffa9a712aac35a.
Restaurar top16 no genera sitio en el scanner actual; no se atribuye crédito.
Las cinco firmas trasladadas y cinco altas reales anteriores permanecen,
separadas de este delta de geometría. Autoridad/catálogos/scanner/baseline/tokens
intactos. Alta reportada a Dirección en este cierre; caso F9 sigue pendiente.
Recibos f9-sites.json y f9-operativo.json con propietarios/anclas completos.

## Evidencia y hashes
Ruta externa %LOCALAPPDATA%/DTD-rebrand-evidencia/task_bb6ae9284f84:
reproduccion-archivada.json, pipeline.json, candidate-meta.json, candidate.html,
run-focal.mjs, resultado.json, f9-sites.json, f9-operativo.json, hashes.json.
Fuentes SHA256 tras decodificar UTF-8 y normalizar CRLF→LF (comparación Git):
AdminNav 059f85b8849ba156933dc5d9290d293ee477db4aa4b35535db79f12f8e91d55a
CSS 6bca0ac03140023df4f9d5d8daff1918b0a410abc451175d67eb4147f421c676
Layout intacto 035ede13331a5c6fe872ceb073ab779ac535b3df04bec0360a82d08b051bf391.
Artefactos tienen hash de bytes crudos en hashes.json. Tres locks iguales
FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D.
Proveedor node_modules solo lectura con junction efímera propia. Chromium aislado,
perfil efímero, cero intentos externos; context/browser cerrados y PIDs ausentes.

## COMMITS
Commit local selectivo; SHA en recibo de cierre al Director.

## PR / BRANCH
Sin push, PR, main, merge ni publicación. Aprobación del SHA posterior.

## PENDIENTES DE ESTA TAREA
Revisión independiente del SHA y F9 de101/0/2. No aprobación ni integración.

## FUERA DE ALCANCE DETECTADO
Pull ff-only de dtd-cerebro falla por divergencia; historia intacta. Sin nota
allí porque alcance cero push y allowlist local; Director puede registrar
aprendizaje sobre prioridad explícita de selectores y tokens por densidad.

## HANDOFF AL DIRECTOR
Correcciones verificadas localmente; SDD no done. Cierre físico, retirada de
junction, árbol limpio y claim liberado se comprueban en recibo externo final.

Desviación de procedimiento: claim inicial rechazado por prefijo con dos puntos.
Se detectó al liberar; la salida inicial quedó truncada. Se adquirió con UUID
aceptado al cierre y se verificó guard con owner antes del commit documental
correctivo. La exclusividad fue asignada por el encargo, pero el claim no cubrió
la edición inicial. No se presenta ese intervalo como protegido por harness.
