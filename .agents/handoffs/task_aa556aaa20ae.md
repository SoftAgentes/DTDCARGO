# Calculadora rápida Portal · SDD-0687

Owner: b56d38bb-b014-407d-9e63-d3922830fd68. Base 62787ff619a287f8609988749a48109651535087.
Rama SoftAgentes/rebrand-0687-calculadora-portal, hijo creado por Orca desde la base solicitada.
Ruta C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-calculadora-portal.
Guard y claim adquiridos antes de editar; rama del foco sin cambios. Sin push ni servicios.

## Cambio

Cada literal usa interpretarLiteral compartido, modo tasa con precisión explícita 8: punto y coma únicos son decimales; agrupaciones mixtas/repetidas y exceso de precisión se rechazan. El parser compartido de expresiones no se reutiliza porque excluye resto y rechaza resultados con más decimales: la calculadora conserva su redondeo final de hasta 8. No se modificó ese parser ni otros consumidores.

Evaluador local descendente, sin eval/Function, con fracciones BigInt exactas en operaciones intermedias. Precedencia, paréntesis, signos unarios y resto truncado hacia cero; división/resto por cero rechazados. Redondeo half-up a 8 solo al presentar/confirmar resultado (incluidos negativos); sin exponente ni float binario. Máximo 200 caracteres por evaluación. El formato VE se construye desde el decimal canónico para preservar enteros grandes.

La expresión editable, el resultado interno y su salida visible están separados. Enter, tecla igual y botón igual confirman decimal sin miles; la salida sigue mostrando miles VE y puede copiarse. Al continuar se opera sobre el canónico, nunca sobre la salida agrupada. Copiar una salida VE y pegarla como expresión se rechaza cuando contiene agrupación: se conserva el texto con el mensaje compartido, sin reinterpretación silenciosa.

Errores se muestran al confirmar o blur (incluido Tab); luego se revalidan en vivo. Incompletos conservan el texto y no ofrecen un resultado obsoleto como copiable. No se publican valores de dominio ni eventos de servidor desde esta ayuda. Copiado solo aparece después de una escritura confirmada del portapapeles; ausencia o rechazo no anuncia éxito.

## Evidencia

Recibo previo leído: %LOCALAPPDATA%/DTD-rebrand-evidencia/0687-formato-sistema/calculadora-antes.json sobre la base asignada.
Evidencia nueva: %LOCALAPPDATA%/DTD-rebrand-evidencia/0687-calculadora-portal/regression.json y calculadora-1280.png, calculadora-390.png.

- PASÓ: 29 pruebas unitarias focales de quick-calc.test.ts (8.63 s).
- PASÓ: ESLint del componente, evaluador y pruebas.
- PASÓ: flujo hidratado del PortalCalcFab real a 1280 y 390, CSS productivo globals/claridad; resultados mixtos por literal, negativos, fracciones, grandes, Enter/igual, botones, confirmación y encadenamiento, copia exitosa y rechazada, agrupaciones pegadas e incompletos.
- PASÓ: git diff --check tras retirar línea vacía final.

Reproducir con PORTAL_DEPS_ROOT apuntando al principal y PORTAL_FIXTURE_DIR a la evidencia: node scripts/portal-calculadora-fixture.cjs --build-only; node scripts/portal-calculadora-regression.cjs. Dependencias existentes mediante junction node_modules del hijo, sin instalación. Portapapeles simulado; pegado simulado mediante ClipboardEvent y edición de texto, sin integración con el portapapeles del SO. No acredita permisos reales de clipboard, autenticación o router Next. El componente real no requiere adaptadores de navegación en este recorrido; fixture sustituye imágenes/framework no usados y pie.

Verify general y build Next NO EJECUTADOS según encargo. No se prueba ni modifica el cotizador FCL/tarifas. NUM-01 cumplimiento del corte; sin nueva primitiva compartida. La spec global no se declara terminada. Director conserva revisión/integración y publicación.

FUERA DE ALCANCE DETECTADO: ninguno añadido.

