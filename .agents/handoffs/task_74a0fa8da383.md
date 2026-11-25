# OBJETIVO ORIGINAL

SDD-0687: lectura venezolana de CBM/kg en PortalShipmentDetailNorte y qty en
detalle/aceptar factura, revisión de cantidades contiguas, sin alterar origen,
cálculo, código literal o aceptación legal. Tarea `task_74a0fa8da383`, dispatch
`ctx_9348d61af8bd`, owner `601cd3b5-7a19-40bb-9a00-866d7f4f4665`.
Base aprobada `3b4f989facad823a5404c671f9d04623985521ce`, rama
`SoftAgentes/rebrand-0687-portal-cantidades`, hijo Orca en
`C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-portal-cantidades`.
Sin rutas reales, navegador, build, DB, envíos, push ni publicación.

# COMPLETADO

Allowlist exacta de ocho archivos registrada en la SDD antes de producto.
Solo tres archivos de producto, con helpers existentes: `formatCbm` es-VE
(máximo cuatro decimales sin relleno), `fmtNumeroPantalla` y `fmtTasa`.
Peso conserva redondeo a entero; qty genérico conserva dígitos de Number sin
redondearlo a CBM/dinero. Cantidad null/undefined conserva omisión React y cero
conserva lectura explícita. No se modifica la multiplicación canónica del subtotal.

Contiguas confirmadas por Director `msg_22da98a7a92d`: IVA conserva entero,
conteo de embarques usa agrupación, tasa VES usa helper 2–4 aprobado y su umbral
positivo diminuto, con guarda anterior `currency === VES && fxRate` intacta.
El fallback Posición de envío tiene un único consumidor, párrafo visible de
Último movimiento: no hay URL, API, mapa o portapapeles ligado a esa cadena ni
contrato técnico literal documentado. Cada eje pasa a coma con dos decimales,
separados por punto y coma; el dato geográfico, hitos y sus literales no cambian.

Antes/después real de las expresiones probadas en consumidores React:

| Dato original | Lectura previa | Lectura actual |
|---|---|---|
| volumeM3 1234.5678 | 1,234.5678 m³ | 1.234,5678 m³ |
| weightKg 1234567.5 | 1234568 kg | 1.234.568 kg |
| volumeM3 0.0012 | 0.0012 m³ | 0,0012 m³ |
| qty 1234.56789 | 1234.56789 | 1.234,56789 |
| qty 123456789.012345 | 123456789.012345 | 123.456.789,012345 |
| qty -1234.5 | -1234.5 | -1.234,5 |
| fxRate 7.24512345 | 7.25 | 7,2451 |
| fxRate 0.00000001 | 0.00 | <0,0001 |
| lat -12.3456 / lng -67.891 | Posición -12.35, -67.89 | Posición -12,35; -67,89 |
| dos ejes cero | Posición 0.00, 0.00 | Posición 0,00; 0,00 |

Cantidad cero permanece `0 × USD 2,00`; ausente permanece `× USD 2,00`, sin
inventar cero en el texto de cantidad. El subtotal ausente sigue su cálculo
histórico cero. Peso cero es `0 kg`; volumen cero `0 m³`; medidas ausentes se
omiten como antes. Se prueba que `ENV-1.234-X`, `F-1.234-X`, `BL-1.234-X` y
descripción `Concepto 1.234 literal` permanecen sin normalizar.

# VALIDACIÓN

Focal de tres suites reales, un worker y archivos en serie, dependencias
existentes Vitest 5.1.0 / React 19.3.1 / TypeScript 6.0.3 mediante junction
local al grafo previamente instalado. Sin instalar ni subir timeouts.
Turno tras terminar build autorizado `msg_22da98a7a92d`; no se ocupa navegador.
Evidencia local `LOCALAPPDATA/DTD-rebrand-evidencia/task_74a0fa8da383/`:

- `antes.json`: FALLÓ, 32/48 aprobadas, 16 fallos esperados de lectura en el
  producto previo con los nuevos casos; recibido real incluido en cada aserción.
- `despues.json`: PASÓ, 48/48, exit 0 tras corregir solo presentación.
- `final.json`: PASÓ, 50/50 en tres suites, exit 0; incluye IVA, conteo y
  subtotales literales independientes del helper en ambos consumidores de qty.
- ESLint focal de los seis TSX: PASÓ, exit 0 (`eslint.log`, `eslint-exit.txt`).
- `git diff --check`: PASÓ. Revisión breve React: sin estado/efectos/IO nuevos,
  imports directos existentes, estructura semántica y acciones intactas.

Tests congelan originales y comprueban negativos, cero, ausencia, precisión y
subtotales literales independientes; mantienen pruebas de principal/tenant,
formulario de aceptación y seguimiento/fechas. No se ejecuta una server action.
Posición usa snapshot ficticio y no consulta servicios de tracking.
NUM-01 v1.2: cumplimiento en lectura, unidad y separación del cálculo; no aplica
edición/parser. VIS-01: sin cambio de estilos o controles. Riesgo R2, revisión
independiente pendiente. Verify global NO EJECUTADO por alcance; build prohibido.

# COMMITS

`bccac337fd569c4634c81ce22789a3627912d073`: producto y pruebas verificadas
50/50 en el mismo contenido de trabajo. El cierre documental posterior no
modifica TS/TSX; cabeza final en `audit.json` y mensaje de cierre. Sin push ni PR.

# PR / BRANCH

Solo la rama hija indicada arriba; no se cambia la composición del integrador.

# PENDIENTES DE ESTA TAREA

Revisión independiente del Director; no queda implementación de este corte.
Verify global sigue en la composición, sin build ni navegador en este encargo.

# FUERA DE ALCANCE DETECTADO

El texto humano geográfico cambia como se autorizó, pero no se implementa
selector de ejes ni herramienta de copia/mapa. Hitos, códigos, descripciones y
fechas permanecen literales con su contrato previo. Los números de paso del
stepper y duración corta de tracking mantienen lógica y rangos (pasos/min/h).
No se alteran otros campos de cantidades, comprobante, PDF ni normalización de
origen; la cadena qty fuera de contrato numérico tampoco se normaliza aquí.
El peso continúa omitiendo su fracción en pantalla: conservarla requeriría otra
decisión de precisión, no se presenta esta tarea como corrección del dato.
La tasa cero/ausente sigue omitida por la guarda anterior, no es equivalente a
mostrar una tasa confirmada. Datos inválidos fuera de estas guardas conservan
el contrato del helper, sin nuevas reglas de validez o persistencia.
`dtd-cerebro pull --ff-only` encontró divergencia preexistente; no se resuelve
historia ni se publica desde esta tarea local.

# HANDOFF AL DIRECTOR

Revisar SHA y recibos de antes/después, con la precisión específica de cada
unidad y cantidades genéricas. Integrar selectivamente tras revisión; no tomar
DOM como validación visual del navegador o de las rutas autenticadas reales.
