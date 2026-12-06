---
sdd: "0687"
title: "Cifras en formato venezolano: punto de miles y coma decimal, al mostrar y al teclear"
status: approved
author: "Claude Worker (Sam)"
created: 2026-11-20
updated: 2026-12-01
supersedes: null
superseded_by: null
related: ["0686", "0688", "0629", "0660", "0667", "0704"]
confidencialidad: interno
---

# SDD-0687 — Cifras en formato venezolano

## Adenda propia: fase 5, CSV comercial (2026-11-28)

Recuperación local desde main `89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e`,
con antecedente `914ccc088`. Solo cambia la celda tasa de factura: escala
decimal de 2 a 8 cifras, sin agrupación ni exponente, mitad lejos de cero
cuando el dato recibido excede ocho decimales. Null/undefined siguen vacíos;
cero y no finitos conservan el comportamiento anterior de cero. El helper
decimal expande la representación corta de number; no recupera dígitos ya
perdidos al convertir datos a IEEE-754. No cambia persistencia ni validación.

Allowlist exacta de este corte:

- `lib/studio/export/comercial-csv.ts`
- `lib/studio/export/__tests__/comercial-csv.test.ts`
- `lib/shared/numero-decimal-plano.ts`
- `lib/shared/__tests__/numero-decimal-plano.test.ts`
- `app/api/studio/comercial/export/__tests__/route.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_247cb9044fde.md`

Se conserva firma del constructor, estimados, las otras 17 columnas, montos,
saldo, fechas, escapes, permisos y descarga. La ruta HTTP no se modifica;
la nueva prueba usa sesión y consultas ficticias, constructor y Response
reales y lector independiente Python csv. Móvil y paginación quedan fuera.
Aceptación focal: exponentes, ocho decimales persistibles, ausencias, negativos
de locale activos, redondeo, todas las columnas y salto dentro de una celda.
Resultados y SHA candidato en el handoff propio. Verify integral pendiente
para revisión de la candidata según instrucción de Dirección; no se marca
la spec completa done ni se autoriza PR, push, integración o publicación.

> El mismo monto se lee de dos maneras según la pantalla, y lo que se teclea no siempre se entiende como se ve.
> Sin migraciones y sin datos de producción. Etiquetas: **C** código leído · **M** medido · **I** inferencia · **NV** sin verificar.

## Estado (2026-11-24)

Opción A de entrada elegida por Sam y asignada mediante el Director: un solo
punto o una sola coma significa decimal; no se aceptan miles en literales humanos.
Esta enmienda sustituye las reglas de ambigüedad de §§2, 4 y 6 y la regla H1
histórica de §12. La autorización inicial de implementación se distinguió de la aprobación
posterior de Sam de la regla y vista previa de NUM-01 (2026-11-24), confirmada
por el Director en `msg_c31b38185eb6`. No autoriza integración ni fases futuras.

La evidencia anterior sobre `27d8b46d9` se conserva como historia. Esta tarea parte
de `8580490f8d95872a407ab83ab9acb6b1b265a451`. Se conserva el estado aprobado de
la spec original sin marcarla done. Regla y vista de la enmienda aprobadas por
Sam; implementación sujeta a revisión independiente y CI antes de integrar.

## 1. Problema

**Decisiones de Sam, 2026-11-20, literal, en el chat de la sesión «Rebrand Design»:**

- «El formato que se usa va a ser el segundo, el que dice 1.235,50: la coma siempre va a ser los decimales.»
- A la pregunta «Al teclear «1.234» en un campo de dinero, ¿qué debe entender el sistema?»: «Pedir que se aclare».

Esto **sustituye** la decisión del 2026-08-11 que fijó `$1,234.50` como formato del ERP (cabecera de `lib/money.ts`).

**Lo medido (C y M, sobre `main` `27d8b46d9`):**

| Qué | Cifra |
|---|---|
| Formateador único de dinero (`lib/money.ts`: `fmtUsd`, `fmtAmount`, `fmtUsdCompact`), en `en-US` | Lo usan 40 archivos |
| Archivos de producto con `en-US` | 78 (47 en el Studio) |
| Archivos de producto con `toFixed(` | 111 |
| Archivos con `toLocaleString` o `Intl.NumberFormat` | 127 |
| Archivos que ya mencionan `es-VE` | 226 (la mayoría por fechas y textos, no por cifras) |
| Campos con `<NumericInput>` | 45 archivos |
| Campos con `<input type="number">` crudo | 46 archivos |
| Lugares que convierten lo tecleado con `replace(",", ".")` a mano | 26 archivos |
| Pruebas con cifras escritas como `1,234.50` | 37 archivos |

Conteos por texto sobre `main` `27d8b46d9`, sin pruebas ni `docs/`; son techo, no cuenta exacta. La cuenta exacta la fija el contrato de la fase 3 (§6). Sobre `2ea18799a` (2026-11-20) las filas eran, en el mismo orden: 40, 65, 49, 54, 43, 42, 22 y 34; la fila de `toLocaleString` es nueva. La diferencia no es crecimiento de `main`: la revisión midió ambas cabezas con el mismo criterio y dio lo mismo (`en-US` 77 y 77, `toFixed(` 106 y 106, `es-VE` 208 y 210); la variación sale del criterio de conteo (qué carpetas y qué pruebas entran), no del código.

Hoy conviven `$1,234.50`, `1.234,50` y `USD 1.234,50` en el mismo sistema.

## 2. Entrada humana: opción A (2026-11-24)

Cada literal se lee por separado, incluido el que aparece en una expresión.
Un punto o una coma únicos son decimales aunque haya exactamente tres cifras
después. No se eliminan separadores para inventar miles. Los ceros finales
cuentan para validar la precisión: `1.250` tiene tres decimales de entrada.

| Se escribe | Dinero (2 decimales) | Tasa (8) | Medida (4) | Porcentaje (2, 0–100) |
|---|---|---|---|---|
| `12.5` · `12,5` · `12.50` · `12,50` | 12.5 | 12.5 | 12.5 | 12.5 |
| `1234,50` · `1234.50` | 1234.5 | 1234.5 | 1234.5 | Rechazo por rango |
| `1250` | 1250 | 1250 | 1250 | Rechazo por rango |
| `0.366` · `0,366` | Rechazo por precisión | 0.366 | 0.366 | Rechazo por precisión |
| `1.234` · `1,234` | Rechazo por precisión | 1.234 | 1.234 | Rechazo por precisión |
| `1.250` · `10.000` · `10,000` | Rechazo por precisión | 1.25 · 10 · 10 | 1.25 · 10 · 10 | Rechazo por precisión |
| `36.500` · `36,500` | Rechazo por precisión | 36.5 | 36.5 | Rechazo por precisión |
| `1.234,50` · `1,234.50` | Rechazo por agrupación | Igual | Igual | Igual |
| `1.234.567` · `1,234,567` | Rechazo por agrupación | Igual | Igual | Igual |
| `36,51259999` | Rechazo por precisión | 36.51259999 | Rechazo por precisión | Rechazo por precisión |
| `36,512599991` | Rechazo por precisión | Rechazo por precisión | Rechazo por precisión | Rechazo por precisión |
| `-12.5` | -12.5 si el campo admite negativo | Igual | Igual | Rechazo por rango |
| `0` | 0 | 0 | 0 | 0 |
| Vacío | Sin dato | Sin dato | Sin dato | Sin dato |
| `12.` · `12,` · `12+` | Edición parcial; conserva el último válido y bloquea confirmar | Igual | Igual | Igual |

La agrupación se rechaza con **«Escribe el número sin puntos de miles»**.
El texto permanece para corregirlo. En campos intactos el mensaje se presenta
al confirmar (blur, Enter, Tab o submit); después del primer error, al corregir.
Una entrada inválida borra el valor oculto anterior; una entrada incompleta
conserva el último válido, pero la validez HTML bloquea enviar.

### 2.1 Vista inmediata en NumericInput

| Entrada ficticia | Campo | Valor canónico | Vista |
|---|---|---|---|
| `0.366` | Medida, m³ | `0.366` | `= 0,366 m³` |
| `1250` | Medida, m³ | `1250` | `= 1.250 m³` |
| `1234.50` | Dinero | `1234.5` | `= 1.234,50` |
| `36.51259999` | Tasa | `36.51259999` | `= 36,51259999` |
| `3.498` | Dinero con 4 decimales, ft³ existente | `3.498` | `= 3,498` |

Se conserva la precisión mínima visual declarada por el campo; el máximo de la
vista nunca oculta los decimales aceptados del resultado. No cambia ningún
redondeo ni cálculo de negocio. El formato de salida sigue siendo `1.234,50`.
El texto editable al confirmar es decimal con coma **sin miles**, de modo que
se puede volver a interpretar. Una salida agrupada no sirve como entrada humana.

### 2.2 Canónico y datos anteriores

`parseNumero` y sus cuatro wrappers leen texto humano. `parseMaquina` conserva
su gramática y límites para el valor serializado del servidor. No se cambian
almacenamiento, montos antiguos, exportaciones ni formateadores de otras fases.
Los consumidores ft³ y sus conversiones permanecen disponibles.
`<input type="number">` entrega un decimal canónico según el navegador; esta
enmienda no migra campos ni amplía fases.

## 3. Qué pasa con lo ya guardado

- **Los números guardados no cambian.** En la base de datos son valores numéricos; el formato es solo de pantalla. **No hay migración.**
- **Lo que pudo quedar mal guardado antes** por el caso 2.2 no lo arregla esta spec ni se puede detectar por formato: un 1,25 legítimo y un 1250 mal tecleado son indistinguibles. Si Sam quiere revisarlo, es una consulta aparte sobre producción, con su autorización nominal. **No se propone aquí.**
- **Textos ya generados** (mensajes enviados, correos, notas, PDF emitidos y guardados) conservan el formato con que se crearon; no se reescriben.
- **Documentos que se generan al momento** (recibo, estado de cuenta, rendición) saldrán con el formato nuevo desde que se publique. Un mismo documento impreso antes y después se verá distinto: **decisión pendiente** para la factura (§9).

## 4. La regla

1. **Al mostrar:** punto de miles y coma decimal en todo el sistema, para todo número que lee una persona.
2. **Al guardar y al enviar entre sistemas:** formato de máquina (`1234.50`). No cambia.
3. **Al teclear:** un punto o una coma únicos son decimales en todos los modos. Agrupaciones mixtas o repetidas se rechazan con «Escribe el número sin puntos de miles». La precisión y el rango del campo siguen mandando (§4.2).
4. **Un solo lugar para formatear y uno solo para interpretar.** Nadie formatea ni convierte a mano.
5. **Archivos para máquinas** (CSV, Excel con celdas numéricas) llevan el número real, no texto con formato.

### 4.1 NUM-01 v1.2, opción A aprobada el 2026-11-24

`docs/governance/policies/num-01.md` registra opción A y la trazabilidad desde
v1.1 y la propuesta v1.2 previa. Sam aprobó regla y vista previa según confirmación
del Director `msg_c31b38185eb6`. Se actualiza solo su fila del registro maestro
y se regeneran los derivados canónicos aplicables, sin promover componentes ajenos.

FRM-01 y ERR-01 conservan su contrato: primera validación al confirmar,
corrección en vivo posterior, texto preservado, relación `aria-describedby` y
vista sin región viva durante la escritura.

### 4.2 Modo y precisión por campo

| Modo | Precisión predeterminada | Rango / signo | Separador único |
|---|---|---|---|
| Dinero | 2 | Según campo | Decimal; si excede precisión se rechaza |
| Tasa | 8 | Según campo | Decimal, incluido `36.500` |
| Medida | 4 | Según campo | Decimal, incluido `0.366` |
| Porcentaje | 2 | 0 a 100 | Decimal; precisión especial explícita permitida |

El modo es obligatorio. `decimales` puede declarar una precisión distinta,
incluido 0; no se redondea silenciosamente un literal excedido. Dinero con
4 decimales acepta tanto `3.498` como `3,498`. No se retiran campos ft³.
`min`, `max`, signo, moneda y unidades se conservan por campo.

### 4.3 El helper compartido (propuesta)

Un solo módulo, `lib/shared/cifras.ts`, en `lib/shared/` porque lo importan la web pública, el Portal, el Studio y el móvil (la web pública no puede importar `@/lib/studio`). `lib/money.ts` queda como fachada que reexporta, para no tocar de un golpe los 40 importadores.

| Función | Para qué | Ejemplo (opciones A de §9) |
|---|---|---|
| `fmtUsd(n)` · `fmtAmount(n)` · `fmtUsdCompact(n)` | Dinero con y sin símbolo; KPI compactos | `$1.234,50` · `1.234,50` · `$1,2K` |
| `fmtNumero(n, {min, max})` | Cantidades, bultos, porcentajes | `1.234` · `12,5` |
| `fmtTasa(n)` | Tasa de cambio, 4 decimales | `36,5000` |
| `fmtMedida(n, unidad)` | CBM y peso: reutiliza la regla de `lib/shared/cbm.ts` (SDD-0667) | `0,1250 m³` |
| `fmtParaArchivo(n)` | CSV y Excel: número de máquina, sin miles y con punto | `1234.50` |
| `parseNumero(texto, modo)` con `modo` = `dinero` · `tasa` · `porcentaje` · `medida` (sin valor por defecto, §4.2). `parseDinero`, `parseTasa`, `parsePorcentaje` y `parseMedida` son atajos de esa misma función | Lo que teclea una persona; devuelve `{ok, valor}` o `{ok: false, pedirAclarar}` | tablas de §2 |

Reglas del helper: no depende del idioma del equipo (se fija `es-VE` con opciones explícitas, no el idioma del navegador); redondea una sola vez, al mostrar; `NaN` e infinito salen como «—», nunca como `$0,00` (hoy `fmtUsd` los pinta `$0.00`, que esconde errores; decisión 8 de §9). El analizador de hoy vive en `lib/studio/util/parse-numeric-expression.ts` y lo usa `<NumericInput>` del Studio; el Portal y la web no pueden importar de `lib/studio`, así que la fase 1 mueve la parte de separadores a `lib/shared/cifras.ts` y el archivo del Studio la reutiliza. Ya existe `lib/i18n/format.ts` (`formatNumber`, `formatCurrency`) que depende del idioma (`es-VE` o `zh-CN`): se conserva solo para lo que de verdad cambie con el idioma (decisión 3 de §9). También `lib/shared/equivalente-bs.ts` (`fmtTasa`, en `en-US`) pasa al helper.

## 5. Fases

**El orden importa: primero se arregla lo que se teclea y después se cambia lo que se muestra.** Nunca se publica el formato nuevo sobre el analizador viejo. Una fase, una rama, una PR.

| Fase | Qué | Allowlist (se fija archivo por archivo al abrirla) | Tamaño |
|---|---|---|---|
| **1** | **Entrada única.** Un analizador con un modo por tipo de campo (dinero, tasa, porcentaje, medida; §4.2); `<NumericInput>` lo usa y muestra el mensaje de aclaración (ERR-01 «Campo») | `lib/studio/util/parse-numeric-expression.ts`, `app/studio/_components/ui/NumericInput.tsx`, sus pruebas, `docs/governance/components/numeric-input.json`, `docs/governance/policies/num-01.md` (v1.2, §4.1), `docs/governance/README.md` y `docs/governance/generated/` | M |
| **2** | **Los conversores a mano (26 archivos)** pasan al analizador único, en servidor y cliente, empezando por dinero (reporte de pago del Portal, tasa de cambio, monto cotizado, descuentos) | los archivos de §1 y sus pruebas | M |
| **3** | **Formateador único.** `lib/money.ts` cambia a `1.234,50`; se añaden formateadores de número, tasa y medida; cabecera reescrita con la decisión nueva | `lib/money.ts`, `lib/shared/equivalente-bs.ts`, `lib/shared/cbm.ts`, `lib/i18n/format.ts`, los formateadores propios que pasan a reexportar o a usar el helper (`lib/portal/portal-types.ts:427-432`, `lib/studio/costing/types.ts:249-256`, `lib/studio/agent-types.ts:426-444` con K y M compactos, `lib/studio/nomina/ficha-empleado.ts:106` que hoy muestra «USD …» con `es-VE` y currency, `lib/shared/annual-billing.ts:102`, `lib/studio/rate-types.ts:274`, `lib/studio/expense-types.ts:395`), pruebas | M |
| **4** | **Formato a mano → formateador**, por grupos de módulos, con un contrato que congela la lista y solo baja | los archivos de §1 con `en-US` y `toFixed`, por grupos | L, varias PR |
| **5** | **Lo que sale del sistema:** CSV (`lib/studio/export/comercial-csv.ts`, `lib/studio/renditions/rendition-csv.ts`), Excel, PDF, recibos, textos de WhatsApp y correos | por decisión de §9 | M |
| **6** | **Portal, móvil y calculadoras de la web** (`components/CalculadoraForm.tsx`, `FclCalculator.tsx`, `TarifasTabs.tsx`, `app/portal`, `app/m`) | por grupos | M |

### 5.1 Pantallas y salidas afectadas

Lista por texto (no se abrió cada una); la lista exacta y congelada nace en la fase 3.

