# OBJETIVO ORIGINAL

SDD-0687, reparación local de monedas y lectura completa en Facturación y
Cobranzas, ampliada por el Director a la decisión 8 de Sam: «Mostrar — con la
aclaración Importe no disponible». Task task_e9624ecfe2a4, dispatch
ctx_ceca0603e53a. Owner 601cd3b5-7a19-40bb-9a00-866d7f4f4665.
Rama SoftAgentes/rebrand-0687-dolares-pantalla; mismo worktree hijo.
Base c8d084997936335e1884ff8f7cdc3ad4abed6334.

# COMPLETADO · primer commit

- VES/CNY/USDT muestran código real sin dólar, conservando en-US y dos
  decimales. USD conserva exactamente $1.234,50 y -$19,75. Incluye recibidos
  sin identificar; no hay conversiones por vista.
- Tablas semánticas, encabezados scope=col, TableFrame/Cell existentes,
  desplazamiento horizontal propio, región enfocable y flechas izquierda/derecha.
  Instrucción visible fuera del scroll, asociada por aria-describedby. Celdas
  de importe sin elipsis, anchos por contenido. En Facturación, enlaces nativos
  por celda al mismo destino, un solo tab stop por fila: preservan Ctrl/cmd+clic
  y selección de texto. En Cobranzas se conserva botón Abrir, selección y cierre.
- Un helper de presentación acepta números finitos y cadenas decimales
  canónicas de Postgres. Rechaza null, undefined, vacío, texto inválido, NaN y
  ambos infinitos. Cero no se confunde con ausencia. Aclaración visible y
  legible por tecnología de asistencia, sin depender de title/hover.
- Señales opcionales de presentación antes de coerción en adaptadores de
  factura/recibo, sin cambiar números canónicos, cálculos ni persistencia.
  Saldo se considera disponible solo si total y pagado lo están, antes de restar.
  Preview de Recordatorios lleva la señal; envío sin cambios.
- KPI: validez por población/entrada dependiente, conservando enteros válidos
  anteriores; cero conocido pasa a $0,00. Año/total/pago y estado se separan.
  Separación de fondos señala cada rubro de forma independiente. Conteos y
  porcentaje de cobro no cambian. No se resolvió la moneda agregada histórica
  en este primer commit: véase siguiente encargo del Director.

# ALLOWLIST

Registrada en Estado de SDD antes de editar: las dos listas y sus pruebas,
RecordatoriosDrawer, actions.ts solo proyección preview, invoice/payment-types,
invoice/payment-queries, lib/shared/importe-pantalla.ts y sus pruebas,
lib/studio/__tests__/importes-presentacion-lectura.test.ts, esta SDD y handoff.
No cambia lib/money.ts ni sus helpers históricos, parser, impresión o exportes.

# VALIDACIÓN

PASÓ: 125 pruebas en siete suites focales seriales, recibo local
task_e9624ecfe2a4/regresion-final.log: helper, datos crudos→lectura real→UI,
Facturación, Cobranzas/Recordatorios, invoice-queries, payment y money históricos.
Después se añadió manejo explícito de flechas y ajuste de reflujo de
Recordatorios; recibo focal posterior de las dos superficies: cierre-superficies.log.
ESLint focal sin hallazgos: eslint.log. git diff --check PASÓ.

Evidencia fuera de Git en LOCALAPPDATA/DTD-rebrand-evidencia/task_e9624ecfe2a4/.
12 composiciones de tres vistas en escritorio 1440×1000, escritorio con sidebar
248 px, 1024×1000 con sidebar y móvil táctil 390×844; detalles de importes
desplazados. Componentes reales, CSS y fuentes locales, transporte ficticio de
listInvoices real. Códigos F-DEMO-0..13 neutros; cuatro monedas, negativo, gran
importe, cero, null, undefined, vacío, NaN e infinitos. Métricas sin celdas con
scrollWidth mayor que clientWidth, ni desbordamiento del documento. La tabla
puede ser más ancha que la región: toda columna se consulta mediante scroll.
El sidebar es una reserva geométrica de su ancho canónico, no el shell autenticado.

Interacciones y límites específicos en interacciones.json. La evidencia local
conserva scripts y hashes de bundle/capturas. No se accedió a DB ni servicios
reales, ni se oprimieron acciones externas. La fuente del preview está doblada;
los fixtures inválidos o negativos inyectados no prueban selección real de envíos.

NO EJECUTADO: verify, build Next, typecheck integral, CI, rutas autenticadas o
producción. Sin instalación: reutilización por junction local de node_modules
ya instalado. Una ejecución focal serial por vez; servidor local detenido antes
de correr pruebas. No se eliminan dependencias compartidas.
Governance-check del plugin FALLÓ por policy-registry.json derivado desactualizado;
no se regeneró/promovió nada fuera de alcance. Normas canónicas consultadas:
TBL-01 y A11Y-01; cumplimiento funcional focal, cierre general pendiente.

# LECTURAS Y FRONTERAS

