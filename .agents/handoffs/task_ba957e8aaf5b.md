# Entrada de gasto móvil — task_ba957e8aaf5b

## OBJETIVO ORIGINAL

Corregir entrada humana de monto y tasa en alta/edición móvil desde
60d2a7a14925731f7df15b242b6d98fda4b8ceb1, sin alterar API de máquina ni contabilidad.
Owner gasto-movil-0687, sesión 6c30617f-106f-4ccd-8bd6-bf3095a1e66b.
Worktree hijo Orca rebrand-0687-gasto-movil, rama SoftAgentes/rebrand-0687-gasto-movil.
Allowlist exacta en SDD-0687, incluida ampliación de dos pruebas existentes.

## COMPLETADO

Preparado parser optativo del formulario móvil que delega en parseNumero de cifras:
monto dinero 2 decimales, tasa 8. Campo de texto con inputMode decimal, error visible,
validez nativa, texto conservado y hidden canónico. Guardas de ambos botones usan
el mismo contrato, incluida positividad de tasa no USD. Ambas acciones extraen con
el parser después de autenticar y comprobar rol, antes del validator existente.
Sin cambios a validator, API, monedas, categorías, permisos, fechas, idempotencia,
adjuntos o postings. USD omite tasa y el validator mantiene identidad.

Revisión de precisión: los antiguos campos amount step=0.01 y tasa step=any no
son equivalentes. Se usa dinero 2 y tasa 8 del contrato aprobado, nunca dinero
para tasa. La DB expenses usa numeric sin escala, no se modifica: una precarga
fuera del contrato se conserva como texto y pide corrección; no se redondea.
Precargas pequeñas como 1e-8 se expanden a decimal sin agrupación, conservando
hasta 21 cifras significativas y evitando rechazar un exponente creado por String.
No hay cambio global de consumidores de parser ni precisión por defecto.

## VALIDACIÓN

PASÓ baseline ligero scripts/baseline-gasto-movil-0687.mjs, sin DOM ni servicios:
en 60d2a7a14 dos guardas Number rechazan coma; la extracción devuelve NaN.
El helper nuevo acepta 12,50/12.50 con valor 12.5, rechaza agrupación/exponente,
distingue dinero/tasa y no convierte vacío a cero. Salida local:
LOCALAPPDATA/DTD-rebrand-evidencia/0687-entrada-gasto-movil/baseline-preparado.json.
Evidencia inicial proporcionada: resultado-60d2.json en esa misma carpeta.
PASÓ git diff --check.

PREPARADAS, NO EJECUTADAS hasta turno coordinado:
- entrada-gasto.test.tsx: FormData DOM real, texto/error, signo, vacíos, positivos,
  precisión 2/8, tasas pequeñas, USD y validator real sin servicios.
- Regresiones de MobileErpClient.fechas-caracas: alta/edición, ambos separadores,
  precarga, FormData recibido por acción real, cierre contable y cero efectos con dobles.
- Regresiones fechas-caracas de acciones: ambos formatos, inválidos y cero efectos.
- Pendientes lint/tipos focales y prueba de normalización real del navegador.

NO VERIFICADO: teclado físico móvil y su normalización. type=number puede sanitizar
texto programático con coma; no se confunde con un teclado real. El campo nuevo
type=text evita depender de esa normalización. La prueba DOM preparada no constituye
observación del navegador. No se ha iniciado servidor ni añadido nada al verify activo.

## COMMITS / PR / BRANCH

Preparación local; sin push/PR. SHA de preparación comunicado al pedir turno.

## PENDIENTES DE ESTA TAREA

Turno para focal serial, lint/tipos y navegador estático sin servicios; corregir
lo que esas pruebas detecten y cerrar con evidencia exacta antes de integrar.

## FUERA DE ALCANCE DETECTADO

Sin cambios a cifras global ni otros formularios. No se corrigen importes históricos
fuera de precisión silenciosamente ni se tocan migraciones. Cerebro pull --ff-only
falló por divergencia; se leyó índice sin alterar su historia.

## HANDOFF AL DIRECTOR

Implementación preparada, no aprobada. Dependencias existentes mediante unión local
a rebrand-0686-menu-portal/node_modules, sin instalación ni cambios en destino.
No se ejecuta verify general ni servicios; requiere coordinación de carga tras ventanas.

## Turno condicionado — msg_6d139b0b7b4e

El coordinador autorizó la corrida serial únicamente después del relevo de Back
ctx_5c6de83844c2. Hasta recibir confirmación de ese relevo no se ejecutan Vitest,
lint, tipos ni medición de navegador de esta tarea. No se interfiere con verify,
Nómina, /entrar, F12, F13, Costing o Back. Código preparado en
a620cd47707fad9a086ac00641f28ecb2e86a62b; esta actualización es documental.

La validación pendiente usará acciones en memoria y registrará por separado:

- Interacción DOM mediante userEvent: eventos sintéticos, sin teclado físico.
- Navegador estático: versión, idioma, tipo de input, método exacto de entrada,
  texto visible, value y FormData realmente observados; sin afirmar recorrido
  Next, API o persistencia a partir de un banco estático.
- Teclado móvil físico y distribución regional: NO MEDIDO salvo observación
  directa explícita. inputMode=decimal solo solicita un teclado apropiado y no
  demuestra qué separador emite un dispositivo real.

El banco local no reconstruirá un payload para ocultar fallos: comparará el
FormData recibido por las acciones en memoria y conservará los errores y textos.
La evidencia de pruebas debe nombrar el SHA probado; si exige corrección de código,
se registrará el nuevo SHA y se repetirá únicamente la validación afectada.