| Zona | Dónde | Cómo se muestra hoy | Fase |
|---|---|---|---|
| **Facturación (Studio)** | `app/studio/(app)/facturacion/` (`FacturacionClient`, `InvoiceDrawer`, `InvoiceDetailClient`, `StudioInvoicePaymentReports`, `[code]/page`) | `fmtUsd` en-US y `toFixed` | 4 |
| **Cobranzas (Studio)** | `app/studio/(app)/cobranzas/` (`CobranzasClient`, `CobranzaDrawer`, `IdentifyPaymentDrawer`, `RecordatoriosDrawer`, `recibo/[code]/page`, `actions.ts`) | en-US; los recordatorios arman texto con montos | 4 y 5 |
| **Contabilidad, Tesorería, Gastos, Fiscal, Nómina, Rendiciones, Financiero China** | `app/studio/(app)/{contabilidad,tesoreria,gastos,fiscal,nomina,rendiciones,financiero-china}/` (`contabilidad/_components/format.ts` es un formateador propio) | en-US, mezcla con `es-VE` | 4 |
| **Cotizador, tarifas, costos, órdenes (Studio)** | `app/studio/(app)/{cotizador,tarifas,costing,ordenes-venta,ordenes-compra}/` | en-US | 4 |
| **Dirección, Reportes, Dashboard** | `direccion/`, `reportes/`, `dashboard/` (KPI compactos y gráficos: ejes y tooltips) | `fmtUsdCompact`; gráficos con `toFixed` | 4 |
| **Portal del cliente** | `app/portal/(app)/{facturas,envios,compras,referidos,_components/PortalDashboardNorte}`, `lib/portal/portal-avisos.ts`, `lib/portal/portal-types.ts`; reporte de pago en `lib/portal/payment-report-types.ts` | mezcla; **entrada con `replace(",", ".")`** | 2 y 6 |
| **`/tarifas`, calculadoras y cotizador web** | `components/TarifasTabs.tsx`, `components/CalculadoraForm.tsx`, `components/FclCalculator.tsx`, `components/CbmExplicador.tsx`, `components/CotizadorFletes.tsx`, `components/UltimoKmCalculator.tsx`, `components/document-import/DocumentCalculator.tsx`, `components/document-import/DocumentEditor.tsx` | `$${n.toLocaleString("en-US")}` y `toFixed(2)` a mano; son cifras visibles al público | 6 |
| **Proveedores (enlace por token)** | `app/p/[token]/` (packing list, documento compartido) | `toLocaleString` | 6 |
| **Móvil** | `app/m/{emp,ve}/...` (recibo del empleado, camionero, bodeguero) | `es-VE` en el recibo, mezcla en el resto | 6 |
| **PDF** | `lib/studio/pdf/factura-pdf.tsx:240`, `lib/studio/pdf/estado-de-cuenta-pdf.tsx:80`, `lib/studio/pdf/pdf-doc.tsx:22`, `lib/studio/pdf/recibo-pdf.tsx:46`, `lib/studio/receipts/receipt-template.ts:98-99` (las rutas `app/portal/(app)/facturas/[code]/pdf/route.ts`, `facturas/estado-de-cuenta/pdf/route.ts` y `app/m/emp/recibo/[period]/pdf/route.ts` delegan en ellos), `lib/studio/document-import/pdf.tsx` | Formateadores propios con `en-US` (señalado por la revisión; corrige una fila anterior que decía «sin verificar») | 5 |
| **Correos y mensajes** | `lib/studio/invoice-mail-vars.ts:34` (hace `toFixed` y convierte `NaN` en 0), `lib/public/cotizador-flete.ts:53` (texto de WhatsApp en `en-US`), `app/api/cron/portal-cold-reminder/route.ts`, `app/api/cron/conversation-digests/route.ts`, recordatorios de cobranza | `toFixed` y `en-US`; los dos últimos **NV**: se miden en la fase 5 | 5 |
| **CSV y Excel** | `lib/studio/export/{csv,comercial-csv,operativo-csv}.ts`, `lib/studio/renditions/rendition-csv.ts`, `lib/studio/accounting/libro-control.ts`, `lib/studio/audit/export-service.ts`, `lib/studio/bitacora/reports.ts`, **`lib/studio/reports/export-csv.ts` (libros SENIAT en `FiscalClient.tsx:25` y Retenciones en `WithholdingsView.tsx:105-130`)**, **`app/studio/(app)/gastos/actions.ts:424-438` (el CSV de la contadora)**, **`buildCostingCsv` en `CostingClient.tsx:43`**, `lib/studio/document-import/export.ts:12,55`, `lib/studio/prealertas/packlist.ts` | texto o número según el archivo; **riesgo R2 directo**: una cifra `1.234,50` sin comillas parte la columna en un CSV con coma | 5 |

### 5.2 Choques con trabajo en curso (esta spec no edita ahí)

- **Rama `claude/sdd-0686-fase3-movil-noticias`** (app/m y Noticias web, colores). Archivos que esa rama toca y que la fase 6 de esta spec tocaría: `app/m/emp/_components/EmpClient.tsx`, `app/m/emp/_components/MensajesTab.tsx`, `app/m/ve/camionero/_components/CamioneroClient.tsx`, `app/m/ve/camionero/_components/CurrentDelivery.tsx`, `app/m/ve/bodeguero/_components/BodegueroClient.tsx`. **La fase 6 espera a que esa rama esté fusionada** y arranca desde `main` actualizado.
- **SDD-0704 F1-B** (`lib/studio/ia/`, `app/studio/(app)/admin/ia/`). Esta spec no toca esas rutas; los costos de IA que se muestren con `fmtUsd` entran en la fase 4 solo cuando esa fase se haya fusionado.
- Las fases 1 a 3 (`lib/shared/`, analizador, `lib/money.ts`) no coinciden con ningún archivo de ninguna de las dos.
- Las PR de color de la 0686 recorren los mismos archivos del Studio que la fase 4: el orden y el rebase los coordina el Director.

Las fases 1 y 2 **no cambian lo que se ve**; sí cambian qué se acepta. Se pueden publicar antes que el resto y cierran el caso de §2.2 por sí solas.

### 5.3 Lo que viaja a otro sistema sigue siendo numérico

- Lo que sale por `NEXT_PUBLIC_HAILUWAY_API` (las props de `/tarifas`) viaja como número; **cada lado formatea** al mostrar. La web pública no recibe texto ya formateado.
- Lo que va a Kommo (`lib/studio/kommo-writeback.ts:164-166`) también es numérico; el formato lo decide Kommo. Esta spec no lo toca.
- **Enlace de proveedores** (`app/p/[token]/provider-format.ts:6`): formatea con `zh-CN`, `es-ES` o `en-US` según el idioma del proveedor, a propósito (decisión 10 de §9). Entra en la fase 6 solo si Sam elige la opción B. Aparte, `PackingListFormSection.tsx:116,118,120,121` usa `en-US` fijo, sin depender del idioma del proveedor: ese sí es un formateador más y entra en la fase 6 con el resto.
- **Búsqueda global** (`lib/studio/global-search/classify.ts:75`): `parseAmount` ya interpreta en formato venezolano (punto de miles y coma decimal) pero quita todos los puntos sin mirar cuántas cifras siguen. Se anota en el **contrato de entrada** (§6): es un conversor más y pasa al analizador en la fase 2.

### 5.4 Las cifras dependen de ICU (nota de la revisión)

Con Node 24 e ICU 78, `Intl.NumberFormat("es-VE", {style: "currency", currency: "USD"})` da `USD 1.234,50`. Para `$1.234,50` hace falta `currencyDisplay: "narrowSymbol"`, y entonces el negativo sale `$-1.234,50`; el compacto sale `1,3 K` con espacio. Dos salidas, a elegir al abrir la fase 3:

- **A (propuesta):** el helper depende de ICU **solo para los dígitos y los separadores** (usa `Intl.NumberFormat` con `es-VE` fijo, así que sigue sujeto a la versión de ICU), y pone él mismo el símbolo, el signo y el sufijo. El negativo se escribe **`-$1.234,50`** (signo delante del símbolo, como hoy).
- **B:** se usa ICU completo y se acepta lo que dé cada versión.

Con cualquiera, la fase 3 incluye **una prueba de que el servidor (Node) y el navegador dan el mismo texto** para un conjunto fijo de valores (cero, negativo, miles, millones, compacto, `NaN`), y un contrato que fije la versión de ICU de la que se partió.

## 6. Aceptación

- **Ida y vuelta editable (propiedad):** para montos de hasta dos decimales, el texto decimal sin agrupación se vuelve a interpretar igual, con punto y con coma. La salida `1.234,50` conserva su formato, pero no se reinterpreta como entrada.
- **Tabla de §2 como prueba**, caso por caso, en los cuatro modos (dinero, tasa, porcentaje y medida). Cada rechazo comprueba el mensaje y que **no se guarda nada**.
- **Mutantes de opción A:** aceptar agrupaciones `1.234,50`, `1,234.50` o miles repetidos; volver a interpretar `1.250` como miles; rechazar `36.500` en tasa o `3.498` en dinero de cuatro decimales; omitir precisión; cambiar el eco a `en-US`; ocultar decimales válidos. Cada mutante debe romper una prueba propia.
- **Contrato de entrada:** ningún archivo fuera del analizador contiene `replace(",", ".")` aplicado a un valor tecleado, ni quita puntos con `replace(/./g, "")` (el caso de `parseAmount` en `lib/studio/global-search/classify.ts:75`, que ya interpreta en formato venezolano y pasa al analizador); cuenta exacta, con la lista de excepciones justificadas (por ejemplo, lectores de archivos ajenos: `lib/studio/fx/bcv-parser.ts`, `lib/studio/partner-finance/statement-parser.ts`, `lib/studio/document-import/extract.ts`, que leen formatos de terceros y **no** se tocan).
- **Contrato de salida:** ningún archivo fuera de los formateadores llama a `toLocaleString` o `Intl.NumberFormat` con `en-US` para un número que se muestra; lista congelada que solo baja (modelo `fechas-contract.test.ts`).
- **CSV:** una prueba abre el archivo generado y comprueba que cada fila tiene el mismo número de columnas y que los montos se leen como números.
- **Los fixtures de entrada humana se actualizan según §2.** Los fixtures canónicos, serializados, de datos guardados y de salida formateada se conservan. Las fases futuras mantienen su alcance separado.
- El acceso por lector de pantalla del mensaje de aclaración cumple ERR-01: ligado al campo con `aria-describedby`, sin región viva mientras se escribe.

## 7. Riesgos

| # | Riesgo | Cómo se contiene |
|---|---|---|
| R1 | Publicar el formato nuevo con la entrada vieja y guardar montos mil veces menores | Orden de fases (§5): entrada antes que salida; mutantes de §6 |
| R2 | CSV roto: `1.234,50` dentro de un archivo separado por comas parte la columna | Regla 5: número real en archivos para máquinas; prueba de columnas |
| R3 | El ERP en chino (`zh-CN`) escribe `12,323.50` (`lib/i18n/format.ts`) | Decisión pendiente (§9). Propuesta: formato único en todos los idiomas, porque las cifras se comparan entre oficinas |
| R4 | Documentos fiscales o contables con formato distinto antes y después | Decisión pendiente para la factura (§9) |
| R5 | `<input type="number">` se comporta distinto por navegador | Dinero pasa a `<NumericInput>`; el resto se prueba en Chromium, Firefox y WebKit |
| R6 | Lectores de archivos de terceros (BCV, extractos, importación de documentos) usan su propio formato | Fuera de alcance, listados como excepción en el contrato |
| R7 | Un usuario pega miles antiguos en la entrada humana | Opción A: agrupación rechazada; cada punto o coma únicos es decimal con precisión validada y eco inmediato |

## 8. Verificación y publicación

- Revisión independiente específica para la interpretación de cifras, con modelo fuerte, que lanza el Director General.
- `pnpm verify` con turno del Director; CI verde sobre la cabeza exacta.
- Prueba manual en la imagen de prueba: registrar un pago en el Portal, una tasa, un gasto y una cotización tecleando los casos de §2, con datos de mentira.
- Fusionar y publicar piden cada uno su autorización. Las decisiones de Sam del 2026-11-20 cubren el diseño.

## 9. Pendientes de decisión (Sam): opciones A/B para dibujar

Sam decide viendo: cada una se dibuja con `show_widget` (la tarjeta de un monto en Facturación, una fila de Cobranzas, la tarjeta del Portal, un cotizador web) antes de pedir la respuesta. **A** es la propuesta del Worker.

| # | Decisión | A (propuesta) | B |
|---|---|---|---|
| 1 | Símbolo de moneda | `$1.234,50` | `USD 1.234,50` |
| 2 | CBM y peso al teclear (opción A elegida; §2) | Punto o coma decimal; se muestra lo entendido («= 1,234») | Solo coma, igual que el dinero |
| 3 | ERP en chino | Formato único `1.234,50` en todos los idiomas | Cada idioma con el suyo (`12,323.50` en chino) |
| 4 | Factura y estado de cuenta en PDF | Cambian con el resto | Conservan `1,234.50` por ser para el contador |
| 5 | Tasa de cambio, al mostrar | `36,5000` (siempre 4 decimales) | Mínimo 2 y hasta 4 si los hay (`36,50` · `36,5125`). Teclear sigue aceptando hasta 8 en las dos |
| 6 | Separador único al teclear (opción A elegida; §2) | Se acepta como decimal mostrando «= 12,50» | También se rechaza y se pide la coma |
| 7 | KPI compactos de Reportes | `$1,2K` · `$1,25M` | `$1.2K` (el punto se queda en lo compacto) |
| 8 | Número no válido (`NaN`) | Se muestra «—» | Se sigue mostrando `$0,00` |
| 9 | CSV y Excel exportados | Número real, sin formato (`1234.50`) | Texto con formato `1.234,50` (se lee bien al ojo; Excel en español de Venezuela lo entiende, otros no) |
| 10 | Enlace de proveedores (`app/p/[token]/`) | Conserva el idioma del proveedor (`zh-CN`, `es-ES`, `en-US`) | Formato único `1.234,50` |

La opción A de §2 resuelve la lectura humana de separadores para esta enmienda.
Las demás decisiones visuales y fases mantienen sus gates; no se aprueban aquí.

## 10. Lo que esta spec no cubre

Color (SDD-0686), simetría de pantallas (SDD-0688), fechas (SDD-0660), CBM de cuatro decimales (SDD-0667, que ya formatea en `es-VE`), revisar montos guardados en producción y cualquier escritura en la base de datos. Tampoco cubre el texto que arma la base de datos: `supabase/migrations/0497_reverso_al_anular_factura.sql:795` usa `to_char` en un mensaje de error; una migración aplicada no se toca, y ese mensaje queda en su formato.

## 11. Límites

Todo sale de leer el código; nada se ejecutó. Los conteos son por texto. El comportamiento de `<input type="number">` por navegador y por idioma del equipo no se midió.

## 12. Enmienda: allowlist exacta de las fases 1 y 2 (PR #790)

La entrada de datos (§2.1, §2.2 y §4.2) entra por la PR #790. Esta enmienda no cambia el estado de la spec ni sus decisiones. Archivos de la PR, fijados al revisarla (la revisión independiente añadió `lib/studio/freight-carriers/types.ts`, `ShipmentDataPanel.tsx` y sus pruebas, esta enmienda y `app/studio/CLAUDE.md`):

- `.agents/handoffs/2026-11-22-sdd-0687-fases-1-2-entrada.md`
- `__tests__/parse-numeric-expression.test.ts`
- `app/studio/(app)/admin/_components/ExchangeRatesSection.tsx`
- `app/studio/(app)/admin/_components/calculator/ParametrosPanel.tsx`
- `app/studio/(app)/admin/_components/calculator/TariffDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/UnidentifiedPaymentDrawer.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/financiero-china/_components/ChargeDrawer.tsx`
- `app/studio/(app)/financiero-china/_components/ConversionDrawer.tsx`
- `app/studio/(app)/financiero-china/_components/CreditNoteDrawer.tsx`
- `app/studio/(app)/fiscal/_components/WithholdingDrawer.tsx`
- `app/studio/(app)/gastos/_components/ExpenseDrawer.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx`
- `app/studio/(app)/proveedores/actions.ts`
- `app/studio/(app)/tesoreria/_components/BillDrawer.tsx`
- `app/studio/(app)/tms/_components/TruckDrawer.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx`
- `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx`
- `app/studio/CLAUDE.md`
- `app/studio/_components/ui/NumericInput.test.tsx`
- `app/studio/_components/ui/NumericInput.tsx`
- `docs/governance/README.md`
- `docs/governance/components/numeric-input.json`
- `docs/governance/generated/component-registry.json`
- `docs/governance/generated/governance-capsule.json`
- `docs/governance/policies/num-01.md`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `lib/portal/__tests__/cotizacion-request.test.ts`
- `lib/portal/__tests__/payment-reports.test.ts`
- `lib/portal/cotizacion-request.ts`
- `lib/portal/payment-report-types.ts`
- `lib/shared/__tests__/cifras.test.ts`
- `lib/shared/cifras.ts`
- `lib/studio/__tests__/freight-carriers-types.test.ts`
- `lib/studio/__tests__/fx-rates.test.ts`
- `lib/studio/__tests__/scorecard-types.test.ts`
- `lib/studio/exchange-rates-types.ts`
- `lib/studio/freight-carriers/types.ts`
- `lib/studio/price-books/__tests__/price-books.test.ts`
- `lib/studio/price-books/price-book-types.ts`
- `lib/studio/proveedores/scorecard-types.ts`
- `lib/studio/rate-snapshots/__tests__/types.test.ts`
- `lib/studio/rate-snapshots/types.ts`
- `lib/studio/util/parse-numeric-expression.ts`

Regla histórica de la revisión H1 (sustituida por opción A de §2): en un campo de dinero con tres o más decimales (el precio por ft³ lleva cuatro) la coma de tres cifras es decimal (`3,498`), pero el punto sigue pidiendo aclarar (`3.498`, `1.250`): el sistema nunca adivina un monto. El valor de máquina que el campo manda oculto al servidor se lee con `parseMaquina`, que no es la regla de lo que teclea una persona.

No cambia lo que se muestra en pantallas, PDF ni exportes (fase 3 en adelante) ni el color (SDD-0686). La propuesta de NUM-01 v1.2 de esta fase histórica estaba pendiente de confirmación.
La opción A aprobada el 2026-11-24 la sustituye según §4.1.


## 13. Allowlist de la enmienda opción A (2026-11-24)

- `lib/shared/cifras.ts`
- `lib/shared/__tests__/cifras.test.ts`
- `app/studio/_components/ui/NumericInput.tsx`
- `app/studio/_components/ui/NumericInput.test.tsx`
- `__tests__/parse-numeric-expression.test.ts` (ampliación Director)
- `lib/studio/__tests__/freight-carriers-types.test.ts` (ampliación Director)
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `docs/governance/policies/num-01.md` (opción A aprobada el 2026-11-24)
- `.agents/handoffs/sdd-0687-decimales-opcion-a-20261124.md`

Ampliación del Director `msg_505aa05df7cb`, solo pruebas de entradas humanas:

