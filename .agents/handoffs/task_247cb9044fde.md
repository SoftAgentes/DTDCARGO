# SDD-0687 fase 5: precisión de tasa CSV comercial

## OBJETIVO ORIGINAL

Recuperar únicamente la precisión de tasa desde `914ccc088` sobre
`89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e`, conservando contratos ajenos.
Owner/sesión: `97043852-c7dc-4f7d-a201-666b1695f73b`.
Rama: `SoftAgentes/0687-csv-tasa-desde-main`; hijo Orca
`C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/0687-csv-tasa-desde-main`.
Claim adquirido antes de editar; entrega solo local, sin DB ni servicios.

## COMPLETADO

Cuatro archivos recuperados; ampliación propia de prueba CSV con controles
negativos activos para Intl.NumberFormat y Number.toLocaleString. Nueva
regresión HTTP con dobles de sesión, permisos y consultas: constructor y
respuesta CSV reales, lectura independiente Python csv, cinco tasas, las
18 columnas, montos, saldo, multilineal, BOM, encabezados y rechazo 401/403.
No existía prueba focal de esta ruta en la base. Ruta de producción intacta.
Adenda propia en spec; estado global aprobado conservado.

## VALIDACIÓN

PASÓ: tres runners Vitest seriales maxWorkers=1, 14 decimal + 57 CSV +
3 descarga = 74 casos, exit 0 cada uno. Ventana cedida directamente por
Tracking y devuelta con runners terminados. Logs y recibo físico en
`%LOCALAPPDATA%/DTD-rebrand-evidencia/task_247cb9044fde/`.
PASÓ: eslint sobre los cinco archivos TypeScript y tsc focal con config
derivada de tsconfig del hijo (include de esos cinco archivos, sin incremental).
Las pruebas cubren 407 magnitudes y extremos IEEE-754, tasas persistibles,
ausencias, ceros y no finitos, empate positivo/negativo y acarreo decimal.
Límite explícito: no se reconstruye precisión perdida antes del exportador.
Dependencias: junction local al proveedor asignado por Dirección
`0688-tracking-verify-main-815/node_modules`; no se copiaron credenciales.

NO EJECUTADO: verify integral, build y pruebas con servicios/DB. Dirección
ordenó conservar verify integral pendiente para revisión de esta candidata
(`msg_c28bbaebd3a9`). No equivale a aprobación de integración.
Validador del plugin governance-check: FALLÓ por `policy-registry.json está
desactualizado`; no se modificó el derivado. Se usan políticas del repo.
Intento inicial de docs con nombre de script incorrecto dio MODULE_NOT_FOUND;
se sustituyó por el comando canónico de package.json.

Gobernanza: NUM-01 v1.2, cumplimiento focal de separación máquina/humano,
precisión y redondeo explícitos. Componentes visuales, formularios y diseño
no aplican. Riesgo R2; siguiente gate: revisión independiente y verify.

## COMMITS

Consultar HEAD y recibo final externo: commit de producto/documentación y
eventual cierre documental descendiente, sin push.

## PR / BRANCH

Sin PR ni push por alcance explícito. Rama local indicada arriba.

## PENDIENTES DE ESTA TAREA

Verify integral y revisión independiente de candidata antes de integrar.
Los controles sintéticos no prueban RLS ni una sesión real del navegador.

## FUERA DE ALCANCE DETECTADO

Móvil, paginación, pérdida IEEE-754 anterior al exportador. Ninguno modificado.

## HANDOFF AL DIRECTOR

Comparar diff contra base y comprobar recibo final SHA. No repetir los
74 tests si sus blobs no cambian. Los recibos originales de Dirección en
`seguimiento-tres-sdd/89f2694dc/archivos-maquina` se conservan sin editar.
Impacto documental: adenda y este handoff, sin promover reglas nuevas.