## Adenda de revisión · task_7fc4c5c1528c

Esta adenda sustituye las decisiones de precisión/redondeo y reproducción anteriores; conserva el registro histórico del primer corte.

- Reproducido ESLint real sobre ambos CJS: falla por react-hooks/set-state-in-effect sin plugin. Siguiendo el corte 03bef1b25 se migraron a scripts/portal-calculadora-fixture.mjs y scripts/portal-calculadora-regression.mjs con imports ESM y createRequire para dependencias resueltas. Ambos MJS y los tres archivos TS/TSX pasan ESLint real, sin config/ignore/override global.
- Enter y botón igual confirman texto editable sin miles y con coma: 12324,5. La salida permanece 12.324,5; screenshot corregido en la evidencia nueva. El canónico interno conserva punto, nunca se presenta directamente como texto editable al confirmar.
- Copia exitosa guarda el último par display/canónico en esta instancia. Pegado cuyo texto coincide exactamente con esa última copia inserta el canónico con coma y respeta selección. Prueba de ida/vuelta y encadenamiento pasa también con enteros agrupados de un único punto. Es una coincidencia de texto de la última copia confirmada, no una detección del origen del portapapeles del SO: después de recargar/cerrar la instancia o ante otro texto no existe ese reconocimiento. Para pegados externos o sin coincidencia rige NUM-01: un separador único es decimal, agrupaciones mixtas/repetidas son error. No se adivinan miles a partir de texto ambiguo.
- Se retiraron límites nuevos de 200 caracteres y 8 decimales por operando. interpretarLiteral recibe precisión explícita del literal: valida separadores conservando alta precisión de entrada; el resultado final sigue hasta 8 decimales. Pruebas con 9 y más de 220 posiciones decimales. No se impone máximo nuevo de magnitud.
- Redondeo final conserva la regla matemática de Math.round anterior: empate hacia +infinito. -0.000000005 resulta 0, -0.0000000051 resulta -0.00000001 y -1.000000005 resulta -1. Se retira el half-up simétrico del primer corte; no requiere aceptar un cambio en empates negativos.
- comparacion.json ejecuta safeEval real extraído de 62787ff61 y evaluador nuevo sobre 14 entradas. Cambios aceptados explícitamente por aserciones de regresión: 2*-3 corrige el fallo unario anterior (-3) a -6; 9007199254740993+1 corrige el float anterior (9007199254740992) al entero exacto 9007199254740994. La notación -1e-8 se serializa sin exponente. Operaciones ordinarias, resto y casos negativos alrededor del medio paso conservan valor. La aritmética racional evita errores binarios, no promete reproducir sus errores para todos los operandos.

Evidencia nueva: %LOCALAPPDATA%/DTD-rebrand-evidencia/0687-calculadora-portal-revision, con comparacion.json, comparar.cjs (runner externo, no producto), regression.json y calculadora-1280.png/calculadora-390.png.
PASÓ: 36 pruebas unitarias (5.15 s); navegador con componente real en ambos anchos, Enter, botones, copia/pegado propio y operación posterior; lint real de ambos MJS y componentes/tests; diff --check.
Tipos: tsc --noEmit --incremental false -p tsconfig.json FALLÓ por TS2352 preexistente en scripts/fixtures/listados-encabezados.tsx:5 (ClientListRow incompleto: updated_at, deleted_at, lat, contact_name y otros). No se modificó el archivo ajeno ni tsconfig. La repetición sobre los archivos finales terminó exit 1 con ese único diagnóstico; sin diagnósticos en los archivos del corte. No se declara tipos global en verde.
Portapapeles/pegado siguen simulados; sin servicios, verify general, build Next ni push. Reproducir con mismos env vars anteriores y extensiones .mjs.

Comprobación de procedencia del error ajeno: git hash-object y git rev-parse 62787ff61:scripts/fixtures/listados-encabezados.tsx coinciden en fbcb9be1c01410fbbb3d92bc2c84f91ec1450561.