- `lib/portal/__tests__/payment-reports.test.ts`
- `lib/portal/__tests__/cotizacion-request.test.ts`
- `lib/studio/__tests__/fx-rates.test.ts`
- `lib/studio/__tests__/scorecard-types.test.ts`
- `lib/studio/price-books/__tests__/price-books.test.ts`
- `lib/studio/rate-snapshots/__tests__/types.test.ts`

Matriz de consumidores, evidencia de pruebas, demo y ampliaciones posteriores
del Director: handoff propio. Esta lista no autoriza fases futuras, cambios de
código consumidor, merge, datos reales, migraciones ni deploy.

Ampliación `msg_c31b38185eb6`: prueba de tracking y adopción normativa aprobada:

- `app/studio/(app)/tracking/[id]/__tests__/shipment-data-panel-cifras.test.tsx`
- `docs/governance/README.md` (solo fila NUM-01)
- `docs/governance/generated/component-registry.json` (regeneración canónica si aplica)
- `docs/governance/generated/governance-capsule.json` (regeneración canónica)

La vista previa y regla de NUM-01 fueron aprobadas expresamente por Sam en el
turno del Director, después de preparar la implementación; no se infiere
aprobación del resto de decisiones/fases de esta spec.

Ampliación `msg_3a65db49fba6`, tras la anotación de Quality #45412543217:

- `app/studio/(app)/fiscal/_components/WithholdingDrawer.test.tsx`: entrada humana
  sin miles, rechazo de agrupación por operando y conservación del total canónico
  y de la salida fiscal existente. No cambia código de producto ni cálculo fiscal.


## Adenda local 2026-11-28: reconstrucción de impresos sobre Rutas #815

Encargo task_024763179cbe, base 89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e. Se recuperan únicamente los cortes 2ae72bac3 y 32fe54d4d: importe completo con dos decimales contables, punto de miles, coma decimal y código propio del consumidor; vino solo en logo y línea, cifras y avisos en tinta. No se adopta la reforma posterior del Portal 8a62f899f. Notas HTML sin callback y otros membretes conservan el predeterminado.

Allowlist de producto de esta reconstrucción:

- lib/portal/saldo-de-cuenta.ts
- lib/studio/pdf/factura-pdf.tsx
- lib/studio/pdf/estado-de-cuenta-pdf.tsx
- lib/studio/pdf/pdf-doc.tsx
- lib/studio/pdf/__tests__/estado-de-cuenta-pdf.test.ts
- lib/studio/pdf/__tests__/factura-pdf.test.ts
- lib/studio/pdf/__tests__/moneda-impresos.test.ts
- lib/studio/pdf/__tests__/papel-bd076.test.ts

Adendas propias en ambas specs y handoff .agents/handoffs/task_024763179cbe.md. No modifica consultas, saldos, rutas, orden, imágenes, notas ni numeración. Validación y pendientes en el handoff; no declara terminadas las SDD completas.

## Adenda local: prefijo de abono (task_1a77da66473a)

Sobre 3f0099f24, sustituir únicamente U+2212 por guion ASCII en el movimiento Abono del estado de cuenta. El contrato exige signo visible en monocromo y comprensible al copiar. No cambia el estado global de esta SDD.

Allowlist exacta: lib/studio/pdf/estado-de-cuenta-pdf.tsx; scripts/qa/estado-abono-generar.cjs; scripts/qa/estado-abono-comprobar.py; esta spec; .agents/handoffs/task_1a77da66473a.md. Evidencia externa original preservada; aceptación y resultados en el handoff propio. Pruebas físicas pendientes de cesión posterior a Academia.

Ampliación de Dirección msg_10adf54242a1: lib/studio/pdf/__tests__/estado-de-cuenta-pdf.test.ts, aserción reutilizable del prefijo del movimiento y signo del saldo con fixtures existentes.

Resultado local: 47/47 pruebas en tres suites focales; cotejo de seis PDF y cuatro contratos USD/VES/cero PASÓ; control rojo con los originales rechazado por U+0012. Estados conservan 1/1/6 páginas y facturas 1/1/4. Recortes monocromos de notas p1 y multipágina p6 inspeccionados: guion visible. Sin verify general, DB, servicios, PR, push ni despliegue. Detalle reproducible y límites en el handoff propio.

## 14. Adenda: buscador global, reconstrucción local (2026-11-28)

Base 89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e. Recuperación selectiva de eb37bafb5 y 00a17c803; no adopta sus handoffs históricos. El buscador lee entrada monetaria con parseDinero: punto o coma decimal, sin agrupación y con precisión de dinero. Conserva signos, códigos, fechas, identidad, permisos y scope. No cambia salida, BD ni política compartida.

La entrada inválida devuelve error de validación antes de listados; el modal conserva el texto y liga la ayuda al campo. El error de servicio conserva término y faceta, ofrece reintento y no marca el formato como inválido. Cambiar término, faceta o limpiar invalida respuestas anteriores antes del debounce.

Allowlist exacta de esta adenda:
- `lib/studio/global-search/classify.ts`
- `lib/studio/global-search/types.ts`
- `lib/studio/global-search/search-action.ts`
- `lib/studio/global-search/global-search.test.ts`
- `lib/studio/global-search/search-action.test.ts`
- `app/studio/_components/wiring/GlobalSearchModal.tsx`
- `app/studio/_components/wiring/GlobalSearchModal.entrada.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_fe0693fc6b24.md`

Aceptación: distinguir códigos ficticios de 12.5 y 1250 por ambos consumidores; inválidos sin listado; permisos y scopes conservados; validación separada de servicio; reintento con el mismo término/faceta; éxito o error obsoleto descartado. La evidencia pura identifica filtros, nunca conteos de resultados reales. Pruebas y límites se registran en el handoff propio; pendiente turno físico de Dirección. No autoriza push, PR, integración ni despliegue.

## Nota de PR: formato de cifras fuera de esta PR

Esta PR conserva el prefijo visible del abono y los colores de impresos, pero no cambia el formato de las cifras: `montoConMoneda` sigue en `en-US` (`USD 1,234.50`). El punto de miles y la coma decimal en impresos descritos en la adenda del 2026-11-28 pertenecen a la fase de cifras y quedan pendientes de su propia PR.
Los scripts de QA `scripts/qa/estado-abono-*` mencionados en la allowlist del abono no van en esta PR (esperan el formato de cifras de la fase aparte); quedan en la rama original como respaldo.

## 15. Enmienda: fase 3, formateador único (2026-11-30)

