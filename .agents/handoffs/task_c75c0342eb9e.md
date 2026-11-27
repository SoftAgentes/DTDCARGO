# SDD-0708 / F9 — contraste de cinco declaraciones

## OBJETIVO ORIGINAL
Task task_c75c0342eb9e, dispatch ctx_f9f96cb545c4. Owner UUID
 afef45a2-08a2-4d6d-bd65-542c832b0b10. Rama
SoftAgentes/admin-secciones-cinco-reglas-0708, worktree homónimo asignado.
Base6e42cc20dd9e117c1c0d0b3aa60c682bca976480; producto533e93240f96de3a81f5f7839dd253a7fb71bde9.
Guard y claim UUID confirmados antes de escribir y guard con owner revalidado.
Allowlist: AdminNav, cuatro literales CSS, adenda propia y este handoff.

## COMPLETADO
Se retira solo max-width100% de .menu .toggle; AdminNav queda idéntico.
No se añade literal/token. No se modifican catálogo, autoridades, baseline,
gates, workflows, tests, gap16, top16, grid, breakpoint ni lógica de foco.
Cotejados los tres handoffs asignados, SDD0708, contrato F9 y revisión8ad5e686.
Hashes normalizados de los tres archivos Admin coinciden con producto asignado.
Memoria dtd-cerebro consultada localmente; pull ff-only rechazado por divergencia.

| Firma | Dictamen medido |
| --- | --- |
| ba863cafbfcaa04b3252a2b2 | Conservada: paridad individual24 muestras; combinación de tres no equivalente. |
| 592f2cd693373ae68c263201 | Conservada: paridad individual24; combinación no acreditada. |
| 4b2fa0b30915f6dd3509c1e7 | Conservada: paridad individual24; combinación no acreditada. |
| c1871aca5407e3e4656f3574 | Necesaria en banco: omisión reduce44 a36 en16 muestras móviles. |
| 9b8061fb42dfe68b8f96555c | Baja acreditada:24 pares contra restauración exacta, normal/largo del botón y etiquetas. |

## VALIDACIÓN
PASÓ compilación offline real marco/AdminNav/Migas/catálogo/RBAC puro con
fronteras servidor/router simuladas, PostCSS/Tailwind y fuentes locales reales.
Proveedor ../rebrand-qa-gate-reparado/node_modules solo lectura; tres locks
FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D.
Junction propia efímera, sin instalación. Banco/headless libres al inicio según
inventario de procesos; navegador del usuario no intervenido. Una ventana de
trabajo local con tres lanzamientos Chromium seriales, no concurrentes.

144 muestras iniciales (base y cinco omisiones),48 de combinación/restauración,
y48 finales (max/restauración exacta),240 en total, cero intentos externos.
Matriz: compact/ultra, normal/largo de etiquetas, CSS320/390/1280,
marco575/576 y contexto reducido180; mediciones de botón/etiquetas y contención,
hit testing central, Enter/Space/click, apertura/cierre, foco y Catálogos activo
al pasar a escritorio. Cero fallos de teclado/foco en las144 iniciales.
En24 pares finales hay igualdad exacta de geometría e interacción de max vs
restauración, también con texto largo del botón. Reglas coincidentes y estilos
computados archivados por muestra; no se declara que toda regla coincidente
gane cascada. max-width pasa a none sin cambiar dimensión efectiva; permanecen
white-space normal, flex de botón y mínimo44 de alto. El ancho observado menor
con copy normal es83.46875, mayor que44. La pista minmax(0,1fr), flex1 y
min-width0 remanentes se conservan; no se usan como crédito alternativo.

La combinación tentativa de etiqueta0/menú0/botón44 no fue equivalente: el
comparador deepEqual falló por alturas/envoltura largas, aunque sin desborde.
Fuentes restauradas íntegramente antes de aplicar únicamente la baja de max.
No hay evidencia suficiente para adjudicar esa diferencia a uno solo de los
otros tres; no se eliminan. El primer HTML denominado restored de la segunda
tanda tenía CSS de trabajo; fue reemplazado durante esa tanda y no se usa como
oráculo. La tercera tanda usa restore-exact generado desde Git para ambos TSX/CSS.
El control final válido se conserva en check-max.mjs (su mensaje heredado dice
candidata conjunta; el código compara max contra restore-exact,24 pares).

Límites: banco con shell simulado, no shell autenticado, router real ni lector
real; no nueva aceptación global A11Y ni zoom nativo. No se repiten111/51 checks
históricos. Las muestras no esperan explícitamente document.fonts.ready; esto
limita la atribución de diferencias de envoltura de la combinación fallida.
A11Y/BTN: cumplimiento focal de objetivo44 y operación, revisión global pendiente.
VIS: fuentes/estructura sin cambios; eliminación geométricamente equivalente
solo dentro del banco. No excepción nueva ni política promovida.

PASÓ docs:check697, governance:check29, components:check13 y diff--check.
Tipos/lint TSX NO APLICA al diff final CSS de una baja; no cambia TypeScript.
NO EJECUTADOS verify, CI, build general, DB, servicios, instalación, PR/push.

## F9 Y EVIDENCIA
Paquete externo: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_c75c0342eb9e/.
individuales.json, contrastes.json, junta.json, resultado.json, check-max.mjs,
compiladores/banco y HTMLs, cotejo.json, f9-final.json, offsets.json,
pipeline.json, metadatos, hashes.json y cierre.json.
Inventario(root) canónico sin reordenar firmas internas. F9 final verifica
exactamente una baja9b8061fb42dfe68b8f96555c, cero altas, igualdad completa de
los grupos remanentes; por sitio compara huellas/propietarios salvo offsets.
Dos cambios de ancla por offsets se guardan separados en offsets.json.
Operativo101/0/2→100/0/2; no crédito añadido. Positivo externo independiente
40 créditos ficticios/61 residuales, operativo anterior101/0/2, sin autoridad.
No se reejecutó ni modificó el modelo para esa contabilidad.

## COMMITS
Commit selectivo local de CSS, adenda y handoff; SHA en cierre externo.

## PR / BRANCH
Rama propia local; sin push, PR, main, merge ni publicación.

## PENDIENTES DE ESTA TAREA
Revisión independiente posterior del SHA, dictamen de la única baja y límites.
No SDD done ni aceptación global. Cierre físico, junction retirada, guard,
árbol limpio y claim liberado se comprueban en cierre.json después del commit.

## FUERA DE ALCANCE DETECTADO
Divergencia de dtd-cerebro conservada. No nota allí por allowlist y cero push
explícitos; Director puede valorar aprendizaje sobre controles restaurados y
espera de fuentes. No se convirtió este resultado en regla compartida.

## HANDOFF AL DIRECTOR
Impacto documental: adenda propia SDD0708 y este handoff; ninguna regla canónica
cambiada. Revisar solo la baja de max y evidencia final pareada; los otros
cuatro sitios quedan conservados, sin aprobación implícita de deuda F9.