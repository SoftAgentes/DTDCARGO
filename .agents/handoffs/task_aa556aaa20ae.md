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