Base `d04ceab7b`, con `main` `8d79e4529` traído después (#843 y #844). Rama `SoftAgentes/0687-fase3-formateador-desde-main`. Fija
la allowlist exacta de la fila 3 de §5 y las decisiones de §9 con que se
implementa. No cambia el estado de la spec.

### 15.1 Decisiones aplicadas

| # | Decisión | Aplicada | Origen |
|---|---|---|---|
| 1 | Símbolo de moneda | A: `$1.234,50` | Sam, 2026-11-20 |
| 3 | ERP en chino | A: el mismo formato en todos los idiomas (`formatNumber` y `formatCurrency` de `lib/i18n/format.ts` ignoran el idioma para las cifras) | A por defecto, Sam puede cambiar antes de publicar |
| 5 | Tasa al mostrar | A: 4 decimales fijos, `36,5000` | A por defecto, Sam puede cambiar antes de publicar |
| 7 | KPI compactos | A: `$850` · `$1,2K` · `$1,25M` (K con hasta 1 decimal, M con hasta 2; el umbral se mide sobre lo que se ve: `999,6` → `$1K`, `999.960` → `$1M`) | A por defecto, Sam puede cambiar antes de publicar |
| 8 | Número no válido | A: «—» (`NaN`, infinito, `null`, `undefined`, texto vacío o no numérico) | A por defecto, Sam puede cambiar antes de publicar |
| §5.4 | ICU | A: ICU con `es-VE` fijo y `useGrouping: "always"` solo para dígitos y separadores; el helper pone el símbolo, el signo (`-$1.234,50`, guion ASCII, sin signo si redondea a cero) y el sufijo compacto | Propuesta A de la revisión |

Las decisiones 4, 9 y 10 son de la fase 5 o 6 y no se aplican aquí. La 2 y la 6
las resolvió la opción A de §2.

### 15.2 Lo que entra

- `lib/shared/cifras.ts` (§4.3) suma la salida: `fmtUsd`, `fmtAmount`,
  `fmtUsdCompact`, `fmtMonto` (símbolo y decimales propios), `fmtNumero`,
  `fmtNumeroCompacto`, `fmtTasa`, `fmtMedida` y `SIN_DATO`. Acepta `number` o
  decimal de máquina en texto (`"1234.50"`), que se formatea exacto sin pasar
  por `number`. `fmtParaArchivo` no se crea: los archivos ya tienen
  `cbmPlano` y `numero-decimal-plano` y son de la fase 5.
- `lib/money.ts` queda como fachada que reexporta, con la cabecera nueva.
- Los formateadores propios de la fila 3 pasan a usar el helper. Cambios
  visibles fuera de la regla general: `formatAnnualUsd` deja el signo U+2212
  (`−$`) por el guion ASCII; `fmtUsdFicha` pasa de `USD 1.234,50` a
  `$1.234,50`; `formatInvoiceAmount` con `NaN` da `USD —` en vez de `USD 0.00`;
  `formatCbm` con `locale` distinto de `es-VE` conserva su formato a mano y
  queda marcado `@deprecated` para las fases 4 y 6.
- Prueba servidor vs navegador: tabla fija compartida
  (`lib/shared/__tests__/cifras-salida.casos.ts`) que corre en Node (Vitest) y
  en Chromium, Chrome móvil y WebKit (Playwright, página en blanco, sin
  servidor de la app). Contrato de ICU: Vitest exige ICU mayor 78, medido con
  ICU 78.3 en Node 24.22.3 (el del CI) y Node 26.13.1.

### 15.3 Salidas fuera de pantalla que cambian sin tocar sus archivos

`fmtUsd`, `fmtAmount` y `formatInvoiceAmount` ya los usan textos que salen del
sistema. Inventario por búsqueda de los formateadores de esta fase en archivos
de correo, aviso, WhatsApp, Telegram, PDF, recibo, CSV y rendición
(sobre `8d79e4529` más esta rama):

| Salida | Archivo | Ahora | Fase dueña |
|---|---|---|---|
| Correo de resolución de reporte de pago al cliente | `lib/studio/payment-report-resolution-notify.ts` | `USD 45,50` | 5 |
| Asunto y cuerpo del correo y texto de Telegram a los admins por pago reportado | `lib/studio/payment-report-notify.ts:62` | `USD 45,50` | 5 |
| Texto de WhatsApp del estimado | `lib/studio/quote-types.ts` | `$2.720,00` | 5 |
| Rendición imprimible | `lib/studio/renditions/printable.ts` | `1.000,00` | 5 |
| Texto de WhatsApp del recibo del empleado | `app/m/emp/_components/ReciboTab.tsx:270` | `$1.234,50` | 6 |

No cambian: el PDF de estado de cuenta (desde #844 sus notas usan el
formateador propio del PDF, `montoConMoneda`, así que todo el papel sigue en
`USD 1,234.50` hasta la fase 5), el recibo de cobranza imprimible
(`receipts/receipt-template.ts` tiene su propio `fmtAmount`) y los CSV
(`rendition-csv.ts` solo reexporta `fmtAmount` y escribe números).

### 15.3.1 Condición de publicación

Aceptada por el Director el 2026-12-01: «`main` no se publica con esta fase
hasta cerrar la fase 4 y las salidas de §15.3 (o devolverlas a su formato
viejo); el PDF de estado de cuenta queda mezclado hasta la fase 5 y la
decisión 4 de §9». Medido después de traer #844: el PDF ya no mezcla dentro
de sí (todo en en-US), pero sí difiere de la pantalla hasta la fase 5.

Pendientes de la fase 4 que dejan pantallas mezcladas, con formateador propio
en en-US que la búsqueda por `"en-US"` no detecta:

- `app/studio/(app)/reportes/embarques-sin-facturar/page.tsx:52-59` (KPI con
  `fmtTotalUsd`; las filas ya usan `fmtUsd`). Basta `fmtUsd(importe)`, que
  acepta el decimal exacto en texto.
- `app/studio/(app)/direccion/_components/SinFacturarCard.tsx` (mismo `fmtTotalUsd`).
- `app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx`.

### 15.3.2 Límites de la prueba servidor-navegador

`e2e/cifras-servidor-navegador.spec.ts` es NO DISPONIBLE en CI: el job de
calidad no corre Playwright. Corre en `pnpm verify` local (paso e2e) y a
mano. Firefox no se probó: el proyecto Playwright solo trae Chromium, Chrome
móvil y WebKit. La tabla sí corre en CI del lado de Node (Vitest), con el
contrato de ICU.

### 15.4 Allowlist exacta

Producto:

- `lib/money.ts`
- `lib/shared/cifras.ts`
- `lib/shared/equivalente-bs.ts`
- `lib/shared/cbm.ts`
- `lib/i18n/format.ts`
- `lib/portal/portal-types.ts`
- `lib/studio/costing/types.ts`
- `lib/studio/agent-types.ts`
- `lib/studio/nomina/ficha-empleado.ts`
- `lib/shared/annual-billing.ts`
- `lib/studio/rate-types.ts`
- `lib/studio/expense-types.ts`

Pruebas nuevas:

- `lib/shared/__tests__/cifras-salida.casos.ts`
- `lib/shared/__tests__/cifras-salida.test.ts`
- `lib/shared/__tests__/cifras-formateadores-propios.test.ts` (formateadores
  reescritos de la fila 3: `formatCurrency`, `formatNumber`, `formatCostUsd`,
  `formatTokens`, `formatRate`, `formatExpenseAmount`, `fmtUsdFicha`)
- `e2e/cifras-servidor-navegador.spec.ts`

Pruebas cuya expectativa de salida pasa de `1,234.50` a `1.234,50` (o a «—» y
al guion ASCII según 15.1), sin debilitar ninguna aserción; las negativas se
convirtieron también para que sigan mirando algo:

- `lib/money.test.ts`
- `lib/portal/__tests__/invoices.test.ts`
- `lib/portal/__tests__/saldo-de-cuenta.test.ts`
- `lib/shared/__tests__/annual-billing.test.ts`
- `lib/shared/__tests__/equivalente-bs.test.ts`
- `lib/studio/__tests__/payment-report-resolution-notify.test.ts`
- `lib/studio/__tests__/quote-whatsapp.test.ts`
- `lib/studio/accounting/__tests__/ingreso-periodo.test.ts`
- `lib/studio/costing/__tests__/types.test.ts`
- `lib/studio/direccion/__tests__/queries.test.ts`
- `lib/studio/pdf/__tests__/moneda-impresos.test.ts` (solo las dos aserciones del formateador por defecto de las notas, el de pantalla; llegó con #844)
- `lib/studio/renditions/__tests__/renditions.test.ts`
- `app/portal/(app)/_components/PortalDashboardNorte.test.tsx`
- `app/portal/(app)/facturas/[code]/comprobante/page.test.tsx`
- `app/portal/(app)/facturas/[code]/page.test.tsx`
- `app/portal/(app)/facturas/_components/StatementLedgerTable.test.tsx`
- `app/portal/(app)/facturas/page.test.tsx`
- `app/portal/(app)/finanzas/page.test.tsx`
- `app/portal/_components/__tests__/InvoiceRow.test.tsx`
- `app/studio/_components/EquivalenteBs.test.tsx`
- `app/studio/(app)/clientes/__tests__/estado-de-cuenta-page.test.tsx`
- `app/studio/(app)/clientes/__tests__/estado-de-cuenta.test.ts`
- `app/studio/(app)/clientes/_components/ClientAccountHeader.test.tsx`
- `app/studio/(app)/cn/_components/RateSnapshotDrawer.test.tsx`
- `app/studio/(app)/cn/_components/ReceiptRateCell.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.bs.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.sin-tasa.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/reportes-tab.test.tsx`
- `app/studio/(app)/conversaciones/_components/SaldoPendienteContexto.test.tsx`
- `app/studio/(app)/crm/__tests__/annual-billing-page.test.tsx`
- `app/studio/(app)/crm/_components/KommoBoardView.annual-billing.test.tsx`
- `app/studio/(app)/crm/_components/KommoClient.annual-billing.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.cajas-monto.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.encabezado-cliente.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/reportes/__tests__/estado-gerencial-mezclado.test.tsx`
- `app/studio/(app)/reportes/_components/BuilderView.sin-tasa.test.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.sin-tasa.test.tsx`
- `app/studio/(app)/reportes/embarques-sin-facturar/page.test.tsx` (solo las filas; el KPI usa el formateador propio de la página, fase 4)
- `app/studio/(panel)/ficha-chat/__tests__/FichaDtdView.test.tsx`

Documentos:

- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/sdd-0687-fase3-formateador-20261130.md`

No autoriza fusionar, publicar, tocar pantallas de la fase 4 ni salidas de la
fase 5. La lista de archivos que aún formatean a mano queda en el handoff
como entrada del contrato de la fase 4.

## 16. Enmienda: fase 4, formato a mano → formateador (2026-12-01)

Fija la allowlist exacta de la fila 4 de §5, el contrato de salida de §6 y el
estado de la condición de §15.3.1. La fase 4 entra en cinco PR: los cuatro
grupos por módulo (#846, #847, #848, #849), integrados en el tren #850 sobre
`main` `26b94f7b5`, y la PR de cierre (rama `SoftAgentes/0687-fase4-cierre`,
base el tren). No cambia el estado de la spec.

### 16.1 Qué entra, por grupo

| PR | Grupo | Qué cambia |
|---|---|---|
| #848 | A · Finanzas núcleo: Facturación, Cobranzas, Contabilidad, Tesorería | Formateadores propios en `en-US` y `$` + `fmtAmount` a mano pasan a `fmtUsd`/`fmtMonto`/`fmtTasa`/`fmtNumero`. `contabilidad/_components/format.ts` usa el helper y suma `fmtUsdSigned` (`($1.234,50)`). El placeholder del monto de la promesa va sin miles (`1234,50`), la forma que el campo acepta |
| #847 | B · Financiero China, Fiscal, SENIAT | Montos en `$` y `¥` con `fmtMonto`; porcentajes con `fmtNumero`; KPI de SENIAT con `fmtUsdCompact`. Los libros y comprobantes **impresos** de Fiscal conservan `1,234.50` (fase 5) |
| #849 | C · Comercial: cotizador, órdenes, proveedores, reclamos, costing, tarifas, clientes, fidelización | Montos, porcentajes y peso del estimado (`fmtMedida`) con el helper; los mensajes de error con montos (`payment-types`, `fidelizacion/actions`) usan `fmtUsd` |
| #846 | D · Reportes, Dirección, Dashboard y operaciones (TMS, despacho, naviera, embarques, SeaRates) | `money()` del Dashboard pasa a `fmtUsdCompact`; el total exacto de «Sin facturar» con `fmtUsd` sobre el decimal en texto; porcentajes, toneladas, CBM, km y calificaciones con `fmtNumero` |
| cierre | Arreglos de las revisiones y últimos `$` a mano del Studio | Tira de saldos de Conciliación con signo; mensajes de saldo de Tesorería y de identificación de cobro con `fmtUsd`; tarifa por CBM de Reportes, cargo del cambio de destino, costo de la corrida de un agente (4 decimales) y `usd()` de transportistas con el helper; contrato de salida |

### 16.2 Cambios visibles notables

Además del cambio general a `1.234,50`, con «—» para lo no válido (decisión 8 A):

- **Estado de resultados:** antes pintaba `$` + `Math.abs` en todas las filas, así
  que una pérdida se veía positiva. Ahora lo que resta sale `-$1.234,50` y la
  utilidad bruta o neta negativa conserva su signo (`-$634,50`).
- **Conciliación (cierre):** la tira de saldos mostraba `Math.abs`; un saldo
  bancario sobregirado se veía positivo. Ahora el saldo inicial, el final y la
  diferencia conservan el signo (`-$1.234,50`), también en el KPI «Tira de
  saldos»; créditos y débitos siguen con su signo fijo (`+$`, `-$`). Los `−`
  (U+2212) de Contabilidad pasan a guion ASCII.
- **Libro mayor:** el saldo negativo en paréntesis lleva el `$` dentro: `($1.234,50)`.
- **Compactos del Dashboard:** `$2.0K` pasa a `$2K`; el negativo, de `$-2.0K` a `-$2K`.
- **KPI de SENIAT:** `$1.2K` pasa a `$1,2K`; desde un millón, `$1,25M` (antes `$1,250K`).
- **Porcentajes con coma:** `16,00%`, `40,0%`, `1,25%`.
- **`fmtNumero` agrupa desde 4 cifras:** `1.234` (antes `toLocaleString("es-VE")`
  daba `1234`, ICU no agrupa 4 cifras en `es-VE`). Lo mismo `usd()` de
  transportistas: `$1.234,50`.
- **Totales de extractos importados (Financiero China):** 2 decimales; antes podían salir 3.
- **Mensajes de error con montos** (pago sobre el saldo en Cobranzas,
  Tesorería y al identificar un cobro; asiento que no balancea): `$1.234,50`.

### 16.3 Contrato de salida

`lib/shared/__tests__/cifras-salida-contract.test.ts`, al estilo de
`app/studio/_components/__tests__/fechas-contract.test.ts`. Recorre `app/`,
`lib/` y `components/` (sin pruebas) y cuenta por archivo, sin comentarios:

- `enUS`: el literal `"en-US"` fuera de fechas (`Intl.DateTimeFormat`,
  `toLocaleDateString`, `toLocaleTimeString`, que rige la SDD-0660). Cubre
  `toLocaleString("en-US")`, `Intl.NumberFormat("en-US")`, el `"en-US"` de un
  ternario por idioma y `locale: "en-US"` pasado a `formatCbm`.
- `dolar`: `$${` en una plantilla, el `$` escrito a mano delante de una cifra interpolada.

Fuera del recorrido: los formateadores (`lib/shared/cifras.ts`, `lib/money.ts`)
y los lectores de archivos ajenos de §6 (`lib/studio/fx/bcv-parser.ts`,
`lib/studio/partner-finance/statement-parser.ts`,
`lib/studio/document-import/extract.ts`); la prueba exige que existan.

**Lista congelada al 2026-12-01: 30 archivos, 29 `enUS` y 29 `dolar`.** Falla
si aparece un archivo nuevo, si uno de la lista suma, o si uno bajó y su cuenta
no se actualizó. Ninguno es del Studio en pantalla:

| Fase | Archivos (cuenta `enUS`/`dolar`) |
|---|---|
| 5 · impresos y PDF | `fiscal/_components/FiscalClient.tsx` (1/0), `fiscal/_components/WithholdingsView.tsx` (1/0), `lib/studio/pdf/factura-pdf.tsx` (1/0), `pdf-doc.tsx` (1/0), `recibo-pdf.tsx` (1/0), `lib/studio/receipts/receipt-template.ts` (1/0) |
| 5 · WhatsApp, correos y avisos | `lib/studio/quote-types.ts` (0/5), `lib/studio/estimado-lead-notify.ts` (0/3), `lib/portal/referral-invite.ts` (0/2), `lib/news/ceo-brief.ts` (0/2), `lib/studio/agents/runtime/errors.ts` (0/2) |
| 5 · textos que se guardan en la base | `app/studio/(app)/cn/actions.ts` (0/1), `app/studio/(app)/cotizador/actions.ts` (0/1), `lib/studio/destination-change.ts` (0/1) |
| 6 · enlace de proveedores (decisión 10) | `app/p/[token]/provider-format.ts` (1/0), `app/p/[token]/PackingListFormSection.tsx` (4/0) |
| 6 · Portal | `app/portal/(app)/compras/[code]/page.tsx` (2/0), `compras/[code]/_components/PackingListDelProveedor.tsx` (2/0), `envios/[code]/_components/PortalShipmentDetailNorte.tsx` (1/0), `facturas/[code]/aceptar/page.tsx` (1/0), `facturas/[code]/_components/PendingInvoiceGate.tsx` (1/0), `app/portal/_components/ReferralShareActions.tsx` (0/1) |
| 6 · móvil | `app/m/erp/_components/MobileErpClient.tsx` (0/1) |
| 6 · web pública e importador de documentos | `lib/calculadora.ts` (0/3), `lib/public/cotizador-flete.ts` (1/1), `components/CalculadoraForm.tsx` (1/5), `components/FclCalculator.tsx` (1/1), `components/TarifasTabs.tsx` (1/0), `components/document-import/DocumentCalculator.tsx` (3/0), `components/document-import/DocumentEditor.tsx` (4/0) |

Mutantes, medidos sobre la cabeza de esta rama: una ocurrencia `$${` nueva en
`lib/studio/treasury/types.ts` (no listado) → rojo en `nuevos`; quitar una de
`lib/studio/quote-types.ts` (listado) → rojo en `desactualizados`; sumar un
`toLocaleString("en-US")` a `FiscalClient.tsx` → rojo en `crecieron`.

Recorre también los archivos de apoyo de `__tests__/` (casos y fixtures); solo
salta `*.test.*` y `*.spec.*`. Incluirlos no cambió la cuenta. Para quitar
comentarios recorre el código y salta cadenas, plantillas (con `${…}`
anidados) y expresiones regulares, así un `//` dentro de una URL o un regex no
corta la línea; la prueba lo fija con casos propios.

Límites del contrato (no los detecta; los dos primeros quedan fijados como
«no cuenta» en la prueba del patrón):

- `"$" + n.toFixed(2)`: el `$` concatenado, no en plantilla.
- `toLocaleString()` sin idioma (toma el del equipo) o con `"en"`.
- `toFixed` en pantalla en general (tiene usos internos legítimos: valores de
  campos, claves, geometría SVG).
- Un `$` suelto en JSX delante de `{cifra}`.
- `toLocaleString("es-VE")` sin agrupar (`1234`).
- En el texto de JSX, un apóstrofo (`Don't`) o un `//` pueden ocultar el resto
  de esa línea; solo puede bajar la cuenta.
- Una `/` se toma como regex tras un signo de puntuación o tras las palabras
  clave `return`, `typeof`, `case`, `in`, `of`, `void`, `delete`, `throw`,
  `new`, `yield`, `await`, `instanceof`, `else` y `do` (con casos en la prueba:
  `return /a\/\/b/`). Tras cualquier otra palabra o un `)` se toma como división;
  un regex en ese contexto (raro, p. ej. tras `if (…)` sin llaves) puede ocultar
  el resto de su línea y solo bajar la cuenta.

Esos casos los cubrieron las búsquedas de cada grupo (ver los handoffs de la fase 4).

### 16.4 Lo que queda para las fases 5 y 6

- **Fase 5:** libros y comprobantes impresos de Fiscal (`PrintLayout`), PDF
  (factura, estado de cuenta, recibo) y recibo imprimible de cobranza
  (decisión 4 de §9); CSV y Excel (decisión 9; `buildCostingCsv`, libros
  SENIAT, retenciones, `reports/builder-types`); correos (`invoice_overdue`
  con `total_usd` en `cobranzas/actions.ts`, estimado web, referidos, aviso de
  pago reportado); WhatsApp del estimado (`buildQuoteBreakdown`, con volumen en
  `toFixed(3)`); recordatorios de cobranza (`RecordatoriosDrawer`); el resumen
  del CEO y los mensajes del presupuesto de agentes; las notas que se guardan en la base.
- **Fase 6:** Portal, móvil, enlace de proveedores (decisión 10), calculadoras
  y cotizador de la web pública, importador de documentos.
- **Pasada de medidas (sin fase asignada):** peso y CBM de las filas del packing
  list del Studio (`Num`, 2 y 3 decimales fijos) siguen sin `fmtMedida`.
- `usdConSigno` de transportistas conserva el `−` (U+2212) delante del `$`; no
  se cambió para no mover un signo visible sin decisión.

### 16.5 Estado de la condición de §15.3.1

- **Fase 4:** cerrada en código cuando el tren #850 y esta PR entren a `main`.
  Los tres pendientes que listaba §15.3.1 (`embarques-sin-facturar/page.tsx`,
  `SinFacturarCard.tsx`, `TesoreriaClient.tsx`) entraron con #846 y #848.
- **Falta para poder publicar:** las salidas de §15.3 que ya cambiaron con la
  fase 3 sin tocar sus archivos (correo y Telegram del pago reportado, correo
  de resolución, WhatsApp del estimado, rendición imprimible, WhatsApp del
  recibo del empleado) deben cerrarse en la fase 5/6 **o devolverse a su
  formato viejo**; esa decisión es del Director. El PDF de estado de cuenta y
  los impresos fiscales quedan en `1,234.50` hasta la fase 5 y la decisión 4,
  aceptado por el Director el 2026-12-01.
- Fusionar y publicar siguen pidiendo cada uno su autorización.

### 16.6 Allowlist exacta

Grupo A, #848 (`SoftAgentes/0687-fase4-a-finanzas`), 33 archivos:

- `.agents/handoffs/sdd-0687-fase4-a-finanzas-20261201.md`
- `app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx` (ancla del mutante, commit del Director `54d9fa7e4`)
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.pista.test.ts`
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.tsx`
- `app/studio/(app)/cobranzas/_components/IdentifyPaymentDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/PendingReportsNotice.test.tsx`
- `app/studio/(app)/cobranzas/_components/PendingReportsNotice.tsx`
- `app/studio/(app)/contabilidad/__tests__/cierre-excepcion-pantalla.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/cifras-signos.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/format.test.ts`
- `app/studio/(app)/contabilidad/__tests__/por-contabilizar.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/reportes-tab.test.tsx`
- `app/studio/(app)/contabilidad/_components/ActivosFijosTab.tsx`
- `app/studio/(app)/contabilidad/_components/AssetDrawer.tsx`
- `app/studio/(app)/contabilidad/_components/ConciliacionTab.tsx`
- `app/studio/(app)/contabilidad/_components/EntryDrawer.tsx`
- `app/studio/(app)/contabilidad/_components/LibroDiarioTab.tsx`
- `app/studio/(app)/contabilidad/_components/LibroMayorTab.tsx`
- `app/studio/(app)/contabilidad/_components/LineMatchDrawer.tsx`
- `app/studio/(app)/contabilidad/_components/ReportesTab.tsx`
- `app/studio/(app)/contabilidad/_components/StatementDrawer.tsx`
- `app/studio/(app)/contabilidad/_components/format.ts`
- `app/studio/(app)/contabilidad/actions.ts`
- `app/studio/(app)/facturacion/[code]/page.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/_components/StudioInvoicePaymentReports.tsx`
- `app/studio/(app)/tesoreria/_components/BillDrawer.tsx`
- `app/studio/(app)/tesoreria/_components/TesoreriaClient.cxp-saldada.test.tsx`
- `app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx`

Grupo B, #847 (`SoftAgentes/0687-fase4-b-fiscal-china`):

- `.agents/handoffs/sdd-0687-fase4-b-fiscal-china-20261201.md`
- `app/studio/(app)/financiero-china/_components/ChargesTab.tsx`
- `app/studio/(app)/financiero-china/_components/ClaimOffsetsTab.tsx`
- `app/studio/(app)/financiero-china/_components/ConversionsTab.tsx`
- `app/studio/(app)/financiero-china/_components/CreditNoteDrawer.tsx`
- `app/studio/(app)/financiero-china/_components/ImportStatementDrawer.tsx`
- `app/studio/(app)/financiero-china/_components/LedgerTab.tsx`
- `app/studio/(app)/financiero-china/_components/PartnerAlertsBanner.test.tsx`
- `app/studio/(app)/financiero-china/_components/PartnerAlertsBanner.tsx`
- `app/studio/(app)/financiero-china/_components/ReconciliationTab.tsx`
- `app/studio/(app)/financiero-china/_components/StatementDetail.tsx`
- `app/studio/(app)/fiscal/_components/FiscalClient.tsx`
- `app/studio/(app)/fiscal/_components/WithholdingDrawer.test.tsx`
- `app/studio/(app)/fiscal/_components/WithholdingDrawer.tsx`
- `app/studio/(app)/fiscal/_components/WithholdingsView.tsx`
- `app/studio/(app)/fiscal/_components/cifras-en-pantalla.test.tsx`
- `app/studio/(app)/seniat/_components/CostHelpers.tsx`
- `app/studio/(app)/seniat/_components/CreateFilingDrawer.tsx`
- `app/studio/(app)/seniat/_components/CustomsAgentsTab.tsx`
- `app/studio/(app)/seniat/_components/CustomsFilingsList.tsx`
- `app/studio/(app)/seniat/_components/CustomsKpis.tsx`
- `app/studio/(app)/seniat/_components/CustomsTaxTab.tsx`
- `app/studio/(app)/seniat/_components/FilingDetailDrawer.tsx`
- `app/studio/(app)/seniat/_components/cifras-en-pantalla.test.tsx`

Grupo C, #849 (`SoftAgentes/0687-fase4-c-comercial`):

- `.agents/handoffs/sdd-0687-fase4-c-comercial-20261201.md`
- `app/studio/(app)/clientes/[markbox]/estado-de-cuenta/page.tsx`
- `app/studio/(app)/clientes/_components/DeliveryAddressesCard.tsx`
- `app/studio/(app)/costing/_components/CostEditorDrawer.tsx`
- `app/studio/(app)/costing/_components/CostingClient.sin-tasa.test.tsx`
- `app/studio/(app)/costing/_components/CostingClient.tsx`
- `app/studio/(app)/cotizador/[code]/page.tsx`
- `app/studio/(app)/cotizador/__tests__/cifras-comercial.test.tsx`
- `app/studio/(app)/cotizador/_components/CotizadorClient.tsx`
- `app/studio/(app)/cotizador/_components/QuoteDrawer.tsx`
- `app/studio/(app)/fidelizacion/_components/FidelizacionClient.tsx`
- `app/studio/(app)/fidelizacion/actions.ts`
- `app/studio/(app)/ordenes-compra/_components/OrdenesCompraClient.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx`
- `app/studio/(app)/ordenes-venta/_components/OrdenesVentaClient.tsx`
- `app/studio/(app)/ordenes-venta/_components/OvDrawer.tsx`
- `app/studio/(app)/proveedores/_components/PackingListDrawer.tsx`
- `app/studio/(app)/proveedores/_components/PackingListsTab.tsx`
- `app/studio/(app)/proveedores/_components/ProveedoresClient.tsx`
- `app/studio/(app)/proveedores/_components/ReclamosTab.tsx`
- `app/studio/(app)/proveedores/_components/ScorecardTab.tsx`
- `app/studio/(app)/reclamos/_components/ReclamosClient.tsx`
- `app/studio/(app)/tarifas/_components/ImportRatesDrawer.tsx`
- `app/studio/(app)/tarifas/_components/TarifasClient.tsx`
- `lib/studio/payment-types.ts`
- `lib/studio/price-books/price-book-types.ts`

Grupo D, #846 (`SoftAgentes/0687-fase4-d-reportes-ops`):

- `.agents/handoffs/sdd-0687-fase4-d-reportes-ops.md`
- `app/studio/(app)/dashboard/_components/RecentQuotesCard.tsx`
- `app/studio/(app)/debug/_components/SeaRatesTab.tsx`
- `app/studio/(app)/despacho/_components/ActiveOdsPanel.tsx`
- `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx`
- `app/studio/(app)/despacho/_components/DispatchQueueTable.tsx`
- `app/studio/(app)/despacho/actions.ts`
- `app/studio/(app)/despacho/dashboard/_components/DispatchDashboardClient.tsx`
- `app/studio/(app)/direccion/_components/FinanceHealthCard.tsx`
- `app/studio/(app)/direccion/_components/SinFacturarCard.test.tsx`
- `app/studio/(app)/direccion/_components/SinFacturarCard.tsx`
- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`
- `app/studio/(app)/embarques/_components/FacturarContenedor.tsx`
- `app/studio/(app)/embarques/_components/ShipmentDetailDrawer.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/naviera/_components/AssignCargoDrawer.tsx`
- `app/studio/(app)/naviera/_components/ConsolidationDrawer.tsx`
- `app/studio/(app)/naviera/_components/NavieraClient.tsx`
- `app/studio/(app)/reportes/_components/BuilderView.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.tsx`
- `app/studio/(app)/reportes/embarques-sin-facturar/page.test.tsx`
- `app/studio/(app)/reportes/embarques-sin-facturar/page.tsx`
- `app/studio/(app)/tms/_components/DriversTab.tsx`
- `app/studio/(app)/tms/_components/FleetTab.tsx`
- `app/studio/(app)/tms/_components/GpsLiveTab.tsx`
- `app/studio/(app)/tms/_components/IncidentsTab.tsx`
- `app/studio/(app)/tms/_components/RouteDrawer.tsx`
- `lib/studio/dashboard/__tests__/dashboard-kpi-queries.test.ts`
- `lib/studio/dashboard/dashboard-kpi-queries.ts`
- `lib/studio/dashboard/dashboard-types.test.ts`
- `lib/studio/direccion/__tests__/queries.test.ts`
- `lib/studio/direccion/queries.ts`
- `lib/studio/naviera/__tests__/capacity-guard.test.ts`
- `lib/studio/naviera/types.ts`

Cierre (`SoftAgentes/0687-fase4-cierre`):

- `app/studio/(app)/contabilidad/_components/ConciliacionTab.tsx` (también en A)
- `app/studio/(app)/contabilidad/__tests__/conciliacion-saldos.test.tsx`
- `lib/studio/treasury/types.ts`
- `lib/studio/treasury/__tests__/treasury.test.ts`
- `lib/studio/collections-actions.ts`
- `app/studio/(app)/reportes/_components/ReportesClient.tsx` (también en D)
- `app/studio/(app)/tracking/[id]/_components/ChangeDestinationModal.tsx`
- `app/studio/(app)/admin/agentes/_components/RunAgentModal.tsx`
- `lib/studio/freight-carriers/types.ts`
- `lib/shared/__tests__/cifras-salida-contract.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/sdd-0687-fase4-cierre-20261201.md`

No toca `lib/shared/cifras.ts` ni `lib/money.ts`. No autoriza fusionar,
publicar ni tocar salidas de las fases 5 y 6.

## 17. Enmienda: fases 5 y 6 (2026-12-01)

Integradas en el tren AP en este orden: 5a (#853), 5b (#855), 6a (#854) y
6b (#852). Cada subsección conserva el texto de su PR; solo se renumeraron los
encabezados. Las cuentas del contrato que da cada subsección son las de su PR
contra la lista de §16, no acumuladas.

**Contrato de salida tras las cuatro fases:** `PENDIENTES` queda en **5
archivos, 3 `enUS` y 2 `dolar`** (de 30, 29 y 29 en §16):
`app/studio/(app)/cn/actions.ts` (0/1), `lib/studio/destination-change.ts`
(0/1), `app/p/[token]/provider-format.ts` (1/0) y
`components/document-import/{DocumentCalculator,DocumentEditor}.tsx` (1/0 cada
uno).

### 17.1 Fase 5a: impresos y PDF

Rama `SoftAgentes/0687-fase5a-impresos`, base `SoftAgentes/0687-fase4-cierre`
(PR #851, aún sin fusionar). Fija la allowlist de la parte de la fila 5 de §5
que es papel (§5.1, fila PDF) y registra las decisiones de §9 con que se
implementa. No cambia el estado de la spec.

#### 17.1.1 Decisiones de Sam (2026-12-01)

Textual de Sam, 2026-12-01:

- «Todo a 1.234,50 (Recomendado)»: los PDF de factura y estado de cuenta y los
  libros fiscales impresos cambian con el resto. **Decisión 4: A.**
- «Sí, confirmo la A»: decisiones **3, 5, 7 y 8 de §9: A** (formato único en
  todos los idiomas, tasa con 4 decimales fijos, compactos `$1,2K` · `$1,25M`,
  número no válido «—»). Confirma lo que §15.1 aplicaba «A por defecto».

Las decisiones 9 (CSV y Excel) y 10 (enlace de proveedores) no se tocan aquí.

#### 17.1.2 Qué cambia en el papel

Todo con los formateadores de `lib/shared/cifras.ts`; cada impreso conserva
cómo escribe la moneda.

| Impreso | Antes | Ahora |
|---|---|---|
| PDF de factura y de estado de cuenta (`montoConMoneda`; también sus notas de pagos anulados y sobrepagos) | `USD 1,234.50` · `USD -250.00` · `NaN` → `USD 0.00` | `USD 1.234,50` · `USD -250,00` · `USD —` |
| Abono del estado de cuenta | `-USD 1,250.00` | `-USD 1.250,00` (el guion ASCII delante, como quedó en #844) |
| Recibo de pago del empleado y finiquito (`usd()` de `pdf-doc.tsx`; `recibo-pdf.tsx` deja su copia y usa la compartida) | `$1,234.50` | `$1.234,50` |
| Recibo de cobranza imprimible (`fmtAmount` de `receipt-template.ts`) | `Monto: 1,250.00 USD` | `Monto: 1.250,00 USD` |
| Packing list confirmado (`lib/studio/document-import/pdf.tsx`) | `es-VE` sin agrupar 4 cifras: `1234,5` | `1.234,5`; importes `USD 1.234,50` |
| Libros de Ventas y Compras impresos (`FiscalClient.tsx`) | `12,345.50` · `16.00%` | `12.345,50` · `16,00%` (el mismo formateador de la pantalla) |
| Comprobantes de retención impresos (`WithholdingsView.tsx`) | `1,234.50` · `75.00%` | `1.234,50` · `75,00%` |

Las rutas que delegan en estos documentos (PDF de factura y estado de cuenta
del Portal, recibo del empleado en el móvil) cambian sin tocar sus archivos.
La rendición imprimible ya usaba `fmtAmount` desde la fase 3; solo se corrige
un comentario que decía «en-US». `lib/portal/saldo-de-cuenta.ts` no cambia: ya
recibe el formateador del papel como parámetro.

Los CSV de Fiscal (libros y retenciones) no se tocan: son de la decisión 9.

#### 17.1.3 Contrato de salida

Salen de `PENDIENTES` los seis archivos de la fila «5 · impresos y PDF» de
§16.3: `FiscalClient.tsx`, `WithholdingsView.tsx`, `factura-pdf.tsx`,
`pdf-doc.tsx`, `recibo-pdf.tsx`, `receipt-template.ts`. **Lista congelada:
de 30 archivos, 29 `enUS` y 29 `dolar` a 24 archivos, 23 `enUS` y 29 `dolar`.**

#### 17.1.4 Allowlist exacta

- `lib/studio/pdf/factura-pdf.tsx`
- `lib/studio/pdf/pdf-doc.tsx`
- `lib/studio/pdf/recibo-pdf.tsx`
- `lib/studio/receipts/receipt-template.ts`
- `lib/studio/document-import/pdf.tsx`
- `lib/studio/renditions/printable.ts` (solo un comentario)
- `app/studio/(app)/fiscal/_components/FiscalClient.tsx`
- `app/studio/(app)/fiscal/_components/WithholdingsView.tsx`
- `app/studio/(app)/fiscal/_components/cifras-en-pantalla.test.tsx`
- `lib/studio/pdf/__tests__/estado-de-cuenta-pdf.test.ts`
- `lib/studio/pdf/__tests__/factura-pdf.test.ts`
- `lib/studio/pdf/__tests__/moneda-impresos.test.ts`
- `lib/studio/pdf/__tests__/papel-bd076.test.ts`
- `lib/studio/receipts/__tests__/receipt-template.test.ts`
- `lib/shared/__tests__/cifras-salida-contract.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/sdd-0687-fase5a-impresos-20261201.md`

No toca `lib/shared/cifras.ts` ni `lib/money.ts`, ni correos, WhatsApp,
recordatorios, Telegram, CSV o Excel, Portal, móvil, web pública ni el enlace
de proveedores. No autoriza fusionar ni publicar.

### 17.2 Fase 5b: mensajes que salen del sistema y auditoría de CSV/Excel

**Decisión de Sam, 2026-12-01:** «Todo a 1.234,50 (Recomendado)», que incluye
correos, WhatsApp y recordatorios, con los CSV en número puro (decisión 9 A de
§9), y «Sí, confirmo la A». Rama `SoftAgentes/0687-fase5b-mensajes`, base la PR
de cierre de la fase 4 (#851). No cambia el estado de la spec.

**Mensajes que cambian** (solo el texto que arma el código; las plantillas de
correo guardadas en la base y las migraciones no se tocan):

| Salida | Archivo | Antes | Ahora |
|---|---|---|---|
| Variables del correo «Factura emitida» (`total_usd`, `total_ves`, `bcv_rate`) | `lib/studio/invoice-mail-vars.ts` | `4250.00` · `35.76`; `NaN` → `0.00` | `4.250,00` · `35,7600`; `NaN` → «—» (decisión 8 A) |
| Variable `total_usd` del recordatorio de cobranza (`invoice_overdue`) | `app/studio/(app)/cobranzas/actions.ts` | `1234.50` | `1.234,50` |
| Variables `cbm` y `total_usd` del correo del estimado | `app/studio/(app)/cotizador/actions.ts` | `3.4` · `2720.00` | `3,4` · `2.720,00` |
| Vista previa de plantillas (datos de ejemplo) | `lib/studio/mail-sample-vars.ts` | `4,250.00` · `12.5` | `4.250,00` · `12,5` |
| WhatsApp y PDF del estimado (`buildQuoteBreakdown`) | `lib/studio/quote-types.ts` | volumen `3.400 m³` (`toFixed(3)`) | `3,4 m³` (`fmtMedida`); montos igual (`$2.720,00`) |
| WhatsApp del cotizador de fletes de la web | `lib/public/cotizador-flete.ts` | `US$1,738` | `US$1.738` |
| Correo y Telegram del estimado web al equipo | `lib/studio/estimado-lead-notify.ts` | `$1234.5` · `12.5 m³` | `$1.234,50` · `12,5 m³` |
| Correo y Telegram del packing list del proveedor | `lib/studio/packing-list-notify.ts` | `USD 12345.60` | `USD 12.345,60`; cajas `1.200` |
| Correo de invitación de referidos | `lib/portal/referral-invite.ts` | `$60` · `$37.5` | `$60` · `$37,50` · `$1.000` |
| Brief del CEO por Telegram (sin LLM; el prompt pide el mismo formato) | `lib/news/ceo-brief.ts` | `$1235` · `12.75 CBM` | `$1.235` · `12,75 CBM` |
| Mensaje del presupuesto de agentes excedido | `lib/studio/agents/runtime/errors.ts` | `$1234.5679 / $1000.00` | `$1.234,5679 / $1.000,00` |
| Nota del embarque creado desde un estimado (texto para personas, nadie lo interpreta) | `app/studio/(app)/cotizador/actions.ts` | `Total $2720.00` | `Total $2.720,00` |

Ya coherentes sin cambio: el aviso de pago reportado y su resolución (fase 3,
`formatInvoiceAmount`: `USD 45,50`) y `RecordatoriosDrawer` (fase 4,
`fmtAmount`). Sin cifras: `app/api/cron/portal-cold-reminder/route.ts`,
`app/api/cron/conversation-digests/route.ts` (solo fecha) y
`lib/public/estimado-web.ts` (une el cuerpo que arma la calculadora, la nota y
el código; las cifras del cuerpo las pone `components/CalculadoraForm.tsx`,
fase 6).

**No cambian a propósito:**

- `lib/studio/destination-change.ts`: `parseChangeNote` vuelve a leer la nota
  para sacar el cargo (`fee $80.00`); es formato de máquina.
- `app/studio/(app)/cn/actions.ts`: nota de la recepción al facturar sola; fuera
  del alcance de esta fase, queda en el contrato.
- Los textos ya enviados o guardados conservan su formato (§3).

**CSV y Excel (decisión 9 A).** Auditados `lib/studio/export/{csv,comercial-csv,operativo-csv}.ts`,
`lib/studio/renditions/rendition-csv.ts`, `lib/studio/accounting/libro-control.ts`,
`lib/studio/audit/export-service.ts`, `lib/studio/bitacora/reports.ts`,
`lib/studio/reports/export-csv.ts` (y sus usos en `FiscalClient.tsx` y
`WithholdingsView.tsx`), `app/studio/(app)/gastos/actions.ts`,
`buildCostingCsv` (`lib/studio/costing/ui.ts`), `lib/studio/document-import/export.ts`,
`lib/studio/prealertas/packlist.ts` y `lib/studio/reports/builder-types.ts`:
ninguno escribe una cifra con separador de miles ni con coma decimal; los
montos van como número de máquina (`toFixed`, `round2` o el número crudo). Se
corrigió el comentario vencido de `comercial-csv.ts` (decía que `fmtAmount` da
`2,720.00`). La prueba de §6 es
`lib/studio/export/__tests__/csv-numero-de-maquina.test.ts`: arma once
archivos con sus constructores reales y montos de más de un millón con
centavos, los abre con un lector RFC 4180 propio y comprueba columnas iguales
por fila y montos que se leen como el mismo número. Mutante medido: formatear
los números de `rowsToCsv` con `es-VE` → 3 rojos.

**Contrato de salida.** Bajan 7 archivos: `quote-types.ts` (0/5),
`estimado-lead-notify.ts` (0/3), `referral-invite.ts` (0/2), `ceo-brief.ts`
(0/2), `agents/runtime/errors.ts` (0/2), `cotizador/actions.ts` (0/1) y
`lib/public/cotizador-flete.ts` (1/1). **Lista: 23 archivos, 28 `enUS` y 13
`dolar`** (antes 30, 29 y 29).

**Allowlist exacta de la fase 5b:**

- `app/studio/(app)/cobranzas/actions.ts`
- `app/studio/(app)/cobranzas/__tests__/recordatorio-cifras.test.ts` (fija `total_usd` del recordatorio sin base de datos; mutante `toFixed(2)` → rojo)
- `app/studio/(app)/cotizador/actions.ts`
- `lib/news/ceo-brief.ts`
- `lib/portal/referral-invite.ts`
- `lib/portal/__tests__/referral-invite.test.ts`
- `lib/public/cotizador-flete.ts`
- `lib/public/__tests__/cotizador-flete.test.ts`
- `lib/shared/__tests__/cifras-salida-contract.test.ts`
- `lib/studio/agents/runtime/errors.ts`
- `lib/studio/estimado-lead-notify.ts`
- `lib/studio/export/comercial-csv.ts` (solo el comentario)
- `lib/studio/export/__tests__/csv-numero-de-maquina.test.ts`
- `lib/studio/invoice-mail-vars.ts`
- `lib/studio/__tests__/invoice-mail-vars.test.ts`
- `lib/studio/mail-sample-vars.ts`
- `lib/studio/packing-list-notify.ts`
- `lib/studio/quote-types.ts`
- `lib/studio/__tests__/quote-whatsapp.test.ts`
- `lib/studio/__tests__/mensajes-cifras-fase5b.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/sdd-0687-fase5b-mensajes-20261201.md`

Ojo: el PDF del estimado (`lib/studio/pdf/estimado-pdf.tsx`) usa
`buildQuoteBreakdown`, así que su volumen pasa a `3,4 m³` sin tocar el archivo.
No toca `lib/shared/cifras.ts` ni `lib/money.ts`. No autoriza fusionar ni
publicar.

### 17.3 Fase 6a: Portal del cliente y móvil

Cada fase añade su subsección; esta es la de la fase 6a. Las demás las escriben
sus propios Workers.

Decisión de Sam (2026-12-01): «Todo a 1.234,50 (Recomendado)» y «Sí, confirmo
la A». Rama `SoftAgentes/0687-fase6a-portal-movil`, desde la rama de cierre de
la fase 4 (PR #851); cuando entre a `main`, se trae `main` con merge. La rama
`claude/sdd-0686-fase3-movil-noticias` de §5.2 ya no bloquea: sus cambios en los
cinco archivos de `app/m` están en `main` (diff vacío contra `origin/main`).

**Qué cambia (se ve en el Portal y en el móvil):**

- Compras (`compras/[code]`): valor declarado `USD 1.234,50`; CBM y peso de las
  recepciones con coma decimal y los mismos decimales fijos (3 y 1). Packing
  list del proveedor: cajas, peso, CBM e importes con `fmtNumero`/`fmtAmount`.
  Documento de compra: peso y CBM con `fmtMedida` e importes con `fmtAmount`.
- Envíos (detalle): volumen sin `locale: "en-US"` (`1,022 m³`) y peso con miles.
- Facturas (detalle, comprobante, aceptar, puerta de pendiente): IVA con
  `fmtNumero`; la tasa BCV pasa de `36.50` a `fmtTasa` (`36,5000`, decisión 5
  A); volumen y peso con coma (`1,022 m³ · 408,55 kg`).
- Perfil (direcciones): la entrega por m³ con `fmtUsd` (`$12,50`).
- Referidos: el texto de WhatsApp que comparte el cliente lleva el descuento con
  `fmtUsd` (`$25,00`), igual que la tarjeta de la página.
- Móvil: «Gastos hoy» del ERP móvil con `fmtUsd`; kilos, capacidad, porcentajes
  y calificación del bodeguero y del camionero con `fmtNumero` (agrupan desde
  1.000); CBM del día del operario de China con `formatCbm` (decisión 3 A).
- Recibo del empleado: pantalla y texto de WhatsApp ya salían con `fmtUsd`
  desde la fase 3; una prueba nueva los fija. Cierra la fila del recibo de
  §15.3 y de §16.5 sin cambiar código.

**Se queda a propósito:**

- Placeholders `0.00` de campos `type="number"` (reporte de pago del Portal,
  gasto del ERP móvil, recepción de China): el navegador decide el separador de
  ese tipo de campo (R5); la entrada es de las fases 1 y 2.
- El eco del monto tecleado en el aviso «Gasto … guardado» del ERP móvil y el
  peso tecleado en el resumen de la recepción de China: repiten lo que la
  persona escribió.
- Coordenadas del tracking vivo (`Posición 10.50, -66.90`), geometría SVG y
  `toFixed` de validación (`payment-report-commands.ts`, entrada de las fases 1-2).
- `lib/portal/referral-invite.ts` (correo, fase 5) y
  `lib/portal/cotizacion-request.ts` (texto que se guarda, fase 5).
- `formatInvoiceAmount` conserva `USD 1.234,50` con código de moneda en todo el
  Portal (fase 3); esta fase no lo cambia a `$`.

**Contrato de salida:** salen 7 archivos de `PENDIENTES` (los seis del Portal y
`MobileErpClient`): de 30 archivos, 29 `enUS` y 29 `dolar` a **23 archivos, 22
`enUS` y 27 `dolar`** (antes de sumar lo que bajen las fases 5a, 5b y 6b).

**Allowlist exacta:**

- `app/portal/(app)/compras/[code]/page.tsx`
- `app/portal/(app)/compras/[code]/_components/PackingListDelProveedor.tsx`
- `app/portal/(app)/compras/[code]/_components/PackingListDelProveedor.cifras.test.tsx` (nueva)
- `app/portal/(app)/compras/[code]/documento/DocumentReviewClient.tsx`
- `app/portal/(app)/envios/[code]/_components/PortalShipmentDetailNorte.tsx`
- `app/portal/(app)/facturas/[code]/page.tsx`
- `app/portal/(app)/facturas/[code]/comprobante/page.tsx`
- `app/portal/(app)/facturas/[code]/aceptar/page.tsx`
- `app/portal/(app)/facturas/[code]/_components/PendingInvoiceGate.tsx`
- `app/portal/(app)/facturas/[code]/_components/PendingInvoiceGate.test.tsx`
- `app/portal/(app)/perfil/PortalAddresses.tsx`
- `app/portal/_components/ReferralShareActions.tsx`
- `app/portal/_components/ReferralShareActions.cifras.test.tsx` (nueva)
- `app/m/emp/_components/ReciboTab.cifras.test.tsx` (nueva)
- `app/m/erp/_components/MobileErpClient.tsx`
- `app/m/cn/_components/OperarioHomeClient.tsx`
- `app/m/ve/bodeguero/_components/BodegueroClient.tsx`
- `app/m/ve/camionero/_components/CamioneroClient.tsx`
- `app/m/ve/camionero/_components/CurrentDelivery.tsx`
- `lib/shared/__tests__/cifras-salida-contract.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/sdd-0687-fase6a-portal-movil-20261201.md`

No toca `lib/shared/cifras.ts`, `lib/money.ts`, PDF, correos, CSV, `components/`
ni `app/p`. No autoriza fusionar ni publicar.

### 17.4 Fase 6b: web pública, calculadoras y enlace de proveedores

Cada fase añade su subsección; esta es la de la fase 6b. Las demás las escriben
sus propios Workers.

Decisión de Sam (2026-12-01): «Todo a `1.234,50`» y confirmada la opción A de la
decisión 10 de §9. Rama `SoftAgentes/0687-fase6b-web-proveedores`, desde la rama
de cierre de la fase 4 (PR #851); cuando entre a `main`, se trae `main` con merge.

**Qué cambia (se ve en la web pública):**

- `/tarifas` (`TarifasTabs`), calculadora LCL (`CalculadoraForm`) y FCL
  (`FclCalculator`): montos con `fmtMonto` (`$1.234,50`; sin decimales en las
  filas enteras, como antes), CBM con `fmtMedida` y peso con `fmtNumero`. El
  mensaje de peso máximo sin recargo, el badge del embalaje especial y el
  mensaje del mínimo usan el helper. Las props de `/tarifas` siguen viajando
  como número; solo cambia cómo se muestran.
- `UltimoKmCalculator`, `CotizadorFletes` y `CbmExplicador`: el desglose y el
  total pasan a `fmtAmount`/`fmtNumero`; `CbmExplicador` ya agrupaba a mano en
  formato venezolano y ahora usa el helper (mismo resultado, un solo formateador).
- `lib/calculadora.ts`: el texto de «tramo más cercano» y el texto de WhatsApp
  de la calculadora (`Estimado web: US$1.700,00`, `CBM total: 2,125 m³`, peso con
  `fmtNumero`) usan el helper, para que el CBM no se lea como miles junto al
  monto. En el formulario, los m³ y kg del desglose y de las dimensiones también
  pasan por `fmtMedida`/`fmtNumero`. Es texto que
  lee una persona del equipo; no es dato máquina.
- Importador de documentos (`DocumentCalculator`, `DocumentEditor`): en
  español usa el formateador único; **zh y en conservan el formato de su
  idioma** (`1,234.50`), igual que el enlace de proveedores (decisión 10 A).
  Antes el español usaba `es-VE` de ICU, que no agrupa 4 cifras (`1234`).
- Placeholders de inputs: sin miles (no se tocaron; ninguno los tenía).

**Enlace de proveedores (decisión 10 A):** `provider-format.ts` conserva el
idioma del proveedor (`zh-CN`, `es-ES`, `en-US`); solo se le añadió
`providerIntlLocale` para no repetir el ternario. `PackingListFormSection` usaba
`en-US` fijo sin mirar el idioma: ahora cantidad, monto, peso y CBM de la tabla
del packing list siguen el idioma del proveedor (vía `provider-format.ts`). Se
eligió eso, y no el formateador único, porque la decisión 10 A dice que el
enlace conserva el idioma del proveedor: uno en español ve `1234,50` (`es-ES`
no agrupa 4 cifras) y `12.345,50`; uno en inglés o chino, `1,234.50`. Un proveedor
en español ve entonces `1234,50` en el enlace mientras el importador muestra
`1.234,50`; es coherente con la decisión 10 A y se unifica solo si Sam elige B. Si Sam elige la B
después, basta cambiar `provider-format.ts` y el CBM de esa tabla.

**Contrato:** la lista congelada baja de 30 a 25 archivos, de 29 a 17 `en-US` y
de 29 a 20 `$${`. Salen `PackingListFormSection.tsx`, `lib/calculadora.ts`,
`CalculadoraForm.tsx`, `FclCalculator.tsx` y `TarifasTabs.tsx`; los dos del
importador bajan a 1 `en-US` cada uno (el de zh/en).
`lib/public/cotizador-flete.ts` queda en la lista: es de otro Worker.

**Allowlist exacta:** `components/{TarifasTabs,CalculadoraForm,FclCalculator,CbmExplicador,CotizadorFletes,UltimoKmCalculator}.tsx`,
`components/document-import/{DocumentCalculator,DocumentEditor}.tsx`,
`components/CalculadoraForm.minimo-bateria.test.tsx`, `lib/calculadora.ts`,
`__tests__/calculadora.test.ts`, `app/p/[token]/{PackingListFormSection.tsx,provider-format.ts,provider-format.test.ts}`,
`lib/shared/__tests__/cifras-salida-contract.test.ts`, esta spec y
`.agents/handoffs/sdd-0687-fase6b-web-proveedores-20261201.md`. No toca
`lib/shared/cifras.ts` ni `lib/money.ts`.

## 18. Residuos del recorrido visual (2026-12-01)

El recorrido visual sobre `main` 7aa80a701 encontró cifras que se mostraban
crudas: un número interpolado sin formateador (`36.5`, `3.4`, `×1.5`). El
contrato de salida (§6) no las ve porque no usan `en-US` ni `$${`. Se aplica la
decisión de Sam del 2026-12-01 («Todo a 1.234,50», opción A, tasa `36,5000`).

**Corregido.** Cambia lo que se ve; inputs, payloads, CSV y las cifras guardadas
no cambian. Una excepción de texto: los avisos del plan de carga
(`lib/shared/estiba-plan.ts`) se guardan tal cual en `consolidation_plans.result`
(`app/studio/(app)/naviera/plan-actions.ts`). Los planes nuevos guardan el
mensaje con coma (`67,5 CBM`) y los ya guardados conservan el punto (`67.5 CBM`).
Ninguna lógica lee las cifras de ese texto (`privacidad-cn.ts` solo oculta el
nombre del cliente en el mensaje); cambia el texto del aviso, no las cifras
guardadas (`cbmUbicado`, `cbm` de cada paso).

| Archivo | Antes | Ahora |
|---|---|---|
| `lib/studio/pdf/factura-pdf.tsx` | `Tasa aplicada: 36.5`; cantidad `3.4` | `fmtTasa` → `36,5000`; `fmtMedida` → `3,4` |
| `lib/studio/pdf/finiquito-pdf.tsx` | `7.5 días` | `fmtNumero` → `7,5 días` |
| `components/CalculadoraForm.tsx` | insignia `×1.5` de «Lleva baterías» | `fmtNumero` → `×1,5` |
| `components/LlenadoCalculator.tsx` | `Ocupas 12.5 de 68 CBM` | `fmtMedida` → `12,5` |
| `app/portal/(app)/facturas/[code]/page.tsx` | `3.4 × USD …` | `fmtMedida` |
| `app/portal/(app)/facturas/[code]/aceptar/page.tsx` | ídem | `fmtMedida` |
| `app/portal/(app)/facturas/[code]/comprobante/page.tsx` | cantidad cruda | `fmtMedida` |
| `app/portal/(app)/club/page.tsx` | `Meta: 12.5 m³` y «Tu volumen» | `fmtMedida(…, "m³")` |
| `app/studio/(app)/facturacion/[code]/page.tsx` | cantidad cruda | `fmtMedida` |
| `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx` | `· tasa 36.5`; `IVA 16%` sin formateador | `fmtTasa` → `36,5000`; `fmtNumero` |
| `app/m/cn/nueva/_components/NuevaRecepcionClient.tsx` | resumen `12.5 kg` | `fmtMedida(…, "kg")` |

Segunda tanda (pedida por el Director el mismo día, mismo defecto):

| Archivo | Antes | Ahora |
|---|---|---|
| `lib/shared/estiba-plan.ts` | avisos `67.5 CBM supera el techo… de 66.4`, `(12.5 CBM) para el próximo contenedor` | `fmtMedida` → `67,5`, `66,4`, `12,5` |
| `app/studio/(app)/tesoreria/_components/BillDrawer.tsx` | `VES @ 36.5` | `fmtTasa` → `@ 36,5000` |
| `app/studio/(app)/naviera/_components/AssignCargoDrawer.tsx` | capacidad y CBM de la línea crudos | `fmtMedida` |
| `app/studio/(app)/naviera/_components/ConsolidationDrawer.tsx` | `{t.cbm_capacity} CBM` | `fmtMedida` |
| `app/studio/(app)/naviera/_components/ContainerPlanView.tsx` | CBM ubicado, título de la banda y cabecera accesible | `fmtMedida` |
| `app/studio/(app)/naviera/_components/NavieraClient.tsx` | capacidad `/{cap.cbm} CBM` | `fmtMedida` |
| `app/studio/(app)/naviera/_components/PlanCargaCard.tsx` | `{d.cbm} CBM` | `fmtMedida` |
| `app/studio/(app)/despacho/reglas/_components/RulesClient.tsx` | `{weight_kg} kg` | `fmtNumero` |
| `app/studio/(app)/despacho/_components/CreateOdDrawer.tsx` | capacidad del camión en kg y cbm (selector y barras de peso y volumen) | `fmtNumero` / `fmtMedida` |
| Portal `facturas/[code]/{page,aceptar/page,comprobante/page}.tsx` y Studio `facturacion/[code]/page.tsx` | alícuota de IVA con `{ max: 0 }` (16,5 → 17) | `{ max: 2 }` → `16,5` |

**Se dejó a propósito:**

- Placeholders de inputs (`36.50`, `7.20` en la tasa del drawer): son de
  edición y la opción A acepta punto o coma.
- `{dims.cajas}` en la calculadora: eco del entero que tecleó la persona.
- Coordenadas `Posición 10.50, -66.90` del Portal: formato geográfico; la coma
  separa latitud y longitud.
- Porcentajes, días de mora y tasa de cobro que ya llegan redondeados a entero
  (`Math.round`): no llevan decimales.
- Conteos de cajas (`boxes_total`, `cajas`): enteros.
- `fmtNumero(stats.convRate, { max: 0 })` de Fidelización y
  `fmtMonto(ivaPreview, { max: 0 })` del SENIAT: no son alícuotas de IVA.

**Pruebas que lo fijan** (cada una falla con el formato viejo; 13 casos en la
primera tanda y 14 en la segunda):
`lib/shared/__tests__/estiba-plan.test.ts`,
`lib/studio/pdf/__tests__/{factura-pdf,finiquito-pdf}.test.ts`,
`components/CalculadoraForm.minimo-bateria.test.tsx`,
`components/LlenadoCalculator.cifras.test.tsx`,
`app/studio/(app)/facturacion/_components/InvoiceDrawer.tasa.test.tsx` y
`lib/shared/__tests__/cifras-residuos-recorrido-contract.test.ts` (lee la fuente
de las páginas de servidor, del paso del móvil y de las pantallas de Naviera,
Despacho y Tesorería, que no se montan solas).

**Contrato:** la lista congelada de §6 no cambia (ninguno de estos archivos
estaba en ella). No toca `lib/shared/cifras.ts` ni `lib/money.ts`.

**Allowlist exacta:** los 11 archivos de la primera tabla, los 9 primeros de la
segunda (los de IVA ya están en la primera), las 7 pruebas de arriba, esta spec
y `.agents/handoffs/sdd-0687-residuos-recorrido-20261201.md`.

## 19. Detalles menores del recorrido visual (2026-12-01)

Sam dijo «sí» a una PR rápida con cuatro detalles. Sin cálculos, migraciones ni RLS; los montos en VES con `$` van en otra tarea.

1. **Tasas de cambio (Administración):** la tasa vigente sale con `fmtTasa` (`36,5000`), no con `toLocaleString`. Archivo: `app/studio/(app)/admin/_components/ExchangeRatesSection.tsx`.
2. **Etiqueta de la tasa en la factura:** «Tasa (BCV)» solo si `invoices.fx_rate_source` es `bcv`; «Tasa (manual)» o «Tasa (de la operación)» según la fuente, y «Tasa aplicada» si no hay fuente. La columna ya existe (SDD-0569): solo se agrega a los `select`. Archivos: `lib/shared/tasa-fuente.ts`, `app/studio/(app)/facturacion/[code]/page.tsx`, `app/portal/(app)/facturas/[code]/page.tsx`, `lib/studio/invoice-queries.ts`, `lib/studio/invoice-types.ts`, `lib/portal/portal-queries.ts`, `lib/portal/portal-types.ts`.
3. **Dirección:** el texto del ingreso dice «cuenta 4.5 (facturas): …» para que el 4.5 se lea como código. Archivo: `lib/studio/direccion/queries.ts`.
4. **Cinta «Entorno de prueba» a 390 px:** bajo 640 px queda como franja (el texto sigue para lectores de pantalla) y ya no tapa el título de la barra del Portal. Archivo: `app/globals.css`.

Pruebas: `lib/shared/__tests__/tasa-fuente.test.ts`, `ExchangeRatesSection.test.tsx`, `app/portal/(app)/facturas/[code]/page.test.tsx`, `lib/studio/direccion/__tests__/queries.test.ts` y `app/studio/_components/__tests__/detalles-recorrido-0687-contract.test.ts`.

## 20. Enmienda: facturas en bolívares, sin `$` ni sumas mezcladas (2026-12-01)

> Reemplazada en lo que se muestra por la §23 (facturas en dólares, con su tasa).

**Decisión de Sam (2026-12-01, textual):** «lo arreglas después, pero no puede
ir con signo de dólar, tiene que ir en bolívares». Encontrado en el recorrido
de prueba sobre `main` 21f9618f; ya estaba así antes del rebrand.

**Defecto:** una factura con `currency = 'VES'` se veía `$5.220,00` en
Facturación (lista, detalle, drawer y reportes de pago) y en Cobranzas (cola,
drawer, «Identificar pago», aviso de reportes), y sus montos se sumaban como
dólares a «Facturado YTD», «Por cobrar» y «Vencido» (Facturación), «Por
cobrar», «Vencido» y «En promesa» (Cobranzas), «Saldo por cobrar» (Dashboard)
y «Por cobrar»/«Vencido» de Reportes → Facturado contra cobrado. En el Portal,
Inicio, Mis facturas y Finanzas mostraban solo la moneda dominante y dejaban
fuera el saldo en la otra.

**Regla (solo presentación y agregación en pantalla):**

1. Una cifra de factura se muestra en SU moneda con el formateador único:
   `$1.234,50` si es USD y el código delante en las demás (`VES 5.220,00`,
   `CNY 300,00`). Es el prefijo que ya usaban el Portal y el estado de cuenta
   del cliente en el Studio; así Studio y Portal coinciden. Nunca `$` para una
   factura VES. Helper: `fmtMontoEnMoneda` en `lib/studio/montos-por-moneda.ts`.
2. Los KPI en dólares suman solo facturas USD. Las demás monedas se suman
   aparte, cada una en la suya y **sin convertir**, y se muestran como
   sub-texto del KPI («Aparte: VES 5.220»). Un vencido solo en otra moneda
   también marca «Requiere cobro».
3. La tasa de cobro de Cobranzas (un porcentaje) pasa a calcularse sobre los
   saldos ya normalizados a USD con la tasa de cada factura (`balanceUsd`,
   SDD-0572), en vez de sobre la suma mezclada. No es una conversión nueva.
   Con casos abiertos y ninguno con tasa no hay con qué medirla: la tasa es
   `null`, la tarjeta muestra «—» (no «Meta cumplida») y avisa «N sin tasa».
4. Portal: «Total facturado», «Pagado» y «Saldo pendiente» (Mis facturas,
   Finanzas) y «Facturado»/«Saldo pendiente» de Inicio traen cada moneda en la
   suya: la dominante grande y las demás debajo. El conteo «N facturas por
   pagar» ya contaba todas las monedas. La nota «Montos en X…» pasa a decir
   que cada monto va en su moneda y no se suman. Inicio simple: «VES 5.220,00 y
   USD 1.000,00».

**No aplica / sin cambio:** Dirección (CxC) ya usa `porCobrarUsd`, normalizado
con la tasa de cada factura (SDD-0572). Reportes → aging y la serie de
facturado contra cobrado ya están normalizados igual. El estado de cuenta del
cliente (Studio y Portal) es un libro de una sola moneda con aviso de otras
monedas, ya con prefijo de moneda. No se tocan cálculos guardados,
migraciones, RLS ni payloads; `lib/shared/cifras.ts` y `lib/money.ts` no
cambian.

**Pruebas que lo fijan** (cada caso nuevo falla con el código anterior, medido
cambiando los fuentes por los de `main` en el worktree: 17 casos en rojo):
`lib/studio/__tests__/invoice-queries.test.ts`,
`lib/studio/__tests__/payment.test.ts`,
`lib/studio/dashboard/__tests__/dashboard-kpi-queries.test.ts`,
`app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`,
`app/studio/(app)/cobranzas/_components/CobranzasClient.monedas.test.tsx`,
`app/studio/(app)/cobranzas/_components/PendingReportsNotice.test.tsx`,
`app/studio/(app)/reportes/_components/ReportesClient.sin-tasa.test.tsx`,
`app/portal/(app)/facturas/page.test.tsx`,
`app/portal/(app)/_components/PortalDashboardNorte.test.tsx`,
`lib/portal/simple/__tests__/bloques.test.ts`,
`lib/portal/__tests__/saldo-de-cuenta.test.ts`.

**Allowlist exacta:** `lib/studio/montos-por-moneda.ts`,
`app/studio/_components/KpiSubOtrasMonedas.tsx`,
`lib/studio/invoice-queries.ts`, `lib/studio/payment-queries.ts`,
`lib/studio/dashboard/dashboard-kpi-queries.ts`,
`lib/studio/reports/{queries,types}.ts`,
`app/studio/(app)/facturacion/[code]/page.tsx`,
`app/studio/(app)/facturacion/_components/{FacturacionClient,InvoiceDetailClient,InvoiceDrawer,StudioInvoicePaymentReports}.tsx`,
`app/studio/(app)/cobranzas/_components/{CobranzasClient,CobranzaDrawer,IdentifyPaymentDrawer,PendingReportsNotice}.tsx`,
`app/studio/(app)/reportes/_components/ReportesClient.tsx`,
`lib/portal/{saldo-de-cuenta,portal-types,portal-queries}.ts`,
`lib/portal/simple/{bloques,cargar}.ts`,
`app/portal/(app)/facturas/page.tsx`, `app/portal/(app)/finanzas/page.tsx`,
`app/portal/(app)/_components/PortalDashboardNorte.tsx`, las pruebas de arriba
más los fixtures que solo suman `otherCurrencies: []`
(`app/portal/(app)/__tests__/inicio-simple-desvio.test.tsx`,
`app/portal/(app)/_simple/__tests__/InicioSimple.test.tsx`,
`app/portal/_components/__tests__/PortalTrackingEnConstruccion.test.tsx`),
el ancla de dos mutantes en
`app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx` (la
misma mutación sobre el texto nuevo), esta spec y `.agents/handoffs/sdd-0687-facturas-ves-en-bolivares-20261201.md`.

## 21. Addendum: facturas de la orden de venta en dólares con su tasa (2026-12-01)

**Decisión de Sam (2026-12-01, textual):** «Sí, prepárala», en respuesta a la
propuesta de una migración pequeña que devuelva también la moneda y la tasa de
cada factura de una orden de venta, para mostrarla en dólares. Aplicarla en
producción pide su OK nominal aparte.

**Defecto:** el drawer de Órdenes de venta listaba las facturas de la orden con
`fmtUsd(inv.total_amount)`. La RPC `sales_order_invoice_refs` (0413) solo
devolvía el monto, sin moneda ni tasa, así que una factura VES salía con `$`.
Quedó anotado como fuera de alcance en la §20.

**Cambio:**

1. Migración `0575_ov_facturas_moneda_y_tasa.sql`: reemplaza la RPC de la
   0413 con la misma firma, seguridad (SECURITY DEFINER, `search_path` vacío),
   filtro de tenant y soft-delete, permiso efectivo de `sales-orders`, tope de
   500 y grants; solo agrega `currency` y `fx_rate` al final del retorno. Como
   cambia el tipo de retorno, va `drop function` (sin cascade) + `create`.
   Se eligió devolver moneda y tasa, y no un `total_usd` calculado en SQL,
   para que la conversión siga en el conversor canónico (`usdOrNull`,
   SDD-0572) con una sola regla de redondeo, y para que la pantalla tenga la
   moneda con que mostrar «Sin tasa». **Preparada, NO aplicada; requiere OK
   nominal de Sam** (runbook `docs/runbooks/aplicar-migraciones-prod.md`).
   Orden migrate-first: sin la 0575 la pantalla se ve como hoy (todo como USD).
2. Pantalla: cada factura se muestra en USD (`usdOrNull` + `fmtUsd`) y debajo
   el original con su tasa (`VES 3.650,00 · tasa 36,5000`); USDT va 1:1. Sin
   tasa se aplica la regla de la §20: el monto en su moneda (`VES 5.220,00`) y
   la etiqueta «Sin tasa», nunca `$`.

**Pruebas que lo fijan:** `supabase/tests/0575_ov_facturas_moneda_y_tasa.test.sql`
(también en PGlite, con control rojo y 10 mutantes:
`lib/studio/__tests__/ov-facturas-moneda-y-tasa.pglite.test.ts`),
`lib/studio/sales-orders/__tests__/monto-factura-ov.test.ts`,
`app/studio/(app)/ordenes-venta/_components/MontoFacturaOv.test.tsx` y
`lib/studio/__tests__/orders-relations-batch.test.ts`.

**Allowlist exacta:** `supabase/migrations/0575_ov_facturas_moneda_y_tasa.sql`,
`supabase/tests/0575_ov_facturas_moneda_y_tasa.test.sql`,
`supabase/migrations-baseline.json` (la espera de la 0575),
`lib/studio/sales-orders/{queries,monto-factura-ov}.ts`,
`app/studio/(app)/ordenes-venta/_components/{OvDrawer,MontoFacturaOv}.tsx`,
las pruebas de arriba, esta spec y `.agents/handoffs/ov-facturas-en-dolares.md`.

### 21.1 Aplicación en producción y cierre (2026-12-02)

- **OK literal de Sam:** «OK nominal: aplica la 0575 (Recomendado)».
- **Aplicada** en el servidor propio por el Director: COMMIT el
  2026-12-02 03:00:28Z, la migración y su fila del ledger en una sola
  transacción. Verificación PASÓ: una fila en el ledger con `name`
  `0575_ov_facturas_moneda_y_tasa`, md5 `81bbd0116605635657672977d9735c96`,
  6726 bytes, cuerpos vivos iguales al repo.
- **Evidencia:** `/srv/ops/evidencias/apply-0575-dtd-cargo-20261202T030027Z`
  (en el VPS).
- **Merge de la #868** a `main`: `8c8289d4d`, 2026-12-02 03:00:34Z, segundos
  después del COMMIT (orden migrate-first cumplido).
- **Cierre (runbook §6):** espera retirada de `pendingBelowCutoff` y archivo
  sellado en `supabase/migrations.lock.json` (sha256 `729abdd1…`, md5 y bytes
  de arriba) con `retirar-espera.mjs`; el `.sql` no se tocó. Los comentarios
  fuera del `.sql` que hablaban de «antes de aplicar la 0575» se reescribieron
  al comportamiento vigente.

## 22. Enmienda: Tesorería en dólares, pantallas y formularios (2026-12-01)

**Principio de Sam (2026-12-01, textual):** «Todo el sistema tiene que ser en
dólares. Si nosotros metemos a un proveedor (como lo hace QuickBooks), por
ejemplo en yuanes, automáticamente está el factor yuanes, pero se convierte a
dólares con una tasa que pongamos. Igual pasa con los bolívares: solamente si
se requiere alguna factura fiscal es que se va a transformar a bolívares.
Mientras tanto, todo el sistema de visualización va a ser en dólares y los
reportes en dólares.» Decisiones del mismo día, vía Dir_DTD: documentos sin
tasa → «Mostrar "Sin tasa"»; formularios «Nueva CxP» y «Registrar pago» →
«Solo dólares», con el modelo QuickBooks de abajo (Sam no lo objetó).

### 22.1 Pantallas (PR #866, ya en `main`)

- Cola de CxP, tab «Pagos», drawer de la CxP y KPI en USD, calculados en el
  servidor con el conversor canónico (`usdOrNull` / `sumarEnUsd`, SDD-0572) y
  la tasa guardada en cada documento. Nada se convierte en el navegador.
- Documento en VES o CNY sin tasa guardada: el monto va en su moneda con su
  símbolo (`Bs. 5.000,00`, `¥700,00`) y la etiqueta «Sin tasa», nunca con `$`;
  queda fuera de los totales en USD y se cuenta aparte («N sin tasa, fuera del
  total»). «Vencido» avisa sus vencidas sin tasa y la alerta se decide con USD
  más ese conteo.

### 22.2 Formularios (esta enmienda)

1. El documento se registra en su moneda (USD, VES, CNY o USDT). Fuera de USD y
   USDT lleva tasa (Bs. o ¥ por USD): la escrita o, si se deja vacía, la
   vigente del catálogo (regla de la SDD-0569, sin cambios). Con la tasa vacía
   el formulario dice cuál se usará («Se usará la tasa vigente: 36,5000 (BCV,
   28/11/2026)»), calcula con ella el equivalente y la envía como
   `fxRate: null`: el servidor congela la vigente con su fuente, fecha e
   `is_override = false`. La escrita va como hoy (`manual`, override).
   La que se anuncia es la misma que congelará el servidor: `page.tsx` pasa
   las 30 filas más recientes de `fx_rates` por moneda (`tasasRecientes`) y el
   cliente aplica la regla exacta de `fx_rate_on` (0495) a la fecha de emisión
   en pantalla (`tasaVigenteEn`): la fecha más reciente <= emisión y, ese día,
   bcv > manual > operacion. Así no se anuncia una tasa con «Fecha Valor»
   posterior (la del BCV de la tarde suele ser el día hábil siguiente) ni la
   de hoy para una CxP con fecha pasada. Si ninguna fila es <= emisión, dice
   «La tasa la fija el servidor al guardar.», sin cifra ni equivalente, y deja
   guardar: el servidor la resuelve o la rechaza en el campo.
2. El campo de monto lleva el símbolo real de la moneda (`$`, `Bs.`, `¥`,
   `USDT`), nunca `$` sobre bolívares o yuanes (`NumericInput` suma `CNY` y
   `USDT`).
3. Debajo del monto se ve, en vivo, el equivalente en USD con `usdOrNull`
   (`≈ $1.000,00`).
4. «Registrar pago» contra una CxP en otra moneda: el pago hereda moneda y tasa
   de la CxP (RPC de la 0533, sin cambios). El aviso del abono dice
   «quedan $X (Bs. Y) pendientes»: USD con el original como referencia.
5. Sin tasa no se guarda, y el motivo va debajo del campo. El servidor exige
   alguna tasa, no una escrita a mano (`tasaDelDocumento` + `validateBillInput`,
   SDD-0569, sin cambios): en «Nueva CxP» solo se bloquea si no hay ni tasa
   escrita ni ninguna fila del catálogo de esa moneda; el formulario no llama al servidor,
   lleva el foco al campo de la tasa (`aria-invalid` + `aria-describedby`) y un
   `Aviso` de error junto al botón lo anuncia. En «Registrar pago» la acción
   `registerPaymentFor` rechaza, antes de la RPC, una CxP en VES o CNY sin tasa
   guardada (`errorPagoSinTasa`, que dice también qué hacer: anularla y
   registrarla de nuevo con su tasa si no tiene pagos; si ya tiene pagos, avisar
   a administración, porque hace falta corregir la tasa de la CxP y hoy no se
   puede desde el Studio: no hay edición de la CxP y Admin › Tasas solo toca
   `fx_rates`); el formulario lo dice en el campo, sin dejar confirmar. Si
   el servidor rechaza el monto, el detalle va en el campo con el foco y el error
   general solo apunta a él. Las acciones devuelven además `fieldErrors`.
6. Placeholders con coma decimal: `0,00` y `ej. 36,50`.
7. **Efecto visual fuera de Tesorería:** `NumericInput` calcula el margen
   izquierdo con el largo del símbolo (`max(30, 20 + 8 × largo)`). Los campos
   en `Bs.` pasan de 30 px a 44 px también en Cobranzas y Facturación
   (`CobranzaDrawer`, `InvoiceDetailClient`, `InvoiceDrawer`); los de `$` no
   cambian.

**No cambia:** lo que se guarda (monto en la moneda del documento, `fx_rate`
congelada), el asiento contable ni las RPC. Sin migraciones.

**Pruebas:**
`app/studio/(app)/tesoreria/_components/BillDrawer.formularios-en-dolares.test.tsx`
y dos casos nuevos en `lib/studio/treasury/__tests__/treasury-payments.test.ts`.
Mutantes que deben fallar: guardar sin tasa (cliente y servidor), `$` sobre
VES/CNY, equivalente mal convertido, mandar la vigente como escrita, bloquear
con vigente, perder el foco o el `aria-describedby`, repetir el error arriba y
el mensaje sin salida.

**Allowlist exacta (22.2):**
`app/studio/(app)/tesoreria/_components/{BillDrawer.tsx,monto-en-usd.ts,BillDrawer.formularios-en-dolares.test.tsx}`,
`app/studio/(app)/tesoreria/{actions.ts,page.tsx}`, `lib/studio/fx-rates.ts`
(`tasasRecientes`, solo lectura) y su prueba `lib/studio/__tests__/fx-rates.test.ts`,
`app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx`,
`app/studio/_components/ui/NumericInput.tsx`,
`app/studio/(app)/__tests__/avisos-finanzas-contract.test.ts` (BillDrawer pasa
de 2 a 3 avisos),
`lib/studio/treasury/{treasury-actions,types}.ts`,
`lib/studio/treasury/__tests__/treasury-payments.test.ts`, esta spec y
`.agents/handoffs/tesoreria-formularios-en-dolares.md`.

## 23. Enmienda: facturas en dólares, con su tasa (2026-12-01, noche)

**Reemplaza la §20 en lo que se muestra.** La §20 (PR #861) puso las facturas
VES en bolívares; esta enmienda las pasa a dólares.

**Decisión de Sam (2026-12-01, noche):** las facturas en VES de Facturación
(Studio) y del Portal se ven «En dólares, con su tasa»: el equivalente en USD
convertido con la tasa guardada en cada factura (`fx_rate`). Todo el sistema
se muestra en dólares hacia los clientes; los bolívares solo existen en algunos
reportes y en la facturación fiscal, que no se está implementando.

**Principio, textual de Sam (2026-12-01, autorizado como regla y registrado en
[project-rules.md](../../engineering/project-rules.md#dinero-todo-el-sistema-en-dólares)):**
«Todo el sistema tiene que ser en dólares. Si nosotros metemos a un proveedor
(como lo hace QuickBooks), por ejemplo en yuanes, automáticamente está el
factor yuanes, pero se convierte a dólares con una tasa que pongamos. Igual
pasa con los bolívares: solamente si se requiere alguna factura fiscal es que
se va a transformar a bolívares. Mientras tanto, todo el sistema de
visualización va a ser en dólares y los reportes en dólares. Va a haber
algunos reportes que podamos pedir que sean en bolívares o que se reflejen en
yuanes, pero son solo reportes; para eso hay que agregar la información.
Solamente cuando se haga el informe se calcula el dólar, el bolívar o el yuan
como esté.»

**Regla (solo presentación y agregación en pantalla; lo que se guarda no
cambia):**

1. Cada cifra de una factura VES o CNY se muestra en USD con la tasa guardada
   en ESA factura (conversor canónico `usdOrNull`/`sumarEnUsd`, SDD-0572).
   USDT vale 1:1. Nunca la tasa del día. Helper de pantalla:
   `lib/shared/montos-en-dolares.ts` (`fmtDocEnDolares`, `sumarEnDolares`,
   `avisoSinTasa`); en el Portal, `lib/portal/facturas-en-dolares.ts`.
2. **Sin tasa** (misma regla y mismo formato que Tesorería, PR #866): el monto
   va en su moneda original con su símbolo y la etiqueta «Sin tasa»
   (`Bs. 5.220,00 · Sin tasa`, `¥300,00 · Sin tasa`; el símbolo sale de
   `formatCurrency`), nunca con `$` ni `USD`, y queda fuera de los totales en
   dólares con el aviso «Sin tasa, fuera del total: Bs. 5.220,00 (1
   factura)». Un vencido sin tasa sigue marcando «Requiere cobro».
3. KPI del Studio en USD con la tasa de cada factura: Facturación («Facturado
   YTD», «Por cobrar», «Vencido»), Cobranzas («Por cobrar», «Vencido», «En
   promesa»; la tasa de cobro no cambia), Dashboard («Saldo por cobrar») y
   Reportes → Facturado contra cobrado («Por cobrar», «Vencido»).
   `InvoiceKpis.otrasMonedas` y `CollectionKpis.otrasMonedas` pasan a
   `sinTasa`.
4. Portal: las facturas se pasan a dólares UNA vez, al leerlas
   (`listMyInvoicesForPrincipal` → `facturasEnDolares`), así Mis facturas,
   Finanzas, Inicio (Norte y simple), el estado de cuenta y su PDF dicen lo
   mismo. Una factura sin tasa nunca decide la moneda de las cifras (si todas
   están sin tasa, las cifras van en USD en 0 y la deuda aparte). El detalle
   de la factura muestra sus cifras en USD con la tasa de la factura y lo dice
   («Los montos están en dólares, convertidos con la tasa de esta factura»).
5. Estado de cuenta del cliente en el Studio: mismo paso (`filasParaLedger` →
   `facturasEnDolares`); el aviso del libro dice cuántas facturas quedaron
   fuera por no tener tasa (`avisoFueraDelLibro`).

**Se conserva en la moneda de la factura (formularios que escriben o confirman
un monto en esa moneda; cambiarlos altera lo que se guarda o lo que se
compara):** el modal «Registrar cobro» y su aviso de abono
(`InvoiceDetailClient`), el abono parcial del drawer de Cobranzas, el aviso de
reportes pendientes (`PendingReportsNotice`), «Identificar pago», el drawer de
creación de la factura (`InvoiceDrawer`), la revisión de pagos reportados por
el cliente (`StudioInvoicePaymentReports`) y, en el Portal, «Reportar pago»,
la aceptación de la pre-orden y su puerta. Usan `fmtMontoEnMoneda` (sigue en
`lib/studio/montos-por-moneda.ts`, ahora solo para formularios).

**No se cambia sin preguntar (documentos emitidos en la moneda de la
factura):** el PDF de la factura (`/studio/facturacion/[code]/pdf` y
`/portal/facturas/[code]/pdf`) y el comprobante imprimible del Portal
(`/portal/facturas/[code]/comprobante`). Siguen en la moneda de emisión; queda
a decisión de Sam.

**Sin migraciones, RLS ni permisos.** La lista del Portal suma la columna
`fx_rate` a su `select` sobre `invoices` (el detalle ya la leía con la misma
política).

**Pruebas que lo fijan** (mutantes medidos: mostrar la cifra en su moneda
original → 6 casos en rojo; sumar sin convertir → 12; que el Portal no
convierta al leer → 11):
`lib/shared/__tests__/montos-en-dolares.test.ts`,
`lib/portal/__tests__/facturas-en-dolares.test.ts`,
`lib/portal/__tests__/dashboard.test.ts`,
`lib/portal/__tests__/saldo-de-cuenta.test.ts`,
`lib/portal/simple/__tests__/bloques.test.ts`,
`lib/studio/__tests__/invoice-queries.test.ts`,
`lib/studio/__tests__/payment.test.ts`,
`lib/studio/dashboard/__tests__/dashboard-kpi-queries.test.ts`,
`app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`,
`app/studio/(app)/cobranzas/_components/CobranzasClient.dolares.test.tsx`
(antes `CobranzasClient.monedas.test.tsx`),
`app/studio/(app)/reportes/_components/ReportesClient.sin-tasa.test.tsx`,
`app/studio/(app)/clientes/__tests__/estado-de-cuenta.test.ts`,
`app/portal/(app)/facturas/page.test.tsx`,
`app/portal/(app)/facturas/[code]/page.test.tsx`,
`app/portal/(app)/_components/PortalDashboardNorte.test.tsx`, y el ancla de un
mutante en `app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx`
(la misma mutación sobre el texto nuevo).

**Allowlist exacta:** `lib/shared/montos-en-dolares.ts`,
`lib/portal/facturas-en-dolares.ts`, `lib/studio/montos-por-moneda.ts`,
`app/studio/_components/KpiSubSinTasa.tsx` (antes `KpiSubOtrasMonedas.tsx`),
`lib/studio/invoice-queries.ts`, `lib/studio/payment-queries.ts`,
`lib/studio/dashboard/dashboard-kpi-queries.ts`,
`lib/studio/reports/{queries,types}.ts`,
`lib/studio/pdf/estado-de-cuenta-pdf.tsx`,
`app/studio/(app)/facturacion/[code]/page.tsx`,
`app/studio/(app)/facturacion/_components/FacturacionClient.tsx`,
`app/studio/(app)/cobranzas/_components/{CobranzasClient,CobranzaDrawer}.tsx`,
`app/studio/(app)/reportes/_components/ReportesClient.tsx`,
`app/studio/(app)/clientes/[markbox]/estado-de-cuenta/page.tsx`,
`lib/portal/{saldo-de-cuenta,portal-types,portal-queries,statement-ledger}.ts`,
`lib/portal/simple/bloques.ts`,
`app/portal/(app)/facturas/page.tsx`,
`app/portal/(app)/facturas/[code]/page.tsx`,
`app/portal/(app)/facturas/_components/StatementLedgerTable.tsx`,
`app/portal/(app)/finanzas/page.tsx`,
`app/portal/(app)/_components/PortalDashboardNorte.tsx`,
`app/portal/_components/InvoiceRow.tsx`, las pruebas de arriba,
`docs/engineering/project-rules.md`, esta spec y
`.agents/handoffs/facturas-ves-en-dolares.md`.

## 24. Addendum: el PDF de la factura y el comprobante del Portal en dólares, con la tasa (2026-12-02)

**Decisión de Sam (2026-12-01), opción elegida «En dólares, con la tasa»:**
«El PDF muestra los montos en USD convertidos con la tasa de la factura, y una
línea de referencia con el total en Bs y la tasa. No cambia la factura
guardada.» Cierra el pendiente que dejó la §23 («el PDF de la factura y el
comprobante siguen en la moneda de emisión, a decisión de Sam»).

**Regla (solo lo que se imprime; la factura guardada no cambia):**

1. PDF de la factura (`/studio/facturacion/[code]/pdf` y
   `/portal/facturas/[code]/pdf`, el mismo `FacturaDocument`) y comprobante
   del Portal (`/portal/facturas/[code]/comprobante`): cada monto (precio y
   monto de cada línea, base o subtotal, IVA, total, abonado, saldo, lo
   abonado de una anulada y la nota de descuadre) en USD con la tasa guardada
   en la factura, con los helpers de la §23 (`fmtEnDolares`). USDT 1:1; USD
   como antes.
2. Una línea de referencia bajo los totales:
   `Referencia: total Bs. 4.234,00 a tasa 36,5000 Bs./USD (BCV, 31/07/2026)`
   (`¥/USD` en CNY). La fuente sale de `fx_rate_source` y se omite si no se
   guardó. La fecha es la **de la tasa**, `invoices.fx_rate_valid_on` (0495),
   que se llena al emitir (`lib/studio/fx-rates.ts`,
   `facturacion/actions.ts`); si viene null se omite, nunca se sustituye por
   la de emisión. El Portal la lee con el mismo permiso que `fx_rate_source`:
   `invoices` se concede a `authenticated` por tabla (0077, 0407), sin grants
   por columna. Helper: `lineaReferenciaEnMonedaOriginal` en
   `lib/shared/montos-en-dolares.ts`.
3. Sin tasa: cada monto `Bs. 5.220,00 · Sin tasa` y la referencia
   `Referencia: total Bs. 5.220,00 · Sin tasa`; nunca `$` ni `USD`.
4. El pie del PDF y el del comprobante dicen en qué moneda van los montos
   (`pieDeMontosEnDolares`): «Los montos se expresan en USD, convertidos con la
   tasa de esta factura (emitida en VES). Las cifras en USD se redondean por
   renglón; prevalece el total.»; en USDT, «… en USD (factura emitida en USDT,
   1:1).»; en USD, «Los montos se expresan en USD.»; sin tasa, «Factura
   emitida en VES sin tasa de cambio registrada: los montos se expresan en
   VES.».
5. **Redondeo por renglón.** Cada cifra se convierte por separado desde su
   valor en la moneda guardada (precio, monto de la línea, base, IVA, total,
   abonado, saldo), con el redondeo del conversor canónico. Por eso, en USD,
   las líneas pueden no sumar la base, base + IVA puede no dar el total y
   cantidad × precio puede no dar el monto de la línea, por un centavo: con
   tasa 36,5, tres líneas de 10 Bs salen USD 0,27 cada una (suman 0,81) y la
   base de 30 Bs sale USD 0,82. Prevalece el total, convertido de una vez; el
   pie lo dice. No se reparte la diferencia entre renglones: el papel no
   inventa cifras que la factura no tiene.
6. Nota de descuadre de una factura convertida: las dos cifras y la
   diferencia van en la moneda guardada («la suma de las líneas (Bs.
   3.650,10) no coincide con la base de la factura (Bs. 3.650,00); diferencia
   Bs. 0,10»), porque en USD pueden dar lo mismo. En USD conserva su texto.

**Sin cambio:** número de factura, RIF y razón social del emisor, documento
y domicilio fiscal del cliente, Shipping Mark, fechas, estado, el renglón
«Tasa aplicada» del membrete, el campo «Moneda» y los datos para el pago. Los
cálculos de `calcularTotales` (descuadre y saldo) siguen en la moneda guardada:
solo cambia cómo se escriben. Sin migraciones, RLS ni permisos.

**Recibo de cobro** (`/studio/cobranzas/recibo/[code]`): no se toca. No
muestra montos de la factura, solo el monto recibido en la moneda del pago
(«Monto: X VES · Canal: …»), y su texto es copia legal exacta (COPY §2,
`buildReceiptDoc`, con «NO constituye factura fiscal»). Queda a decisión de
Sam si el monto del pago en VES se muestra en USD con la tasa del recibo.

**Textos legales revisados:** ningún texto visible del PDF ni del comprobante
dice que el documento sea fiscal o que deba ir en Bs por exigencia legal. El
comprobante dice «No constituye factura fiscal» (sin cambio). El comentario de
código de `factura-pdf.tsx` llama a la factura «documento fiscal» al explicar
la excepción del RIF del emisor (SDD-0297); no es texto del papel y no se
cambió.

**Pruebas que lo fijan** (mutantes medidos: el papel vuelve a escribir los
montos en la moneda guardada → 3 casos en rojo; el papel sin la línea de
referencia → 2; el comprobante en la moneda guardada → 4; tras la revisión,
la referencia con la fecha de emisión en vez de la de la tasa → 4; el pie sin
la regla del redondeo → 4; la nota de descuadre en USD para una factura
convertida → 1):
`lib/studio/pdf/__tests__/factura-pdf.test.ts` (contenido del documento:
`FacturaDocument` recorrido como árbol de textos),
`lib/shared/__tests__/montos-en-dolares.test.ts`,
`app/portal/(app)/facturas/[code]/comprobante/page.test.tsx`.

**Allowlist exacta:** `lib/studio/pdf/factura-pdf.tsx`,
`lib/shared/montos-en-dolares.ts`, `lib/studio/invoice-queries.ts` y
`lib/studio/invoice-types.ts` (`fx_rate_valid_on` en la lectura),
`lib/portal/portal-queries.ts` y `lib/portal/portal-types.ts`
(`fxRateValidOn` en el detalle),
`app/studio/(app)/facturacion/[code]/pdf/route.ts`,
`app/portal/(app)/facturas/[code]/pdf/route.ts`,
`app/portal/(app)/facturas/[code]/comprobante/page.tsx`, las pruebas de
arriba, esta spec y `.agents/handoffs/pdf-factura-en-dolares.md`.

## 25. Addendum: se cobra en dólares (2026-12-02)

**Completa la §23 en los formularios de cobro.** La §23 dejó los formularios
que escriben un monto en la moneda de la factura; esta sección cambia los de
cobro.

**Decisión de Sam (2026-12-01):** «Se cobra en dólares», con el diseño de la
opción A y **sin migración**. En una factura emitida en VES (o CNY), los
formularios de cobro piden el monto en USD. El servidor lo convierte a la
moneda de la factura con la `fx_rate` guardada en ESA factura (nunca la del
día) y llama a las RPC de cobro existentes (migraciones 0467, 0533 y 0537, sin
tocarlas) con ese monto. El asiento contable queda exactamente en los USD
escritos, porque `round2(round2(u·tasa)/tasa) = u` para tasa ≥ 1: el error del
primer redondeo es como mucho medio centavo de la moneda, que al dividir por
una tasa > 1 queda por debajo de medio centavo de dólar. Con tasa 1 la
conversión de un monto en centavos es exacta desde el primer paso.

**Regla del saldo exacto:**

1. Si el USD escrito es igual al saldo en USD redondeado (saldo en la moneda
   de la factura convertido con su tasa), se manda **el saldo exacto** en la
   moneda de la factura: la factura queda en 0, sin centavos huérfanos (p. ej.
   1.000,00 Bs a 36,5 son 27,40 USD; convertir 27,40 de vuelta daría 1.000,10
   Bs, que excede).
2. Si es menor, se convierte con la tasa de la factura (decimal exacto, mitad
   lejos de cero). Se rechaza el abono si deja un saldo positivo en la moneda
   de la factura que redondea a USD 0,00
   (`abono-deja-saldo-redondeado-a-cero`). El mensaje indica que se ingrese el
   saldo completo. Ejemplo sintético: a tasa 36,50, sobre Bs. 0,55, un abono
   de USD 0,01 se convierte en Bs. 0,37 y dejaría Bs. 0,18, que redondea a
   USD 0,00. Pagando USD 0,02 se liquida por los Bs. 0,55 exactos.
3. Si es mayor, se rechaza y se informa el saldo en USD.

USD y USDT pasan 1:1. Con tasa menor que 1, la ida y vuelta depende del monto.
El abono se rechaza con `no-exacto` si el monto convertido no recupera los
USD escritos al reconvertirlo o no deja un saldo positivo. Si recupera los
USD escritos y deja un saldo cobrable, procede. La liquidación usa la misma
regla de saldo exacto para toda tasa válida. Un `paid` negativo se rechaza
con `monto-invalido`.

**Factura sin tasa (decisión de Sam):** con saldo positivo, el formulario
cobra en la moneda original (`sin-tasa`) con el aviso «Esta factura no tiene
tasa: el cobro se registra en bolívares» para VES, o «Esta factura no tiene
tasa: el cobro se registra en yuanes» para CNY (incluido RMB). Si el saldo es
cero o negativo, ambas funciones devuelven `sin-saldo`. Ese motivo indica que
el formulario debe bloquear el cobro y omitir la alternativa en moneda original.

**Saldo residual existente:** si el saldo en VES o CNY es positivo y ya
redondea a USD 0,00 con una tasa válida, el formulario cobra en la moneda
original, como en el caso sin tasa. El helper devuelve
`saldo-redondea-a-cero`, la moneda, el `saldoFactura` exacto y un aviso que
explica el redondeo. El saldo liquidado o pagado de más queda fuera de esta
vía. La regla afecta al formulario y conserva los asientos existentes.

**Cálculo compartido:** `lib/shared/cobro-en-dolares.ts` expone
`saldoParaCobroEnDolares({ currency, fxRate, total, paid })` para mostrar el
saldo antes de que se introduzca un monto y
`montoDeFacturaDesdeUsd({ usd, currency, fxRate, total, paid })` para
validar/calcular el cobro. Ambos comparten el cálculo del saldo y los motivos
`sin-tasa`, `sin-saldo`, `saldo-redondea-a-cero`, `monto-invalido` y
`moneda-desconocida`. La validación del cobro devuelve
`{ montoFactura, liquida, usdSaldo }` al aceptar, y también puede rechazar con
`excede`, `abono-deja-saldo-redondeado-a-cero` o `no-exacto`. Los dos primeros
rechazos de abono traen `usdSaldo`. La aritmética viene de `lib/shared/fx.ts`.

**Saldo único para los formularios de las PR 2–4:** muestran `usdSaldo` del
helper, que calcula `round2((total − paid) / fx_rate)`. La lista del Portal y
el estado de cuenta parten de convertir y redondear el total y el pagado por
separado (`round2(total / fx_rate) − round2(paid / fx_rate)` por factura).
El orden puede generar un centavo de diferencia por factura. La alineación
de esas vistas queda para un cambio separado después del PDF.

**Conciliación del saldo pendiente en el estado de cuenta (PR #881).** Para
cada factura no anulada con saldo de lectura convertido y sin marca de falta de
tasa, la diferencia de conciliación en USD es
`round2(max(0, saldoDeLectura.neto) − max(0, netoMovimientos))`, donde
`saldoDeLectura.neto` es el neto que entrega la proyección de lectura tras
restar en moneda original y convertir el saldo (cero si la proyección devuelve
`sin-saldo`). `netoMovimientos` es el cargo convertido y redondeado menos el
abono convertido y redondeado. Se aplica el piso a cero a cada lado antes de
restar y se redondea la diferencia con `Math.round(diferencia * 100) / 100`.
El rótulo de diferencia por redondeo aparece únicamente si la diferencia
redondeada es distinta de cero. El saldo pendiente que se muestra también
tiene piso a cero y los avisos de saldo residual y falta de tasa se conservan.

El piso de conciliación solo afecta el texto de lectura. El libro conserva
los movimientos de cargo y abono, su orden, sus importes y el saldo corrido.
El saldo contable sigue siendo el total de cargos menos el total de abonos y
puede ser negativo. El importe y el aviso de sobrepago histórico se conservan.

**Allowlist exacta de la corrección de conciliación (PR #881):**

- `lib/portal/statement-ledger.ts`
- `lib/portal/statement-ledger.test.ts`
- `.agents/handoffs/sdd-0687-estado-sobrepago.md`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`

**Plan en 4 PR, todas por el carril con revisión previa** (tocan cobros):

1. Cálculo compartido (esta sección, `cobro-en-dolares.ts` y sus pruebas). No
   cambia ninguna pantalla.
2. Studio: «Registrar cobro» y el abono de Facturación (`InvoiceDetailClient`)
   y el abono parcial del drawer de Cobranzas.
3. Studio: «Identificar pago», «Revisar pago reportado»
   (`StudioInvoicePaymentReports`) y el aviso de reportes pendientes
   (`PendingReportsNotice`).
4. Portal: «Reportar pago».

**Caso abierto (no pedido):** un pago sin referencia registrado en USD contra
una factura VES no se reconvierte; se resuelve anulándolo y registrándolo como
cobro de la factura. Automatizarlo sería una PR 5 opcional, con migración, que
nadie pidió.

**Pruebas que lo fijan:** `lib/shared/__tests__/cobro-en-dolares.test.ts` (ida
y vuelta con 4.000 casos de tasas entre 1 y 1.000, saldo exacto con 2.000
saldos, exceso, USD/USDT 1:1, avisos sin tasa, saldos cero o negativos sin
tasa en ambas funciones, residuales y su límite de medio centavo, orden del
redondeo, tasas inferiores a 1 y entradas inválidas).
Mutantes de la implementación original:
quitar la regla del saldo exacto → 2 en rojo; redondear hacia abajo → 2;
dividir en vez de multiplicar → 3; no rechazar el exceso → 1; USDT no 1:1 → 2;
sin tasa que convierte → 7.

**Allowlist exacta de la PR 1:** `lib/shared/cobro-en-dolares.ts`,
`lib/shared/fx.ts` (solo el comentario de `deUsdAMoneda`),
`lib/shared/__tests__/cobro-en-dolares.test.ts`, esta spec y
`.agents/handoffs/cobros-en-dolares-1-calculo.md`.
