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

## Cierre ejecutado tras relevo efectivo - 2026-11-25

Cesion recibida en msg_9ccd073cd6f7: Back cerrado e1450908a, navegador liberado.
Se verifico rama y HEAD 4cde1ff08818fd48452c47b2daf2272e274c9c5a antes de ejecutar.
Producto intacto respecto de a620cd477; unico ajuste de prueba: expect del texto
Monto durante pending pasa de numero 30 a cadena "30" por type=text.
Manifest de fuentes y evidencia con SHA256 en task_ba957e8aaf5b-evidencia.json.

PASO focal serial completo: 202/202, tres archivos, Vitest 5.1.0, pool=forks,
maxWorkers=1, exit 0. Primer intento threads 193/202 con 9 fallos conservados:
siete comprobaciones TZ no cambiaban zona en hilo de Windows y dos expectativas
de tipo del input. Se corrigieron esas dos expectativas; las siete comprobaciones
TZ se mantuvieron intactas y pasaron en forks. No se debilito ninguna guarda.
Los tres archivos incluyen las pruebas del helper/validator, el flujo completo
MobileErpClient -> FormData -> accion real con dobles y las guardas contables.
No hubo solicitudes ni persistencia reales. Conserva adjuntos y pending.

PASO tipos focales TypeScript 6.0.3 (config exacta conservada fuera de Git),
ESLint 9.39.5 sin warnings, docs:check, governance:check, components:check,
diff --check. Config de tipos incluye siete archivos de producto/pruebas,
next-env y vitest.setup, incremental false, alias server-only al stub de Vitest;
se comprobaron dependencias transitivas. Next 16.4.6, React 19.3.1, esbuild 0.28.1.

Banco estatico generado con componentes y parser/validator reales desde el mismo
codigo de producto, sin Next ni servicios. Accion de prueba captura el FormData
real en memoria. Siete capturas (una inicial y matriz 3 monedas x 2 separadores):
nuevo amount "12.50" con valor 12.5 siempre; USD no envia fx_rate y validator fija
1; VES/CNY conservan 36.50000001 y el conversor real produce 0.34 USD para el fixture.
La tasa se midio como precarga en navegador; su edicion con punto/coma se midio
por userEvent en el flujo completo DOM, sin afirmar teclado movil fisico.

Navegador observado: Chromium 150.0.7871.250 / Electron 43.8.10, Windows x64,
navigator.language es-419, documento lang es-VE. Metodo: orca focus + orca type,
entrada secuencial de teclas de escritorio, no fill para insertar la cifra.
El control anterior type=number recibio "12.50" como "12.50" pero "12,50" como
"1250" (coma omitida); no se presupone que todo teclado normaliza coma a punto.
El nuevo type=text conserva literal y muestra el decimal entendido. El test DOM
que asigna programaticamente coma al type=number obtiene vacio: son metodos
DISTINTOS, ambos documentados, no se mezclan sus conclusiones.

Limites: no teclado movil nativo ni distribucion regional fisica, no servidor
Next, autenticacion, API o persistencia real. El banco no reproduce MobileErpClient
entero; el recorrido del componente entero lo cubre el focal DOM. No hay captura
de dispositivo fisico ni se confunde el banco con produccion.

Revision React conforme a la skill react-best-practices: estado de texto controlado,
sin estado derivado adicional, useEffect solo sincroniza validez del DOM, labels
asociados, error descrito, reglas servidor despues de permisos; sin fetch nuevo.

Procesos del focal, tipos, lint y generacion terminados; pestana propia del banco
4cf3b1da-f906-4e7a-9750-240b6f3a47a3 cerrada con recibo closed=true.
NO EJECUTADO verify general, instalacion, push, merge, DB o servicios.
Pendiente exclusivamente revision/integracion del Director y pruebas de teclado
movil fisico si se exige esa aceptacion. El corte local esta comprobado con los
limites anteriores. Cesion siguiente: Cola QR ctx_09dea9a78995, con copia a Direccion.