listInvoices/coerce y proyección de invoiceKpis usaban Number(v) y fallback a
cero. Se conserva ese contrato numérico y se anexa validez original. La cola de
negocio conserva el filtro de saldo >0; una fila corrupta que desaparece por ese
filtro no se reintroduce como deuda. collectionKpis recibe una señal separada
de esas entradas omitidas para no presentar el agregado como completo.
Solo en ese adaptador se amplía el lote existente de actividades con IDs
inválidos para clasificar dependencias de vencimiento/promesa; sin consulta por
fila ni cambio de selección para correos, exportes o cola canónica.

# FUERA DE ALCANCE DETECTADO

El Director reprodujo USD 20 + CNY 100 con tasa 10: agregado nativo 120 frente
al equivalente USD 30. El prefijo histórico de KPI sobre monedas sumadas no se
presenta como resuelto por esta reparación. Sam eligió equivalente USD arriba
y detalle por moneda: se implementará en segundo commit local de esta misma
SDD, con tipos de presentación separados de canónicos, según msg_bb48f5144171.

# COMMITS / PR / BRANCH

Primer SHA y segundo SHA figuran en git log de la rama y en el informe final
local. Sin push, PR, merge, migraciones ni producción.

# PENDIENTES DE ESTA TAREA / HANDOFF AL DIRECTOR

Segundo commit de tarjetas según decisión recibida, evidencia final por SHA y
revisión independiente. Cierre canónico y CI esperan turno/autorización; SDD
no se marca done. Las notas de cerebro se mantienen locales por el límite sin push.

# SEGUNDO COMMIT · tarjetas con equivalente USD

Decisión del Director `msg_bb48f5144171`, registrada con allowlist antes de
editar. Primer commit de reparación: `454f856b2b2c51a869013d1e16639bcd33a8a48f`.
El segundo se identifica por git log de esta rama.

Los KPI de las dos páginas solicitan explícitamente DTO de presentación en la
misma consulta paginada; Facturación añade currency/fx_rate a las columnas ya
leídas. Los consumidores de caja/tableros conservan números canónicos y no
reciben el DTO salvo opción explícita. No hay consulta de tasa por documento.

El resumen reutiliza toUsd/sumarEnUsd de lib/shared/fx.ts, convierte cada
documento con su tasa y suma centavos. USD/USDT 1:1; CNY/VES por tasa de cada
documento. Se agrupan unidades originales, normalizando alias con el mismo
contrato de fx (RMB/CNY), sin inventar una tasa promedio para el grupo.

Poblaciones: Facturado YTD usa total de emitidas del año, incluidas pagadas;
Por cobrar usa saldo positivo en los estados admitidos, incluida deuda vieja;
Vencido sigue el predicado original y Promesa su stage. Entradas corruptas
mantienen señal de disponibilidad antes de restar. Los documentos de cantidad
incierta permanecen como faltantes potenciales del indicador, sin reintroducir
deudas en la cola canónica. La separación por tercero/local/sin identificar
tiene su propio resumen según clase y período.

Cada tarjeta presenta USD con dos decimales y un detalle HTML nativo con nombre
accesible específico. Conteo de Por cobrar usa documentos del mismo DTO, no
conteos de la tabla filtrada; tabs conservan sus conteos. Estado Requiere cobro
se conserva cuando existen saldos positivos conocidos aunque falte tasa para
convertir el total. Tasa de cobro (%) y cálculos canónicos permanecen intactos.

Sin tasa o importe, el total completo muestra raya con aclaración visible.
Si hay conversiones conocidas, solo se muestra Subtotal parcial convertido a
USD, con cobertura documental. Si ninguna convierte, no se inventa subtotal
cero. Detalle identifica moneda, faltantes y motivos de rango/moneda no admitida.
Cero real o población vacía muestra $0,00; la vacía declara Sin documentos.

Pruebas focales de cierre: 90/90 en nueve suites, recibo
task_e9624ecfe2a4/tarjetas-regresion-final.log. Incluyen query real→tarjeta→detalle
en ambos módulos, ejemplo USD 20 + CNY 100/tasa 10 → USD 30, tasas distintas,
período/estado/saldo por indicador, alias, ausencias, tasas faltantes, cero,
población vacía y rangos rechazados. Conteo divergente por filtros y estado de
cobranza con total parcial incluidos. ESLint focal PASÓ (tarjetas-eslint.log).
La limitación de jsdom para activar summary por Enter se conserva como límite
del entorno: la prueba de componente usa activación de puntero y la comprobación
de teclado/tacto se hace en Chromium real, sin añadir una simulación al producto.

Evidencia final del segundo SHA y resultado de la revisión en ambas apariencias:
LOCALAPPDATA/DTD-rebrand-evidencia/task_e9624ecfe2a4/tarjetas/INFORME.md.
Transportes ficticios ejercitan los adaptadores reales, con scripts y hashes
locales. El shell se representa por sus anchos/paddings; no se entra a rutas
autenticadas ni se accede a datos/servicios reales. Cierre canónico, tipos
integrales, revisión independiente y CI siguen pendientes de turno. No push.
