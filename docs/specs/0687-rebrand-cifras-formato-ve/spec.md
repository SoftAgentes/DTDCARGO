---
sdd: "0687"
title: "Cifras en formato venezolano: punto de miles y coma decimal, al mostrar y al teclear"
status: approved
author: "Claude Worker (Sam)"
created: 2026-11-20
updated: 2026-11-24
supersedes: null
superseded_by: null
related: ["0686", "0688", "0629", "0660", "0667", "0704"]
confidencialidad: interno
---

# SDD-0687 — Cifras en formato venezolano

### Reconciliación de ocho suites · task_317be82512d1

Base `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`, hijo aislado
`rebrand-0687-ocho-tests`. Allowlist: `__tests__/calculadora-deriva-asesor.test.ts`,
`app/studio/(app)/clientes/__tests__/estado-de-cuenta.test.ts`,
`app/studio/(app)/clientes/__tests__/estado-de-cuenta-page.test.tsx`,
`app/studio/(app)/cobranzas/_components/IdentifyPaymentDrawer.moneda.test.tsx`,
`app/studio/_components/KpiMonetario.test.tsx`,
`app/studio/(app)/reportes/__tests__/estado-gerencial-mezclado.test.tsx`,
`lib/studio/__tests__/senales-detalle-pantalla.test.ts`,
`lib/studio/__tests__/invoice-lines-shipment-code.test.ts`, esta spec y
`.agents/handoffs/task_317be82512d1.md`. Se contrastan expectativas visibles con
consumidores, preservando DTO y salida operativa, destinatario de pagos anulados,
sobrepagos, CNY, ausencia frente a cero, total parcial y separación gerencial/contable.
Lectura de líneas exige flags completos y ausencia de código en línea manual.
Baseline nativo: 11 fallos/43 pruebas; final: 47/47 en ocho suites, exit 0,
un worker y sin paralelismo de archivos, tras cesión efectiva de CRM;
sin producto ni cambios en CRM, Contabilidad o Packing.

### Contrato local de salida y paridad · task_e819256e6e2f

Base `9d4a48a8c`, sin producto. Allowlist: `scripts/qa/formato-salida-inventario.mjs`,
`scripts/qa/formato-paridad.mjs`, `scripts/qa/formato-paridad.ts`,
`scripts/qa/fixtures/formato-salida-base.json`,
`scripts/qa/fixtures/formato-icu-referencia.json`,
`scripts/tests/cifras-salida-contract.node.mjs`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/contrato-salida.md`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/inventario-tofixed.json`,
esta adenda y `.agents/handoffs/task_e819256e6e2f.md`.
Contrato de §6 por firmas de sitios AST y multiplicidad, no por saldo global.
Clasificación y límites en `qa/contrato-salida.md`; lista congelada de 75 sitios
revisados y `toFixed` separado. Paridad de ocho APIs reales con NaN por API,
referencia ICU Node y versión web no observable registrada como tal.
Navegador solo en ventana cedida por Director después del build; sin servicios,
instalación, cambios de producto, push ni publicación.

> El mismo monto se lee de dos maneras según la pantalla, y lo que se teclea no siempre se entiende como se ve.
> Sin migraciones y sin datos de producción. Etiquetas: **C** código leído · **M** medido · **I** inferencia · **NV** sin verificar.

## Estado (2026-11-24)

### Tipo específico de preflight del banco · task_edfbb01b6754

Base 776ba57c2. Allowlist previa: `scripts/fixtures/carga-modales-virtual.d.ts` (solo declaración exacta del módulo virtual `fixture:preflight`; nombre distinto del TSX para que TypeScript lo incluya), esta spec y `.agents/handoffs/task_edfbb01b6754.md`. No modificar import, resolver, CSS real, tsconfig ni checks; validar resolución/esbuild contra preflight de Tailwind y tipos nativos focal/completo, sin repetir navegador ni alterar recibos previos.

### Reflujo de modales de carga · task_4a6c5e1086d7

Hijo aislado de 024a368fb y merge normal de f23e5ce6a, baseline compuesto 5955007a0. Allowlist previa: `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.tsx` (solo clases locales y tabIndex del diálogo), `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.module.css`, `scripts/carga-modales-fixture.mjs`, `scripts/fixtures/carga-modales.tsx`, esta spec y `.agents/handoffs/task_4a6c5e1086d7.md`. Reflujo y scroll del panel para Corregir/Partir, código largo literal y motivo, 320 y móvil bajo/200% equivalente de layout, foco hasta primer/último control, Cancelar y retorno. Conservar guardas, payload y acciones. Baseline estático durante build, navegador después de cesión por Director/Clientes, servicios en memoria, sin acciones de negocio ni push.

### Borrador humano WhatsApp · task_c206e384bd86

Clasificación aceptada por el Director: CBM total, Peso total y Estimado web son
lecturas humanas incluidas en la decisión de formato; código de estimado es identificador.
Se elimina la espera autoimpuesta por consumidores externos no medidos.
Allowlist: `lib/calculadora.ts`, `components/FclCalculator.tsx`,
`lib/public/cotizador-flete.ts`, `lib/public/__tests__/cotizador-flete.test.ts`,
`components/Cotizadores.cifras.test.tsx`, `components/Cotizadores.mensaje.test.tsx`,
`__tests__/calculadora.test.ts`, `__tests__/calculadora-sin-peso.test.ts`, esta spec,
`.agents/handoffs/task_8c7f8065a33f.md` y `.agents/handoffs/task_c206e384bd86.md`.
DDP/consolidado comparten constructor: cantidad/peso conservan precisión del Number,
total muestra exactamente dos decimales. Etiquetas, notas, códigos y firma permanecen.
FCL y el análogo de fletes conservan sus redondeos contractuales ya existentes;
solo se localizan cantidades humanas. API estructurada y motor no cambian.

### Inspección complementaria · task_8c7f8065a33f

Sobre `7866d4014`, allowlist: `lib/shared/cifras.ts`, `lib/calculadora.ts`,
`components/FclCalculator.tsx`, `components/Cotizadores.cifras.test.tsx`,
`__tests__/calculadora-cobertura.test.ts`, `lib/shared/__tests__/numero-pantalla.test.ts`,
esta spec y `.agents/handoffs/task_8c7f8065a33f.md`.
Se completa el precio humano de vecina sin cobertura (dos decimales) y los
días FCL. Firma compartida acordada con Worker Reportes: `fmtNumeroPantalla(n,
opciones?: OpcionesNumeroPantalla)`; opciones solo mínimo/máximo de fracciones.
Sin opciones conserva `maximumSignificantDigits: 21` de `95ed5db10`; con fracciones
se omiten cifras significativas y rigen las opciones y defaults de Intl.
La clasificación outbound se completó en task_c206e384bd86: las líneas numéricas
DDP son lectura humana y se localizan. No se encontró parser local y los externos
no medidos son límite de evidencia, sin condicionar la localización autorizada.

### Corte local de cotizadores públicos · task_f6d48f1306fd

Base `62787ff61`, rama hija `SoftAgentes/cifras-0687-tarifas-local`.
Allowlist propia: `components/FclCalculator.tsx`, `components/TarifasTabs.tsx`,
`components/CalculadoraForm.tsx`, `components/CalculadoraForm.minimo-bateria.test.tsx`,
`components/Cotizadores.cifras.test.tsx`, `lib/shared/cifras.ts`, esta spec,
`.agents/handoffs/task_f6d48f1306fd.md`,
`.agents/handoffs/0687-tarifas/observar.cjs` y `.agents/handoffs/0687-tarifas/antes.cjs`.
Formato de pantalla: punto de miles y coma decimal mediante helper compartido;
FCL y cabecera por CBM conservan redondeo entero, desglose conserva centavos
solo cuando existen y CBM adopta el helper de hasta cuatro decimales.
No se modifican tarifas, motor, multiplicación, conversiones, moneda ni destinos.
Entrada decimal de tarifa/CBM/peso/medidas ya acepta ambos separadores mediante
DecimalInput; contenedores FCL conserva su contrato entero >=1.
Validación con datos ficticios, SSR/hidratación/teclado local, sin servicios ni envíos.
El texto de WhatsApp solo se inspecciona localmente; su destino se conserva.
Reparación focal de contratos, task_acdbffb2f30d: base propia `4821a9a72`;
los cinco archivos de pruebas y CobranzasClient coinciden con el corte
`62787ff61` reportado. Allowlist fijada antes de editar:

- `app/studio/(app)/cobranzas/_components/CobranzasClient.abrir.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.bs.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.sin-tasa.test.tsx`
- `app/studio/_components/__tests__/claridad-t5c-contract.test.ts`
- `app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx`
- `docs/specs/0603-claridad-controles/tramo-5c.md` (adenda de tabla semántica)
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_acdbffb2f30d.md`

Sin cambios de producto previstos: pruebas de apertura/foco, DTO reales de
presentación para tasas y fondos, aserciones semánticas y mutantes que afectan
la fila o tarjeta real. Mutaciones de comportamiento se inyectan en el
transformador de un corredor local de prueba, sin editar fuentes productivas.
Inventario de color medido en serie, sin elevar límites de tiempo.
### Carga del embarque: conteos y medidas (task_d46ed0bfff54)

Base aislada 958e89119b00b9bb1c8bed0eae86e67328a27c2a. Allowlist previa: `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.tsx` (solo import y formateadores de presentación), `scripts/carga-conteos-fixture.mjs`, `scripts/fixtures/carga-conteos.tsx`, esta spec y `.agents/handoffs/task_d46ed0bfff54.md`. Usar firma acordada con ctx_d5ff3093f859 de `fmtNumeroPantalla(n, {maximumFractionDigits})` en `lib/shared/cifras.ts`, dependencia inmutable 4f182686ef1487555988625fb7cdb2bda4b0ec55 que integra el Director; no copiar sus consumidores ni modificar helper aquí. Cajas máximo 0 y kg máximo 2, CBM conserva formatCbm (hasta 4, sin relleno). Ausencias conservan raya y códigos se mantienen literales. Validar encabezado, antes/después de corrección y ambas partes, unidades, cero/uno/miles/decimales/ausencia, permisos e inputs con fixture local sin corrección ni partición reales. Sin push ni verify general.

Sam eligió literalmente «$1.234,50 · Más compacto (recomendado)» para importes
USD en pantalla en español el 2026-11-24. Primera adopción local parcial:
filas de Facturación, Cobranzas y vista de Recordatorios, mediante el helper
compartido optativo `fmtUsdPantalla`. No resuelve idioma chino, PDF/impresos,
exportaciones, envíos ni KPI compactos. NaN/ausencias se resuelven solo para
el corte de pantallas descrito en la ampliación siguiente. Sin push, PR, merge ni producción.
Allowlist y evidencia: `.agents/handoffs/task_ece5c79ac6a6.md`.

Ampliación local del 2026-11-24, task_e9624ecfe2a4: identificación explícita
de monedas distintas de USD y lectura completa de Total/Saldo en las dos listas,
incluida la etiqueta de recibidos sin identificar. Antes de editar producto,
se fija esta allowlist exacta para la corrección:

- `app/studio/(app)/facturacion/_components/FacturacionClient.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.cifras.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_e9624ecfe2a4.md`

Ampliación del Director `msg_9590564437cf` y `msg_a84b16642d9a`, antes de editar:

- `lib/shared/importe-pantalla.ts` y `lib/shared/__tests__/importe-pantalla.test.ts`
- `lib/studio/invoice-types.ts` y `lib/studio/invoice-queries.ts`
- `lib/studio/payment-types.ts` y `lib/studio/payment-queries.ts`
- `lib/studio/__tests__/importes-presentacion-lectura.test.ts`
- `app/studio/(app)/cobranzas/_components/RecordatoriosDrawer.tsx`
- `app/studio/(app)/cobranzas/actions.ts` (solo proyección de preview)

Sam eligió literalmente «Mostrar — con la aclaración Importe no disponible»
para este corte, según `msg_9590564437cf`; sustituye la conservación temporal
de inválidos indicada abajo. Cero real USD sigue siendo `$0,00`. Señal de
presentación anterior a coerciones, sin cambiar números canónicos ni envíos.

Se reutilizan TableFrame/Cell para tablas semánticas con scroll propio y
acciones de fila conservadas. USD válido mantiene exactamente `$1.234,50`;
VES/CNY/USDT muestran su código real, sin conversión, conservando dos decimales
y separadores previos. Inválidos muestran la raya y aclaración de §9.8;
la señal de origen se valida antes de presentar un saldo o un agregado.
Sin impresión, envíos, cálculos, datos, instalación, verify ni publicación.

### Tarjetas agregadas: decisión del 2026-11-24

El Director confirmó en `msg_bb48f5144171` que Sam eligió equivalente USD
arriba y desglose por moneda al abrir el detalle. Segundo commit local después
de la reparación `454f856b2`. Cada tarjeta conserva población, período y estado;
se convierte cada documento con su tasa antes de sumar en centavos mediante
`lib/shared/fx.ts`. Los grupos conservan sus importes nativos, incluso con tasas
distintas para la misma moneda. Sin tasa/importe, total completo no disponible;
solo se muestra subtotal calculable con rótulo explícito de parcial. Sin filas
o con ceros reales: `$0,00`. Porcentaje de cobro y totales canónicos sin cambios.

Allowlist exacta de esta ampliación, fijada antes de editar:

- `lib/shared/resumen-monetario-pantalla.ts`
- `lib/shared/importe-pantalla.ts` (opción compartida de código visible en desglose)
- `lib/shared/__tests__/resumen-monetario-pantalla.test.ts`
- `app/studio/_components/KpiMonetario.tsx`
- `app/studio/_components/KpiMonetario.test.tsx`
- `lib/studio/invoice-queries.ts`
- `lib/studio/payment-queries.ts`
- `lib/studio/__tests__/importes-presentacion-lectura.test.ts`
- `app/studio/(app)/facturacion/page.tsx`
- `app/studio/(app)/cobranzas/page.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.cifras.test.tsx`
- `app/studio/(app)/cobranzas/__tests__/hoy-caracas.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_e9624ecfe2a4.md`

Los adaptadores añaden presentación solo por opción explícita de las páginas;
no cambia el contrato de datos numéricos de los consumidores canónicos.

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
| 1 | Símbolo de moneda: A elegida por Sam el 2026-11-24, USD en pantalla en español | `$1.234,50` (elegida literalmente: «$1.234,50 · Más compacto (recomendado)») | `USD 1.234,50` |
| 2 | CBM y peso al teclear (opción A elegida; §2) | Punto o coma decimal; se muestra lo entendido («= 1,234») | Solo coma, igual que el dinero |
| 3 | ERP en chino | Formato único `1.234,50` en todos los idiomas | Cada idioma con el suyo (`12,323.50` en chino) |
| 4 | Factura y estado de cuenta en PDF | Cambian con el resto | Conservan `1,234.50` por ser para el contador |
| 5 | Tasa de cambio, al mostrar | `36,5000` (siempre 4 decimales) | Mínimo 2 y hasta 4 si los hay (`36,50` · `36,5125`). Teclear sigue aceptando hasta 8 en las dos |
| 6 | Separador único al teclear (opción A elegida; §2) | Se acepta como decimal mostrando «= 12,50» | También se rechaza y se pide la coma |
| 7 | KPI compactos de Reportes | `$1,2K` · `$1,25M` | `$1.2K` (el punto se queda en lo compacto) |
| 8 | Ausente/no interpretable: elegida el 2026-11-24 para Facturación, Cobranzas y vista de Recordatorios | «Mostrar — con la aclaración Importe no disponible», visible sin hover; cero real USD `$0,00` | Otros consumidores conservan su alcance pendiente |
| 9 | CSV y Excel exportados | Número real, sin formato (`1234.50`) | Texto con formato `1.234,50` (se lee bien al ojo; Excel en español de Venezuela lo entiende, otros no) |
| 10 | Enlace de proveedores (`app/p/[token]/`) | Conserva el idioma del proveedor (`zh-CN`, `es-ES`, `en-US`) | Formato único `1.234,50` |

La opción A de §2 resuelve la lectura humana de separadores para esta enmienda.
La decisión 1 queda resuelta solo para USD en pantalla en español. Las demás decisiones visuales y fases mantienen sus gates; no se aprueban aquí.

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

## 14. Decisión 5: tasas compactas en Administración y Contabilidad (2026-11-24)

Sam eligió mínimo dos y máximo cuatro decimales para la sección compartida
`ExchangeRatesSection`: `36,50` y `7,2451`. Se redondea únicamente la
presentación; el ingreso conserva hasta ocho decimales, sin cambiar parser,
acciones, cálculos ni valores guardados. Esta aprobación está limitada a esas
dos entradas, no a PDFs ni otros consumidores.

Una tasa ausente, no finita o no positiva muestra `—`, con `tasa no confirmada`.
Una tasa positiva que redondearía a cero a cuatro decimales (menor que
`0.00005`) muestra `<0,0001`; el umbral `0.00005` muestra `0,0001`.

Allowlist exacta de este slice:

- `app/studio/(app)/admin/_components/ExchangeRatesSection.tsx`
- `app/studio/(app)/admin/_components/ExchangeRatesSection.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_40df1472b50f.md`

La aceptación focal cubre entero, fracciones de uno, dos, tres, cuatro y ocho
dígitos, redondeo y acarreo, umbral, ausencia/invalidez y conservación literal
de ocho decimales entregados a la acción simulada. Evidencia y límites en el
handoff propio; no declara completada la spec global ni autoriza publicación.


## 15. Impresos: decisión del 2026-11-24 (task_c9092ee8ace1)

Sam eligió `USD 1.234,50`: código ISO delante, punto de miles, coma decimal
y dos decimales en FacturaDocument y EstadoDeCuentaDocument, incluidas notas
sobre sobrepagos y pagos en anuladas multimoneda. Solo presentación; conserva
signos, códigos, ledger, impuestos, descargas y documentos ya emitidos.
No amplía tasas, cantidades, pantalla, Excel, exportación general ni producción.

Allowlist exacta antes de editar producto:

- `lib/studio/pdf/factura-pdf.tsx`
- `lib/studio/pdf/estado-de-cuenta-pdf.tsx`
- `lib/portal/saldo-de-cuenta.ts` (formateador opcional compatible para notas)
- `lib/studio/pdf/__tests__/factura-pdf.test.ts`
- `lib/studio/pdf/__tests__/estado-de-cuenta-pdf.test.ts`
- `lib/studio/pdf/__tests__/moneda-impresos.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_c9092ee8ace1.md`

Base ab0b4a4bc. Validación focal serial, sin instalar ni carga pesada reservada
al Portal; verify global no ejecutado por esta restricción explícita.
La spec global permanece approved; este corte no completa sus otras fases.

## Decisión 3 — lectura en Studio, 2026-11-24

Sam eligió literalmente «12.323,50 tanto en chino como en español».
Adopción optativa: separadores venezolanos en lectores de Gastos, costo de
conversación y CBM de Almacén CN. Conserva identidad monetaria, signo, escala
y precisión de cada campo; fila monetaria con dos decimales. Fechas y etiquetas
conservan idioma. Sin entrada, parser, cálculo, Portal, enlace del proveedor,
PDF/CSV ni servicios. Reportes conserva su decisión específica $1,200 y
$1,250,000. Inventario y pendientes en el handoff; no declara migrado todo Studio.

Allowlist exacta, fijada antes de editar producto:

- `lib/studio/lectura-numero.ts`
- `app/studio/(app)/gastos/_components/GastosKpis.tsx`
- `app/studio/(app)/gastos/_components/GastosClient.tsx`
- `app/studio/(app)/gastos/_components/ExpenseDrawer.tsx`
- `app/studio/(panel)/ficha-chat/_components/CostoChatCard.tsx`
- `app/studio/(app)/cn/_components/WarehouseKpis.tsx`
- `lib/studio/__tests__/lectura-numero.test.tsx`
- `.agents/handoffs/task_0a814775824d.md`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`

### Precisión posterior vigente de Sam (msg_c8456c14ee66)

La visualización venezolana aplica a todo el sistema, pantalla y papel: importe
completo, punto de miles y coma decimal, precisión según el dato, moneda e idioma
intactos. Sustituye expresamente la excepción anterior de tarjetas USD de Reportes
con comas de miles. Esa sustitución es decisión vigente, no cobertura implementada
en este corte: Reportes, otros consumidores y entradas se coordinan aparte.
La edición humana acepta coma o punto conforme al contrato existente de opción A
y ajusta la presentación al formato venezolano; no cambia aquí el parser ni se
aceptan miles en literales humanos. El transporte de máquina conserva números y
serialización canónica, sin separadores de presentación. PDF/papel también queda
bajo la regla general, con implementación pendiente fuera de esta allowlist.

Allowlist documental de evidencia: `.agents/handoffs/evidencia-lectura-0687/focal-0687.log` y `.agents/handoffs/evidencia-lectura-0687/focal-0687-final.log`.

### Cierre focal task_b8a09812ec4f

Allowlist adicional: `lib/studio/__tests__/ExpenseDrawer.lectura.test.tsx`, `.agents/handoffs/task_b8a09812ec4f.md` y `.agents/handoffs/evidencia-lectura-0687/cierre-exacto.log`. Se permite corregir codificacion y EOF de los artefactos del corte anterior y normalizar logs existentes a UTF-8 conservando hashes previos.

Allowlist exacta de logs adicionales de cierre:

- `.agents/handoffs/evidencia-lectura-0687/cierre-exacto-inicial.log`
- `.agents/handoffs/evidencia-lectura-0687/cierre-exacto-segundo.log`
- `.agents/handoffs/evidencia-lectura-0687/cierre-exacto-tercero.log`
- `.agents/handoffs/evidencia-lectura-0687/cierre-exacto.log`
- `.agents/handoffs/evidencia-lectura-0687/lint-exacto.log`
- `.agents/handoffs/evidencia-lectura-0687/tipos-exacto.log`
- `.agents/handoffs/evidencia-lectura-0687/tipos-inicial.log`
## 16. Detalles y acciones en pantalla (task_b88d0967edcb)

Allowlist previa: solo presentaci?n, sin c?lculo, persistencia, PDF ni recibo.

- `app/studio/(app)/facturacion/_components/InvoiceDrawer.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx`
- `app/studio/(app)/facturacion/_components/StudioInvoicePaymentReports.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzaDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/IdentifyPaymentDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/PendingReportsNotice.tsx`
- `app/studio/(app)/facturacion/[code]/page.tsx`
- `app/studio/_components/ui/NumericInput.tsx`
- `app/studio/_components/ui/NumericInput.test.tsx`
- `.agents/handoffs/task_b88d0967edcb.md`

Ampliacion del coordinador msg_e47bf227555a: senales de presentacion, sin cambiar numeros:
- `lib/shared/importe-pantalla.ts`
- `lib/shared/__tests__/importe-pantalla.test.ts`
- `lib/studio/invoice-types.ts`
- `lib/studio/invoice-queries.ts`
- `lib/studio/payment-types.ts`
- `lib/studio/payment-queries.ts`

- `app/studio/(app)/cobranzas/_components/PendingReportsNotice.test.tsx` (expectativa del formato vigente)

## 17. QA hidratada y senales de renglones/reportes Studio (task_679cc4f7d6c9)
Ampliacion previa msg_ca7e2af7a99c: metadatos opcionales, sin cambiar numeros canonicos ni contrato Portal.
- `lib/studio/invoice-types.ts`
- `lib/studio/invoice-queries.ts`
- `lib/portal/payment-report-queries.ts` (solo lector Studio)
- `lib/studio/payment-report-pantalla.ts`
- `app/studio/(app)/facturacion/[code]/page.tsx`
- `app/studio/(app)/facturacion/_components/StudioInvoicePaymentReports.tsx`
- `app/studio/(app)/cobranzas/_components/IdentifyPaymentDrawer.tsx`
- `app/studio/(app)/cobranzas/_components/IdentifyPaymentDrawer.moneda.test.tsx`
- `lib/studio/__tests__/senales-detalle-pantalla.test.ts`
- `.agents/handoffs/task_679cc4f7d6c9.md`

## 18. Lectura movil de renglones y modal de cobro (task_1a9d3ab65956)
Base 6c68a0ca1. Allowlist previa, solo presentacion local de estas pantallas:
- `app/studio/(app)/facturacion/[code]/page.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailClient.tsx`
- `app/studio/(app)/facturacion/_components/InvoiceDetailPresentation.module.css`
- `.agents/handoffs/task_1a9d3ab65956.md`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`

Aceptacion: subtotal, moneda y ausencia completos y asociados a su linea en 320/390; escritorio conserva orden y encabezados. Panel, controles, texto largo y pie dentro del viewport, teclado contenido con recorrido y retorno, controles tactiles accesibles; sin ocultar desbordes de pagina. USD/CNY/VES/USDT, cero, valido largo, ausencia, ambos temas y control escritorio. CSS y fuentes reales, servicios en memoria; tipos/lint focales, sin cargas generales ni publicacion.
## Calculadora rápida Portal · task_aa556aaa20ae

Allowlist exacta previa: app/portal/_components/PortalCalcFab.tsx,
app/portal/_components/quick-calc.ts, app/portal/_components/quick-calc.test.ts,
scripts/portal-calculadora-fixture.cjs, scripts/portal-calculadora-regression.cjs,
docs/specs/0687-rebrand-cifras-formato-ve/spec.md,
.agents/handoffs/task_aa556aaa20ae.md.
Entrada por literal reutiliza interpretarLiteral en modo tasa, hasta 8 decimales;
porcentaje conserva resto. Salida VE separada del canónico editable sin miles.
Aritmética racional local exacta, redondeo half-up a 8 solo al resultado final.
Sin cambios al parser compartido, otros consumidores ni tarifas.

### Revisión de integración · task_7fc4c5c1528c

Amplía la allowlist anterior para sustituir los dos scripts .cjs por sus mismos
stems .mjs y actualizar .agents/handoffs/task_aa556aaa20ae.md. Sin config global.
El límite de 8 corresponde al resultado final: los operandos conservan su
precisión humana; se retira el límite nuevo de 200 caracteres. Se reutiliza
interpretarLiteral con precisión explícita derivada del literal.
El redondeo final conserva el empate hacia +infinito de Math.round anterior,
también en negativos. Expresión confirmada con coma y sin miles; salida agrupada.
Una copia exitosa de esta instancia conserva display/canónico; al pegar ese
mismo texto se inserta el canónico con coma. Sin esa coincidencia de la última
copia, se aplica NUM-01: agrupación mixta/repetida rechazada; separador único
siempre decimal. No se puede deducir el origen de texto externo ambiguo.
La comparación contra safeEval de 62787ff61 y los tests documentan correcciones
matemáticas explícitas: 2*-3 produce -6 (antes -3), y enteros grandes exactos
no conservan el error de float del evaluador anterior. No cambian tarifas.
## Corte móvil empleado y Referidos (task_c021641efaa5)

Desde 62787ff61: presentación USD `$12.323,50`, centavos, cero y signo
conservados en EmpClient, PerfilTab, ReciboTab y Portal Referidos. Formato
estable en ambos idiomas, sin traducir copy. Se reutiliza fmtUsdPantalla y no
se modifica fmtUsd global. Recibo mantiene deducciones y deja de ocultar el
signo de un neto negativo; los dos usos de fmtUsd para WhatsApp y el PDF
quedan intactos. Referidos mantiene significado de recompensa acreditada,
primera compra y créditos En construcción; un negativo no lleva prefijo +.

Inventario: móvil tiene tres llamadas visibles (neto inicio, sueldo perfil,
bucle de conceptos/total recibo) y dos llamadas en texto WhatsApp excluidas.
Referidos tiene seis llamadas visibles para recompensas (cuatro), progreso
(una) y fila acreditada (una), más dos ramas de facturación anual exacta.
Las cadenas anuales conservan todos los dígitos usando formatAnnualUsd y
permutando sus separadores de salida sin convertir a Number. Fuente de cada
valor y contrato de origen en el handoff; ninguna query se ejecuta.

Allowlist exacta:

- `app/m/emp/_components/EmpClient.tsx`
- `app/m/emp/_components/PerfilTab.tsx`
- `app/m/emp/_components/ReciboTab.tsx`
- `app/portal/(app)/referidos/page.tsx`
- `__tests__/movil-referidos-cifras.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_c021641efaa5.md`

Aceptación: fixtures inventados con compra, recompensas, nómina, cero,
negativo, monto grande, deducciones/ingresos y recibo; pruebas con literales
independientes; render de escritorio y móvil antes/después. Sin modificar
reglas de nómina, beneficios, permisos, APIs, datos personales ni lecturas
reales. No autoriza push ni verify general y no completa la spec global.


## Fase 3 compartida: money (task_43cb4919f95f)

Base 76e1566cd. El default humano fmtUsd/fmtAmount adopta puntos de miles y
coma decimal, dos decimales y agrupación siempre. Conserva coerción/fallback
histórico a cero y -0; las guardas de ausencia de cada consumidor siguen
mandando. fmtUsdCompact no cambia su contrato en este corte. No cambia DTO,
JSON, agregaciones ni números exportados. Inventario y cobertura real por
consumidor en `.agents/handoffs/task_43cb4919f95f.md`; no es cierre global.

Allowlist inicial: `lib/money.ts`, `lib/money.test.ts`, prueba focal nueva
`__tests__/money-fase3-consumidores.test.tsx`, expectativas afectadas de
`lib/studio/__tests__/quote-whatsapp.test.ts`,
`lib/studio/accounting/__tests__/ingreso-periodo.test.ts`,
`lib/studio/direccion/__tests__/queries.test.ts`,
`lib/studio/renditions/__tests__/renditions.test.ts`, esta spec y handoff propio.
Las dependencias reales adicionales se documentan antes de editar.

Dependencias de prueba adicionales verificadas por lectura (antes de editarlas):
`lib/shared/__tests__/importe-pantalla.test.ts` (adaptador no-USD usa fmtAmount),
`app/studio/(app)/crm/_components/KommoClient.annual-billing.test.tsx`
(nominal CRM usa fmtUsd), `__tests__/movil-referidos-cifras.test.tsx`
(WhatsApp móvil usa fmtUsd). Se ajustan solo literales afectados, sin reglas.

## 16. Sección 9.7: tarjetas USD completas (task_1a90374c911b)

Decisión literal de Sam: `$1,200` para mil doscientos y `$1,250,000` para un millón doscientos cincuenta mil, con dólar, coma de miles y cifra completa, sin K ni M. Esta elección sustituye las alternativas previas para tarjetas USD. Los nueve KPI antes compactos conservan unidades y redondeo único del absoluto con signo. Las tarjetas que ya mostraban centavos los conservan (precisión aclarada por el Director). No cambia negocio ni FX. VES pendiente; tablas, rankings, pies, PDF, Facturación y Cobranzas fuera del slice.

Allowlist exacta previa al producto:
- `lib/money.ts`
- `lib/money.test.ts`
- `app/studio/(app)/reportes/_components/ReportesClient.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.usd-cards.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_1a90374c911b.md`

Validación focal serial; sin verify global, push ni producción. La spec global conserva su estado. Evidencia e inventario por uso en el handoff.

## 17. Corrección definitiva de Reportes: separadores venezolanos

Sam: «La regla general: todo va a ser puntos, nada más los decimales coma». Sustituye la coma de miles de la sección 16: $1.200 y $1.250.000 en las nueve tarjetas a unidades; las tarjetas y filas con centavos conservan $1.234,50. Anuales exactos sin Number. Importe en fila/nota completo, sin convertirlo en escala abreviada; K/M solo permitido en etiquetas de escala gráfica con unidad. Conteos, medidas y porcentajes conservan precisión, cambian separadores de presentación. Datos, CSV, SVG geométrico, FX y cálculos permanecen canónicos.

Allowlist exacta de la corrección local separada del reflujo:
- `lib/shared/cifras.ts`
- `lib/shared/annual-billing.ts`
- `lib/money.ts`
- `lib/money.test.ts`
- `lib/studio/accounting/ingreso-periodo.ts` (solo formateador opcional de textos)
- `app/studio/(app)/contabilidad/_components/IngresoDelPeriodoCard.tsx` (formateador opcional compatible)
- `app/studio/(app)/reportes/_components/ReportesClient.tsx`
- `app/studio/(app)/reportes/_components/BuilderView.tsx`
- `app/studio/(app)/reportes/_components/charts.tsx`
- `app/studio/(app)/reportes/embarques-sin-facturar/page.tsx`
- Pruebas focales existentes de Reportes y `ReportesClient.ve.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_a8b832bb76b1.md`

Los callers anteriores de helpers compartidos conservan su salida por defecto; adopción explícita solo desde Reportes. Sin push, sin verify global.

## 18. Regresión de lectura conjunta en Reportes (task_14f57b3d5995)

Base exacta 95ed5db10, hijo local. Localizar los conteos de facturas/recibos sin tasa en filas, pie, Aging y tooltip mensual, y el porcentaje de costo sobre ingreso tras su redondeo previo. Conservar cero, cobertura, precisión, CSV/exportes y props numéricas canónicas. fmtNumeroPantalla mantiene firma y comportamiento; coordinación con Cotizadores documentada en handoff.

Allowlist exacta previa a producto:
- `app/studio/(app)/reportes/_components/ReportesClient.tsx`
- `app/studio/(app)/reportes/_components/ReportesClient.conteos.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_14f57b3d5995.md`

Validación focal serial, sin verify global, push ni producción.

## 19. Equivalente Bs de pantalla: extensión de lectura (2026-11-24)

Encargo `task_8c3912c970d4`, base de composición fija `958e89119b00b9bb1c8bed0eae86e67328a27c2a`.
QA de `fcfe4c7d0` preservado por cherry-pick identificable `bba994d8d` antes de este corte.
La decisión universal de Sam de separadores venezolanos alcanza el equivalente Bs
compartido de Studio y Portal, con independencia del idioma. USD conserva `$1.000,00`;
el equivalente cambia de `≈ Bs 36,500.00` a `≈ Bs 36.500,00` y el cero a `≈ Bs 0,00`.
Confirmación del Director `msg_02396b4cf8d1`: tasa de lectura mínimo dos y máximo
cuatro decimales (`36,50`, `7,2451`), umbral positivo diminuto `<0,0001` como §14.
Se conserva la tasa completa para calcular, su origen, fecha, aviso de anterioridad
y estado sin tasa. No cambia conversión, ingreso, persistencia ni documentos.

Inventario antes de editar: `textoEquivalenteBs` tiene dos consumidores de producto,
los componentes Studio y Portal; no hay reexportación ni consumidores de archivo.
`fmtTasa` solo alimenta el detalle de ese texto. Consumidores indirectos Studio:
CobranzasClient, CobranzaDrawer, recibo/[code], facturacion/[code]; Portal:
facturas y facturas/[code]. El recibo es imprimible, pero su equivalente está
dentro de `data-print-hide` y se oculta al imprimir; ese papel/PDF no cambia.
Ambos componentes conservan sus contratos y textos por audiencia; este corte
no traduce copy ni cambia navegación, paneles, estilos o tasa de cobro.

Allowlist exacta registrada antes de editar producto:

- `lib/shared/cifras.ts` (reusar el punto de formato monetario de pantalla sin símbolo)
- `lib/shared/equivalente-bs.ts` (texto Bs y tasa de lectura)
- `lib/shared/__tests__/equivalente-bs.test.ts`
- `app/studio/_components/EquivalenteBs.tsx` (actualizar ejemplo documental)
- `app/studio/_components/EquivalenteBs.test.tsx` (ambos consumidores reales)
- `app/studio/(app)/cobranzas/_components/CobranzasClient.bs.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_8c3912c970d4.md`

Aceptación focal: tasa actual/anterior/ausente, base parcial o ausente, cero real,
negativo, centavos, agrupación de cuatro cifras, monto grande y tasa con ocho
cifras de cálculo. Ambas apariencias e idiomas es/zh donde aplique; prueba USD y Bs
en la misma tarjeta real. Conservar cinco contratos previos y cuatro mutantes.
Evidencia local ficticia; no servicios reales, instalación, verify ni publicación.

Ampliación de allowlist previa a reparar QA de composición: `app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx`.
Control inicial 87/89: dos anclas literales obsoletas del saldo en page.tsx, por
`formatoImportePantalla` y la guarda de disponibilidad; no es un traslado de archivo.
Se conserva detección y mutante de una sola cifra real, sin editar esa pantalla.

Recibo de cierre sobre producto `140a7c194e810119dc5847e8ffcdd3f059673311`:
304/304 en once archivos, cuatro mutantes muertos por aserción propia y
115/115 en siete suites después de los mutantes, exit 0; ESLint focal exit 0.
Diez escenarios Chromium, 18 PNG: USD y Bs juntos, tasa actual/anterior/ausente,
base parcial/ausente, cero, tasa diminuta y precisión completa conservada;
390/1440 px, claro/oscuro y es/zh. Datos y transportes ficticios, sin servicios.
Evidencia local en `LOCALAPPDATA/DTD-rebrand-evidencia/task_8c3912c970d4/`.
El validador de plugin informó registro derivado desactualizado (no se corrigió
fuera del alcance). Verify global y páginas autenticadas integradas no ejecutados.
La spec global conserva su estado; no autoriza publicación.

### Corte proveedor y Portal (task_f035747b83c5)
Allowlist puntual fijada antes de editar: `lib/shared/packing-cifras.ts`,
`app/p/[token]/provider-format.ts`, `app/p/[token]/PackingListFormSection.tsx`,
`app/p/[token]/PackingListDocumentPreview.tsx`,
`app/portal/(app)/compras/[code]/_components/PackingListDelProveedor.tsx`,
`app/portal/(app)/compras/[code]/page.tsx`,
`app/p/[token]/packing-cifras.test.tsx`, esta spec y
`.agents/handoffs/task_f035747b83c5.md`.
Presentaci?n humana es-VE independiente del idioma; cantidades y peso hasta tres
 decimales, CBM cuatro, precio unitario conserva decimales, importes dos.
Entrada y c?lculos existentes conservados: punto/coma ya equivalentes.
Sin payloads, m?quina, servicios, push ni build general.


### Correccion de evidencia task_8ba0cb41f2b3
Allowlist previa: `app/p/[token]/packing-cifras.test.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-fixture.ts`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-print.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/serve-print.mjs`, esta spec y
`.agents/handoffs/task_8ba0cb41f2b3.md`. Artefactos locales bajo `output/pdf/`.
Se sustituyen fixtures incompletos por contratos reales y se verifica PDF desde
ProviderShareClient/PackingListFormSection y printDocument, sin datos reales.


### Correccion de revision task_8ba0cb41f2b3
Allowlist antes de esta ampliacion: `app/p/[token]/packing-cifras.test.tsx`,
`app/p/[token]/PackingListFormSection.tsx`, `app/p/[token]/PackingListGuidedForm.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-fixture.ts`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-print.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/serve-print.mjs`,
esta spec y `.agents/handoffs/task_8ba0cb41f2b3.md`.
PDF y extraccion locales bajo output/pdf, configuracion focal temporal sin commit.
Corregir superficie guiada oculta solo al imprimir packing-list; conservar etiquetas.
Precision por campo y rechazo de texto no numerico antes del envio, sin cambiar calculos.

Evidencia de cierre: allowlist adicional de `docs/specs/0687-rebrand-cifras-formato-ve/qa/verificar-pdf.py` para extraccion, asserts y hashes de PDF locales.
Allowlist adicional: `docs/specs/0687-rebrand-cifras-formato-ve/qa/tsconfig.json` para reproducir tipos focales sin build.

Allowlist adicional antes de editar: `docs/specs/0687-rebrand-cifras-formato-ve/qa/generar-pdf.ps1`, runner local por CLI Orca con comprobacion de selector y recibos, sin red externa. Correccion P2: padding de impresion entre cifras; PDF anteriores conservados para comparar spans y glifos.


### Delta de empate task_2193868c7498
Allowlist antes de editar: `app/p/[token]/PackingListFormSection.tsx`,
`app/p/[token]/packing-cifras.test.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-fixture.ts`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-print.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/generar-empate.ps1`,
`docs/specs/0687-rebrand-cifras-formato-ve/qa/verificar-empate.py`,
esta spec y `.agents/handoffs/task_2193868c7498.md`.
La superficie impresa presenta el importe de fila que ya devuelve computeTotals,
con alineacion al indice original incluso si hay filas vacias. Sin editar reglas,
redondeo, calculos, tasas, totales, payloads o formateo de precios unitarios.
Controles 10.074, 10.075 y 10.076; filas independientes y subfilas; modos guiado y
clasico, texto digital de filas/pie/previa. PDF anteriores conservados.
Ampliación autorizada tras merge normal de d26527ee91fc67831b6dafcc11ccfe4014e98ea4:
`app/portal/(app)/referidos/page.tsx` usa API anual es-VE real sin permutar dos
veces; `app/studio/(app)/reportes/_components/ReportesClient.ve.test.tsx`
actualiza únicamente el contrato de default y agrega render de anual exacto.
Referidos y Reportes conservan sus decisiones anteriores y helpers de tarjetas.

Dependencia de prueba real adicional: `app/portal/(app)/referidos/__tests__/page.test.tsx`
apuntaba al default anual histórico en lugar del locale de la vista; se actualiza
la expectativa al contrato explícito es-VE ya usado por la pantalla.

Dependencias reales descubiertas por la corrida focal (solo expectativas de
presentación, antes de editarlas):
- `app/studio/(app)/cn/_components/ReceiptRateCell.test.tsx`
- `app/studio/(app)/cn/_components/RateSnapshotDrawer.test.tsx`
- `app/studio/(app)/cobranzas/_components/CobranzasClient.cifras.test.tsx`
- `app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.cajas-monto.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.encabezado-cliente.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`

Cierre documental de dependencia real: `lib/shared/cifras.ts`, solo cabecera
del helper de salida USD, para distinguir el uso optativo inicial de la
delegación actual de fmtUsd en mensajes/impresos humanos. Sin cambio de función,
parser ni API y sin tocar el helper de ausencia del autor de equivalente Bs.

## Adaptadores de lectura Costing y Agentes (task_4cdd52523d3e)

Base 9d4a48a8c. Adoptar primitivas es-VE existentes en fmtMoney y porcentajes de Costing, y formatCostUsd/formatTokens/formatLatency de Agentes. Conservar unidades, umbrales, decimales y redondeo previos, abreviaturas ya existentes K/M y ms/s/m, cero/ausencia, sin tasa y cálculos. No agregar abreviaturas ni cambiar fuentes de métricas/Reportes/exportadores. Trabajo local con sintéticos, pruebas focales seriales; navegador intensivo en cola tras build del conjunto.

Allowlist exacta antes de producto:
- `lib/studio/costing/types.ts`
- `lib/studio/costing/__tests__/types.test.ts`
- `lib/studio/agent-types.ts`
- `lib/studio/__tests__/agent-types.cifras.test.ts`
- `app/studio/(app)/costing/_components/CostingClient.tsx`
- `app/studio/(app)/costing/_components/CostEditorDrawer.tsx`
- `app/studio/(app)/costing/_components/CostingClient.cifras.test.tsx`
- `app/studio/(app)/admin/agentes/_components/AgentKpisRow.tsx`
- `app/studio/(app)/admin/agentes/_components/Agentes.cifras.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_4cdd52523d3e.md`

Los adaptadores usan la firma opcional ya integrada de fmtNumeroPantalla; no se necesita ampliar API compartida. El bloque toFixed se redondea antes de localizar para conservar empates binarios anteriores.

Dependencia focal descubierta por corrida: `app/studio/(app)/costing/_components/CostingClient.sin-tasa.test.tsx`, solo expectativas de porcentaje localizado (sin retirar guardas).
## Lectura ISO compartida Portal/Studio (task_5d013498ec5f, 2026-11-24)

Base fija `9d4a48a8ccac58f2d0b023bb7adacbe224c808c7`, hijo propio
`SoftAgentes/rebrand-0687-portal-importes`. La salida humana compartida
`formatInvoiceAmount` adopta `USD 1.234,50`, con el código recibido sin cambiar
moneda, signo o dos decimales. Reutiliza `fmtAmountPantalla` de cifras; no crea
formateadores de vista. Se conserva su fallback histórico no finito/ausente a
cero, separado de las guardas propias (por ejemplo cotización sin precio,
medida ausente o páginas sin factura). No se amplía la decisión de ausentes
de Facturación/Cobranzas a otras rutas por accidente.

Inventario previo AST en evidencia local `inventario.json`: 21 consumidores
productivos directos, 58 llamadas, dos transferencias como argumento por defecto,
sin reexportaciones. Portal: PendingAcceptanceCard, PortalDashboardNorte,
InvoicePaymentReports, PendingInvoiceGate, aceptar, comprobante, detalle,
reportar, StatementLedgerTable, lista Facturas, Finanzas, CotizacionRow,
EstimateRow e InvoiceRow; Studio: ClientAccountHeader, SaldoPendienteContexto,
FichaDtdView; lib: saldo-de-cuenta, simple/bloques y dos notificaciones de pagos.
`simple/bloques` transfiere su monto al bloque de finanzas de la Vista simple.
Los dos defaults de notas transfieren el formato a pagos anulados/sobrepagos,
incluido texto descriptivo de saldos. PDF de estado de cuenta inyecta su
formateador `montoConMoneda` ya aprobado; no se cambia su producto. Comprobante
Portal es imprimible y sí hereda este formato ISO de lectura. Los avisos por
correo/Telegram reciben texto humano localizado; no se modifica JSON, adjuntos,
importe enviado a comandos, destinatarios, lectura RLS, acciones o aceptación.

Medidas: PendingInvoiceGate usa CBM compartido en es-VE hasta cuatro decimales,
sin ceros de relleno; peso conserva todos los dígitos que antes mostraba.
Aceptar conserva peso entero como antes (solo cambia agrupación/separador);
el CBM usa la misma convención. Se conserva medidaDeLaFactura, sus sumas,
precisión canónica y las guardas null de cada pantalla.

Allowlist exacta registrada antes de producto y pruebas:

- `lib/portal/portal-types.ts`
- `app/portal/(app)/facturas/[code]/_components/PendingInvoiceGate.tsx`
- `app/portal/(app)/facturas/[code]/aceptar/page.tsx`
- `lib/portal/__tests__/invoices.test.ts`
- `lib/portal/__tests__/saldo-de-cuenta.test.ts`
- `app/portal/_components/__tests__/InvoiceRow.test.tsx`
- `app/portal/_components/__tests__/importes-transferidos.test.tsx`
- `app/portal/(app)/_components/PortalDashboardNorte.test.tsx`
- `app/portal/(app)/facturas/[code]/_components/PendingInvoiceGate.test.tsx`
- `app/portal/(app)/facturas/[code]/aceptar/__tests__/page.test.tsx`
- `app/portal/(app)/facturas/[code]/comprobante/page.test.tsx`
- `app/portal/(app)/facturas/[code]/page.test.tsx`
- `app/portal/(app)/facturas/_components/StatementLedgerTable.test.tsx`
- `app/portal/(app)/facturas/page.test.tsx`
- `app/portal/(app)/finanzas/page.test.tsx`
- `app/studio/(app)/clientes/_components/ClientAccountHeader.test.tsx`
- `app/studio/(app)/conversaciones/_components/SaldoPendienteContexto.test.tsx`
- `app/studio/(panel)/ficha-chat/__tests__/FichaDtdView.test.tsx`
- `lib/studio/__tests__/payment-report-resolution-notify.test.ts`
- `lib/studio/__tests__/payment-report-notify-formato.test.ts`
- `lib/studio/pdf/__tests__/moneda-impresos.test.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_5d013498ec5f.md`

Aceptación: aserciones independientes del formatter en filas renderizadas,
códigos neutros, USD/VES/CNY/USDT, centavos, cuatro dígitos agrupados, negativos,
cero y fallback histórico; notas por defecto y PDF previo, estado de cuenta,
comprobante SSR y avisos construidos en memoria sin envío. Medidas cero/ausentes,
CBM pequeño y grande, peso fraccionario/entero según pantalla; formulario y
scope legal intactos. Focales seriales autorizadas por msg_bae536604ca9;
navegador eventual queda después del build reservado, sin servicios reales.

Cierre focal de task_5d013498ec5f: producto local `8a62f899f7fdbe624cc3e3484135d299af5239ce`.
PASÓ 207/207 previo y 247/247 final en 21 suites, ambos exit 0; ESLint focal exit 0.
Las dos suites nuevas también pasaron aisladas (18/18 y 4/4). Se conserva como
NO CONCLUYENTE un intento intermedio que agotó 240 s sin resumen, sin subir el
límite para el control final. HTML SSR del mismo SHA: filas, gate y comprobante
reales con lectura/identidad/acciones simuladas, sin DB ni envío. No es evidencia
de layout en navegador ni de un PDF binario. Handoff propio registra inventario,
23 archivos permitidos (solo tres de producto), guardas/fallback y normalización
previa de ausentes en Portal. Verify global y navegador no ejecutados por turno;
no push, integración ni producción. Evidencia en
`LOCALAPPDATA/DTD-rebrand-evidencia/task_5d013498ec5f/`.


### Correccion P2 de binding visible e integracion (task_45e0bc121835)

Hijo de d31753859 con merge normal de ba6a092fe para conservar el arnes y su
matriz. Allowlist focal: scripts/qa/formato-salida-inventario.mjs,
scripts/tests/cifras-salida-contract.node.mjs,
scripts/qa/fixtures/formato-salida-base.json,
este apartado, qa/contrato-salida.md y .agents/handoffs/task_45e0bc121835.md.
El identificador locale se resuelve en su ambito con el binder de TypeScript
sobre un unico SourceFile en memoria. Parametros y bindings mutables son
dinamicos; constantes locales simples conservan su inicializador visible.
Regresion del parametro sombreado llamado con en-US, y controles de funcion,
bloque y catch. En d31753859 se verifican solo tres bajas: portal-types,
agent-types y costing/types; cero altas, lista activa 72 y registros originales
en reductions. Matriz ba6a092fe conservada por identidad de los tres helpers;
sin nueva corrida de navegador ni cambios de producto.
## Cantidades Portal de envío y conceptos (task_74a0fa8da383, 2026-11-24)

Base `3b4f989facad823a5404c671f9d04623985521ce`, hijo
`SoftAgentes/rebrand-0687-portal-cantidades`. Alcance: solo lectura en ficha
PortalShipmentDetailNorte y cantidades de conceptos en detalle y aceptar factura.
La ficha conserva CBM compartido hasta cuatro decimales sin relleno y peso
entero como antes; cambia separadores y agrupación. Las cantidades conservan
los dígitos del Number con fmtNumeroPantalla, sin aplicar la precisión CBM a
cantidades genéricas. Cantidad null/undefined conserva su omisión React, cero
sigue visible. Descripciones, códigos y unidades literales no se reinterpretan.
No cambia subtotal, sumas, tasa de origen, normalización ni aceptación legal.

Allowlist exacta antes de editar producto:

- `app/portal/(app)/envios/[code]/_components/PortalShipmentDetailNorte.tsx`
- `app/portal/(app)/envios/[code]/_components/__tests__/PortalShipmentDetailEstimado.test.tsx`
- `app/portal/(app)/facturas/[code]/page.tsx`
- `app/portal/(app)/facturas/[code]/page.test.tsx`
- `app/portal/(app)/facturas/[code]/aceptar/page.tsx`
- `app/portal/(app)/facturas/[code]/aceptar/__tests__/page.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_74a0fa8da383.md`

Inventario contiguo: CBM y peso en envío; IVA entero y tasa BCV en detalle;
IVA entero, conteo de embarques y CBM/kg ya localizados en aceptar. Las fechas,
stepper, códigos y descripciones son literales o tienen su contrato propio.
El fallback geográfico usa dos coordenadas decimales: se registra por separado,
sin alterar tracking. Tasa y demás contiguas quedan pendientes de confirmar
alcance antes de editar esas expresiones.
Aceptación: antes/después con fixtures de cantidades largas/fraccionarias,
negativos, cero, null/undefined, CBM de cuatro decimales, peso redondeado, datos
canónicos congelados y códigos con puntuación conservados. Pruebas reales de
lectura DOM/SSR, sin rutas remotas ni navegador/build. Focal serial tras liberar
el build, permiso msg_9e26374fcd41; no push ni publicación.

Confirmación contigua msg_22da98a7a92d: incluye tasa BCV con fmtTasa compartido
2–4, IVA entero y conteo conservando precisión. La Posición tiene un único
consumidor: <p> Último movimiento, sin href/mapa/copia/API; no se halló contrato
técnico para ese texto. Adopta coma en cada eje y punto y coma entre ejes,
conservando dos decimales y signo. No se toca TrackingSnapshotRow ni sus datos.
Las guardas de tasa VES && fxRate, medidas != null y fallback de hitos se conservan.

Cierre focal: antes 32/48 aprobadas con 16 fallos esperados de lectura; después
48/48 y control ampliado 50/50, exit 0, tres suites reales seriales. ESLint focal
exit 0 y diff --check pasó. Se verifican subtotales literales, IVA entero,
conteo 1.000, tasa completa conservada, cero/ausencia, ejes negativos/cero y
códigos literales sin normalización. Datos ficticios, sin navegador, build,
rutas reales ni acciones. Recibos locales en
`LOCALAPPDATA/DTD-rebrand-evidencia/task_74a0fa8da383/`; límites y evidencia en
handoff propio. No declara cerrada la SDD global ni autoriza publicación.

## Reparación de redondeo de lectura (task_78df9e9bc0a0)

CHANGES REQUESTED sobre b26853a85: el recibo independiente
`0687-portal-cantidades-director/redondeo-b26853a85.json` demuestra que Intl
redondea empates binarios distinto de toFixed y conserva -0 literal que antes
se leía positivo. El formato visible debe conservar el redondeo anterior.
Allowlist exacta antes de editar: los tres TSX de producto y sus tres pruebas
registrados en task_74a0fa8da383, esta spec y
`.agents/handoffs/task_78df9e9bc0a0.md` (ocho archivos, sin helpers globales).
Posición conserva toFixed(2) por eje, localiza el punto decimal de ese texto y
mantiene punto y coma entre ejes; no parsea ni modifica el snapshot de transporte.
Kg/IVA deben conservar toFixed(0) antes de agrupar la lectura, incluido -0 de
entrada frente a un negativo pequeño que históricamente se lee -0. No cambia
precisión de negocio, URL, mapas, portapapeles ni consultas. Nuevos casos SSR
reales de ambos signos, empates y ceros, más focal serial sin navegador/build.

Cierre task_78df9e9bc0a0: SSR/DOM previo 59/63, cuatro regresiones reproducidas;
control corregido 63/63 en tres suites, exit 0, ESLint focal exit 0 y diff --check
pasó. Conserva toFixed(2) antes de localizar Posición, y toFixed(0) antes de
agrupar kg/IVA. Snapshot, URL, cálculos y códigos permanecen intactos. Recibos
locales en `LOCALAPPDATA/DTD-rebrand-evidencia/task_78df9e9bc0a0/`; sin navegador,
build ni nuevas cargas; turno ligero entregado directamente a Embarques.

## Fase 5: variables humanas de factura (task_f7b761900194)

Corte local desde 9d4a48a8c. Dinero en formato VE con dos decimales; tasa
conserva todos los dígitos disponibles, sin aplicar la regla compacta de Admin
a correo. `total_original` y `moneda_factura` presentan el nominal real en
asunto, cuerpo y preview de invoice_emitted. Ampliación autorizada mediante
msg_1f3635265f0b. Los productores Facturación y Embarques usan el helper común.

Claves legacy `total_usd`, `total_ves`, `bcv_rate` permanecen resueltas con
raya si no hay valor respaldado; no se calculan equivalentes ni se rotulan
VES/CNY/USDT como USD. La plantilla nueva omite el equivalente sin respaldo.
Esto atiende la presentación nominal; la conversión diferida de SDD-0572
sigue pendiente y no se decide aquí. Allowlist y evidencia en
`.agents/handoffs/task_f7b761900194.md`. No se ejecuta el seed ni se actualizan
plantillas persistidas: ese paso requiere revisión y autorización separada.
Sin envíos, credenciales, migraciones ni publicación.
## Buscador: entrada humana de dinero (task_f63cee54684f)

Base 96fa1d067. La entrada monetaria del buscador reutiliza parseDinero, dos
decimales, signo y un punto o coma decimal; no elimina puntos ni agrupaciones.
Inválidos no ejecutan listados de facturas/pagos y el modal muestra la ayuda de
formato cerca del campo. Prioridad de código, fecha e identidad y gates de
permisos conservados; importadores de estados de cuenta fuera de alcance.

Allowlist exacta:
- `lib/studio/global-search/classify.ts`
- `lib/studio/global-search/search-action.ts`
- `lib/studio/global-search/global-search.test.ts`
- `lib/studio/global-search/search-action.test.ts`
- `app/studio/_components/wiring/GlobalSearchModal.tsx`
- `app/studio/_components/wiring/GlobalSearchModal.entrada.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_f63cee54684f.md`

Expectativas históricas agrupadas se sustituyen con control negativo explícito:
`$1.500,50` ya no significa 1500.5 y `1.000` no significa 1000 (tres decimales
exceden dinero); escribir `1500,50` o `1000` conserva esos valores. Evidencia de
lectura humana, registros sintéticos y consultas sin DB real en el handoff.

## Buscador: validación diferenciada y recuperación (task_33486c7bae3b)

Base eb37bafb5. Solo los dígitos contiguos sin prefijo ni separadores toman
prioridad de identidad; una agrupación por espacios recibe validación monetaria.
Resultado de búsqueda distingue error de validación y error de servicio; solo
validación marca el campo inválido. Rechazo/transporte permite reintentar sin
perder consulta. Editar, cambiar faceta, limpiar, reintentar y desmontar invalidan
peticiones anteriores; no se muestran resultados ni errores obsoletos.

Allowlist: `lib/studio/global-search/{classify,types,search-action}.ts`,
`lib/studio/global-search/{global-search,search-action}.test.ts`,
`app/studio/_components/wiring/GlobalSearchModal.tsx`,
`app/studio/_components/wiring/GlobalSearchModal.entrada.test.tsx`, esta spec y
`.agents/handoffs/task_33486c7bae3b.md`. Sin parser/importadores, permisos,
queries canónicas ni servicios reales. Evidencia focal y límites en el handoff.

## Buscador: controles nativos y teclado (task_1f3d1a019566)

Base 00a17c803. Enter y flechas del panel solo navegan comandos/resultados
cuando el evento viene del combobox. Reintentar y chips conservan activación
nativa con Enter/espacio; Escape conserva el contrato de cierre del modal.
Al reintentar se enfoca la entrada antes de retirar el botón, conservando
consulta/faceta y evitando activar Reportar un problema por burbujeo.

Allowlist: `app/studio/_components/wiring/GlobalSearchModal.tsx`,
`app/studio/_components/wiring/GlobalSearchModal.entrada.test.tsx`, esta spec y
`.agents/handoffs/task_1f3d1a019566.md`. Pruebas de teclas, foco e invocaciones
con server action/router/reporter simulados; sin backend ni publicación.

## CRM anual exacto localizado (task_d1d330ee287d, 2026-11-25)

Base fija `60d2a7a14925731f7df15b242b6d98fda4b8ceb1`, hijo
`SoftAgentes/rebrand-0687-crm-anual`. Inventario previo: los lectores visuales
anuales de CRM son KommoBoardView (cabecera de columna y tarjeta), KommoClient
(fila worklist) y DireccionTab (KPI y contraste CRM/ERP). La página CRM prepara
el DTO, no lo formatea. `formatAnnualUsd` tiene un default en-US y un argumento
es-VE exacto; no se convierte subtotalUsd a Number ni se modifica BigInt/DTO.
`billingStatus` permite formatear el conteo por callback; se adopta
fmtNumeroPantalla solo en estas lecturas humanas de CRM, incluidos titles.
El nominal ya usa fmtUsd venezolano; se conserva su valor y sus guardas propias,
separado del anual. La columna debe leer ambos conceptos con la misma convención.

Lectores externos inventariados antes de cambiar defaults (que NO se cambian):
FidelizacionClient aún usa default; Referidos Portal ya pide es-VE directamente,
sin relocalizar la cadena; Reportes y embarques-sin-facturar ya piden es-VE;
CSV usa billingStatus default y subtotalUsd canónico. Los tests del helper
conservan en-US por compatibilidad. No hay reexportación de esos dos helpers.
No se amplía este corte a Fidelización, CSV ni Referidos ni se introduce doble
conversión en ellos. El lector de CRM importa directamente el helper exacto.

Allowlist exacta previa a producto/pruebas:

- `app/studio/(app)/crm/_components/KommoBoardView.tsx`
- `app/studio/(app)/crm/_components/KommoClient.tsx`
- `app/studio/(app)/crm/_components/DireccionTab.tsx`
- `app/studio/(app)/crm/_components/KommoBoardView.annual-billing.test.tsx`
- `app/studio/(app)/crm/_components/KommoClient.annual-billing.test.tsx`
- `app/studio/(app)/crm/_components/DireccionTab.annual-billing.test.tsx`
- `app/studio/(app)/crm/_components/__tests__/annual-billing-fixtures.ts`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_d1d330ee287d.md`

Aceptación: fixture nominal/anual 9876.50 en la misma columna; centavos, cero,
negativo, sin tasa 1.200, DTO ausente/inválido, cruce parcial o ausente y cadena
mayor que MAX_SAFE_INTEGER. Aserciones literales independientes en la región de
cada monto; las ausencias deben excluir ambas convenciones nominales cuando
corresponde, sin confundir un nominal legítimo de otra fila con un fallback.
Conservar sumas exactas por documento, estados, deduplicación por cliente,
separación nominal/facturado, filtros, navegación, permisos y acciones.
Estática/SSR aislado mientras verify tiene turno; suites seriales coordinadas,
sin servicios, DB, navegador, instalación, build, push ni publicación.

Ampliación previa de allowlist: `app/studio/(app)/crm/__tests__/annual-billing-page.test.tsx`.
Los tres fallos CRM del intento 1 del integrador son dos casos de esta página
(tablero/dirección, nominal) y uno de KommoBoardView que buscan /9,876/; el
recibo `task_14e9c0a5a154/vitest-intento1-causas.txt` los identifica. Se conserva
la lectura real de página/analytics con datos ficticios y se corrigen únicamente
aserciones de salida localizadas y negativas de ambas convenciones.

Cierre focal de task_d1d330ee287d: seis suites seriales 100/100, exit 0
(CRM tablero 13, worklist 14, Dirección 8, página/analytics 11, helper 29,
Referidos 25). ESLint exit 0 con dos warnings preexistentes no modificados
(Date.now de tablero, setState en efecto de worklist). Estática AST de doce
llamadas y SSR real antes/después preservan decimal exacto y no cambian
defaults/Referidos/CSV. Evidencia local
`LOCALAPPDATA/DTD-rebrand-evidencia/task_d1d330ee287d/`.
Turno cedido a Monetarios y F18, integrador avisado; sin navegador, servicios,
build o verify propios, sin push ni publicación. SDD global no se declara cerrada.

### Entrada Admin Empresa e IA - task_95126397b980

Allowlist exacta, inventario previo, precisiones de producto/esquema y aceptaci?n en `.agents/handoffs/task_95126397b980.md`, fijados antes de editar. Parser humano compartido; sin cambios a formatos m?quina, DB ni importadores.

Cierre focal task_95126397b980: 113/113 en cuatro suites seriales, ESLint diez archivos exit 0 y diff --check paso. Reproduccion de 20 casos originales coincide con base 60d2. Impuestos dos decimales, tarifas/tope seis, llamadas enteras; tope editable conserva fracciones. Revision independiente y validacion global pendientes; sin verify propio, navegador, push ni DB. Recibo local y limites en handoff de tarea.

### Corrección del techo aprobado de IA · task_c8590b72da47

La capacidad positiva de `numeric(12,6)` (999999,999999) no es el techo
aprobado de Oficina: la restricción específica de 0570 y la constante existente
`TOPE_MENSUAL_MAXIMO_USD` fijan 15 USD. La acción valida ese techo antes del
RPC, conserva hasta seis decimales y los dos candados de acceso. La restricción
de llamadas fija enteros de 1 a 1000000; tarifas conserva >0 y <=1000.
Ayuda y pruebas se corrigen para usar valores dentro de esos dominios.
Allowlist exacta previa e inventario: `.agents/handoffs/task_c8590b72da47.md`.
Sin DB, navegador, verify ni push; revisión independiente pendiente.


### Expectativa de supplier-flow ? task_f078a1487c56
Base 60d2a7a14; allowlist previa: `app/p/[token]/supplier-flow.test.tsx`,
esta spec y `.agents/handoffs/task_f078a1487c56.md`.
Actualizar expectativa de lectura al contrato VE conservando precio fraccionario,
magnitud, moneda y multiplicidad; comprobar payload canonico mediante transporte
sintetico inyectado. Sin cambios de producto, DB, navegador o PDF.
Pruebas focales solo en turno coordinado, sin competir con verify del integrador.

Ampliacion autorizada por Director msg_a76aeb2ec493: allowlist antes de editar
`app/p/[token]/PackingListProductsStep.test.tsx` y `app/p/[token]/standard-format.test.tsx`,
ademas del corte task_f078a1487c56. Examinar fallos vecinos sin mezclar expectativas:
precio/importe, carton mixto y aislamiento de medidas/totales de grupos.
Producto y calculos permanecen fuera del delta salvo reproduccion funcional
comunicada primero al Director. Pruebas solo tras liberacion efectiva de Nomina.

Ampliacion task_f078a1487c56 indicada por Director msg_a76aeb2ec493:
allowlist puntual de `app/p/[token]/standard-format.test.tsx` y
`app/p/[token]/PackingListProductsStep.test.tsx`, junto al test, spec y handoff
originales. Baseline serial 60d2: dos rojos de expectativas; ProductsStep 9/9.
Se conservan las expectativas independientes de grupo y se refuerza el cotejo
por componente/fila, sin cambiar producto, calculos o payloads.

## Expectativas focales de Contabilidad › Reportes (task_af0e4c194776)

Corte desde 60d2a7a14: seis casos históricos de reportes-tab.test.tsx usan
separadores en-US aunque IngresoDelPeriodoCard ya delega en fmtUsd compartido.
Se ajustan literales a puntos de miles/coma decimal, manteniendo USD, signo,
cero, oficial, ajuste y controles de no comparable/ausencia. Las tablas de
ReportesTab aún usan el helper local format.ts en-US y no se migran aquí.
Allowlist exacta: app/studio/(app)/contabilidad/__tests__/reportes-tab.test.tsx,
esta spec y .agents/handoffs/task_af0e4c194776.md. Sin cambios de producto,
datos/cálculos ni exportaciones; focal serial después del verify y con RAM
libre coordinada. Inventario y resultados en el handoff propio; no es cierre global.

Cierre focal: baseline 7/13 con los seis fallos históricos reproducidos (exit 1);
candidato 13/13 (exit 0) y ESLint focal exit 0. Literales independientes,
positivos y negativos por lectura; oficial cero y ajuste negativo separados,
sin relajar estados, enlaces ni ausencia/no comparable. Packing cedió el turno;
focal terminado y liberado a Packing, /entrar e integrador. Sin tipos/build
general ni publicación; pendiente revisión e integración del corte.

## Lectura contable compartida (task_0eab33a11046)

Hijo nuevo de c4616cade: los doce lectores de contabilidad/_components/format
adoptan es-VE mediante fmtNumeroPantalla compartido. fmtAmount conserva
normalización y dos decimales; fmtSigned conserva paréntesis. fmtMoney sin
lector confirmado permanece histórico. Los CSV y DTO no importan este helper:
se conservan números, moneda nominal y serialización sin localización.
Guardas de ceros/ausencia/no comparable permanecen por dominio. Inventario,
allowlist exacta previa y cobertura en .agents/handoffs/task_0eab33a11046.md.
Pruebas nativas seriales tras el focal integrado f842ce2fb, sin segundo verify,
navegador pesado, consultas reales ni publicación. No es cierre global.

Cierre focal task_0eab33a11046: baseline 19 fallos/16 aprobadas en cuatro
archivos con helper base; candidato final 325/325 en 20 archivos, un worker,
exit 0. ESLint, docs/governance/components exit 0. Tarjeta y libro comparten
12.323,50; saldo signed conserva paréntesis, cero/raya y guardas de nominal.
Comprobación y diario comparados con bytes literales independientes; botón
de descarga y selector/ligar accionados en memoria sin backend. Cinco blobs
de exportadores/serializadores idénticos contra base. Inventario distingue
cobertura real de controles, importes y cajones pendientes; no certifica tipos
generales, verify ni cierre global. Turno ligero entregado a QA de migraciones.

## Cobertura DOM de consumidores contables (task_fd3b74ecaf00)

Desde 918cc096f aprobado, completar las siete superficies pendientes de su
tabla mediante consumidores reales/DOM, fixtures inventados y controles
nativos, sin navegador. Se preservan helpers y negocio; hallazgos se registran
sin cambiar reglas. Allowlist exacta: contabilidad/__tests__/lectura-consumidores-ve.test.tsx
bajo app/studio/(app), esta spec y .agents/handoffs/task_fd3b74ecaf00.md.
Turno serial de un worker tras ctx_2ca885fa219c; sin DB, servicios o verify.

Cierre QA: siete consumidores reales/7 casos nuevos; 37 posiciones de lectura
por región, con guardas e inputs/JSON canónicos. Focal 24/24 en seis archivos,
exit 0; tipos focales, lint sin warnings y docs/governance/components exit 0.
Sin cambios de producto. Hallazgo preexistente: BalanceCell de Conciliación
aplica valor absoluto al saldo final negativo; DTO -12323.5 se presenta
$12.323,50 sin signo. Queda caracterizado y reportado, no aprobado ni corregido
en este corte de pruebas. Denominadores, evidencia y límites en handoff propio.

## Reparación de signo de saldos (task_5217f91c2e3d)

Desde 743ea9206: saldo inicial/final negativo recupera el signo antes del
símbolo USD en detalle, lista y vista previa. Créditos/débitos mantienen su
signo explícito; Diferencia conserva magnitud absoluta. Cero/-0 conservan
lectura positiva 0,00 del contrato contable. No se modifica input, balance,
cálculo, tipo, DTO, CSV ni conciliación. Allowlist exacta previa y evidencia
antes/después en .agents/handoffs/task_5217f91c2e3d.md. Un worker después del
integrador ctx_d5652287a864, sin servicios ni publicación.

Cierre focal de signo: baseline con cuatro rojos independientes en detalle,
lista y vista previa (12/16 aprobadas); final 35/35 en tres archivos, exit 0.
Tipos focales, lint sin warnings, docs/governance/components exit 0. Casos de
ambos saldos negativos, positivos, cero/-0, signos vecinos y canónicos intactos.
Cuatro líneas de presentación cambiadas; formatter, balances, tipos y CSV sin
modificaciones. Reparación pendiente de revisión/integración, no publicada.
## Reportar pago: conservar el literal visible (task_a15dcc39719a)

Base `0f8f5f1ec`, hijo `reporte-pago-0687-literal`. Inventario antes de editar:
input number transforma o descarta coma/exponente antes de FormData; cliente y
acción ya usan validatePaymentReportInput/parseDinero. Según §4.2 este campo
conserva dinero con dos decimales, >0 y hasta 9.999.999,99; no cambia el parser.
Se cambia solo a texto con teclado decimal, ejemplo es-VE e instrucciones
accesibles. No se cambia submit, archivo, IDs, reintento, acción ni backend.

Allowlist exacta:

- `app/portal/(app)/facturas/[code]/reportar/PaymentReportForm.tsx`.
- `lib/portal/__tests__/payment-report-ui.test.tsx` (literal conservado).
- `lib/portal/__tests__/payment-report-literal-0687.test.tsx` (SSR/hidratación).
- `docs/specs/0687-rebrand-cifras-formato-ve/qa/reporte-pago-literal.cjs` (banco).
- Esta spec y `.agents/handoffs/task_a15dcc39719a.md`.

Preparación local sin auth/DB/envíos; focal coordinado con integrador y relevo
breve Chromium/WebKit. Antes/después por teclas y pegado, comprobante sintético,
error local y reintento incierto; registrar plataforma/locale sin extrapolar
incidencia productiva. Sin verify duplicado, push ni despliegue.

Cierre local del grupo: 60/60 focal (36 SSR/hidratación literal + 24 UI previa),
ESLint exit0 y banco80 recorridos (16 base/64 candidato) +2 recuperaciones en
Chromium159.0.8154.6/WebKit27.2, Windows10.0.26300, es-VE observado.
Candidato conserva 12.50/12,50/0,50 y valida a12.5/12.5/0.5; entradas inválidas
fallan localmente y el intento incierto conserva FormData/proof/IDs. Sin cambio
de parser/acción/backend ni verify duplicado. Inserción de pegado simulada con
portapapeles virtual y keyboard.insertText; no clipboard personal ni atajo OS.
La base diverge por motor (Chromium pierde coma, WebKit la convierte a punto),
por lo que no se extrapola el recibo jsdom a producción. Evidencia, técnica,
límites y relevo físico ya entregado a Costing en handoff task_a15dcc39719a.

### Compra: monto humano ? task_af8ba7b42068
Base 0f8f5f1ec. Allowlist previa: `lib/shared/compra-importe-humano.ts`,
`app/portal/(app)/compras/nueva/NewPurchaseForm.tsx`,
`app/portal/(app)/compras/nueva/PurchaseStepDetalle.tsx`,
`app/portal/(app)/proveedores/actions.ts`,
`app/portal/(app)/compras/nueva/compra-importe-humano.test.tsx`,
`app/portal/(app)/proveedores/__tests__/compra-importe-humano.test.ts`,
esta spec y `.agents/handoffs/task_af8ba7b42068.md`.
Precision anterior: HTML step=0.01; DB numeric(12,2), migracion 0105:92.
Validador anterior acepta finitos >=0 sin maximo ni precision; Number acepta
exponentes, y DB redondearia exceso de precision. Nuevo limite explicito de
entrada: 0..9999999999.99 con dos decimales, respaldado por columna y campo;
no se redondea ni normaliza el literal antes de validar con parseDinero.
Punto/coma unicos equivalentes; agrupacion y exponentes rechazados. Ausente/vacio
sigue null opcional; cero valido. Cajas, DTO numerico USD, resto de campos e
idempotencia conservados. Sin cambiar Reportar pago ni movil; sin DB real/push.

Allowlist adicional previa: `app/portal/(app)/compras/nueva/PurchaseStepDetalle.test.tsx`: expectativa DOM textual para el mismo monto precargado 820.5, DTO sin cambio.


### Agregado de errores ? task_1f6c275977a9
Base fd040d824. Allowlist previa: `app/portal/(app)/proveedores/actions.ts`,
`lib/shared/compra-importe-humano.ts`,
`app/portal/(app)/proveedores/__tests__/compra-importe-humano.test.ts`,
`app/portal/(app)/compras/nueva/compra-importe-humano.test.tsx`, esta spec y
`.agents/handoffs/task_1f6c275977a9.md`.
Conservar agregado de validacion anterior y sustituir solo razon de estValueUsd
por la del parser. Sin escribir DTO invalido ni mover tenant/estado o guardas.
### Nomina: entrada humana - task_3b8c78426968

Hijo desde 0f8f5f1ec. Grupo 1: siete sitios en seis formularios (prestamo, cuota, pago, tarifa, sueldo y aprobacion), precision de dos decimales segun pasos y numeric(12,2). Conversion solo en frontera humana de acciones; calculos y validadores de maquina conservados. Allowlist e inventario por extremo en `.agents/handoffs/task_3b8c78426968-grupo1.md`. Sin encabezados, F11, tamanos, DB, navegador ni verify global.

Grupo 2 task_3b8c78426968: 19 campos decimales de Reglas y dos horas; inventario y allowlist en `.agents/handoffs/task_3b8c78426968-grupo2.md`. Precision2 segun pasos y SQL; horas0..24 en incrementos0.5; deducciones0..100, pensiones0..15 y recargos pueden superar100. Dias/escalas siguen enteros, JSON de bonos y calculos intactos.

Cierre local task_3b8c78426968: 7/7 entradas del grupo1 y 21/21 del grupo2 migradas; cinco dias/escalas siguen enteros. PASO311/311 en13 suites y adicional21/21 en3 (solapamiento declarado), ESLint sin avisos y tipos focales exit0. Dos handoffs registran fuentes SQL, antes/despues, SHA/recibo y limites. Turno liberado fisicamente al integrador; revision independiente pendiente, sin DB, navegador, verify global ni push.

### Revision de Nomina - task_029ca4a50798

Correccion de CHANGES REQUESTED sobre799e67626: recargos siguen permitiendo>100 pero numeric(5,2) de0162 impone capacidad999,99;1000 falla por campo antes de upsert/RPC/archivo. La frontera humana agrega errores de formato y dominio, conservando el mensaje preciso del parser y los demas campos invalidos. Allowlist previa, reproducciones y recibo en `.agents/handoffs/task_029ca4a50798.md`. Sin cambios fiscales, DB, navegador, verify ni push.

Cierre focal task_029ca4a50798: baseline203/215 con12 regresiones esperadas; corregido215/215 en cinco suites seriales, tipos focales y ESLint exit0 sin avisos.3/3 recargos cubiertos por accion, combinaciones de errores y recuperacion DOM preservando literal. Turno cedido fisicamente a QA; mismo revisor pendiente sobre SHA final. Sin DB real, cambios fiscales, navegador, verify ni push.

## CSV comercial: precisión de tasa (task_509eebda1c91)

Base ab49993d8200c97b9eb706ae56526e9ca3ec7dfe. Allowlist exacta previa:
- `lib/studio/export/comercial-csv.ts`: exclusivamente formato de celda tasa.
- `lib/studio/export/__tests__/comercial-csv.test.ts`: contratos puros CSV.
- Esta spec y `.agents/handoffs/task_509eebda1c91.md`.

Formato máquina con punto, sin miles/exponente, mínimo dos y máximo ocho
decimales, sin ceros adicionales innecesarios. Nulo vacío y cero 0.00 conservados.
No cambia dinero, DTO, consultas, esquema, filtros, descarga ni otras columnas.
Banco puro serial coordinado con ctx_7264c07027d2, sin DB ni navegador ni verify.

Cierre: baseline 9 fallos/34 (exit 1), candidato 34/34 (exit 0), tipos y lint
focales 0; docs/governance/components canónicos 0. CSV leído con csv.reader,
comparación decimal exacta y control de las otras 17 columnas. El DTO number
impone un límite IEEE-754 previo en valores grandes; queda documentado, no
se altera. Consumidor Facturación y relación con F18 verificados en lectura.
Evidencia y límites: .agents/handoffs/task_509eebda1c91.md. Sin verify general,
DB ni publicación; revisión e integración pendientes.

## Entrada humana de gasto movil - task_ba957e8aaf5b

Base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1. Alcance alta/edicion en app/m/erp, monto dinero (2) y tasa (8), usando contrato humano existente; payload canonico, sin cambios a API de maquina, contabilidad o permisos. Allowlist exacta antes de editar consumidores:

- `app/m/erp/entrada-gasto.ts`
- `app/m/erp/_components/CampoNumeroGasto.tsx`
- `app/m/erp/_components/MobileErpClient.tsx`
- `app/m/erp/actions.ts`
- `app/m/erp/__tests__/entrada-gasto.test.tsx`
- `scripts/baseline-gasto-movil-0687.mjs`
- `.agents/handoffs/task_ba957e8aaf5b.md`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`

Allowlist ampliada antes de editar pruebas de regresion existentes: `app/m/erp/_components/MobileErpClient.fechas-caracas.test.tsx` y `app/m/erp/__tests__/fechas-caracas.test.ts`.

Cierre de task_ba957e8aaf5b: allowlist documental adicional `.agents/handoffs/task_ba957e8aaf5b-evidencia.json` y banco reproducible `scripts/banco-gasto-movil-0687.mjs`. Banco sin servicios y artefactos fuera de Git referenciados por SHA256.

## Correccion de revision task_97836331cf82

Base e1ee8681316f2bc9e75a8a30edb7ab19e1c0fee4, sin promover. Acumular errores del parser y del validator, preservando razones especificas, permisos antes del parseo y cero escrituras al fallar. Restaurar ayuda accesible de tasa junto con preview. Allowlist exacta:

- `app/m/erp/actions.ts`
- `app/m/erp/_components/CampoNumeroGasto.tsx`
- `app/m/erp/_components/MobileErpClient.tsx`
- `app/m/erp/__tests__/fechas-caracas.test.ts`
- `app/m/erp/_components/MobileErpClient.fechas-caracas.test.tsx`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_97836331cf82.md`


## Serialización decimal sin locale (task_d5bfd118001d)

Base bff988492ea70fc541f924f739258e023ee240a2. Allowlist exacta previa:
- `lib/shared/numero-decimal-plano.ts` y su test en `lib/shared/__tests__/numero-decimal-plano.test.ts`.
- `lib/studio/export/comercial-csv.ts` y `lib/studio/export/__tests__/comercial-csv.test.ts`.
- `app/m/erp/entrada-gasto.ts` y `app/m/erp/__tests__/entrada-gasto.test.tsx`.
- Esta spec y `.agents/handoffs/task_d5bfd118001d.md`.

Compartir solamente expansión decimal del String(number) finito más corto,
sin redondeo ni agrupación/exponente. CSV conserva escala 2..8 y sus fallbacks;
precarga conserva toda la precisión recibida y deja que valide el campo.
Sin cambios a gate, manifiesto, datos, cálculo ni literales editados.

Cierre del delta: baseline conserva 86/86 de salida pero reproduce dos altas
por firma; candidato 100/100, gate final sin altas/bajas y contrato Node 8/8.
Tipos/lint y docs/governance/components canónicos exit 0. Precarga heredada
fuera de escala permanece visible e inválida; literal nuevo por teclado/pegado
se conserva. CSV mantiene identidad con Intl aprobado y el manifiesto no
cambia. Evidencia y límites en .agents/handoffs/task_d5bfd118001d.md.
Sin verify general, servicios, DB ni publicación; revisión pendiente.

## Estado de cuenta Studio: seis importes ISO (task_4e2516973fec, 2026-11-25)

Base fija `50cb322f76497291a8127ea0c0799c6e0e42be55`; hijo propio
`SoftAgentes/rebrand-0687-estado-cuenta-studio`. Las seis lecturas de totales
(Facturado, Abonado, Saldo) y movimientos (Cargo, Abono, Saldo corrido) dejan de
usar monto local en-US y reutilizan formatInvoiceAmount compartido, conservando
ledger.currency efectiva, signo y dos decimales. No cambia ledger, filtros,
notas por defecto, acceso invoices, enlaces ni producto PDF.

Allowlist exacta antes de editar producto/pruebas/baseline:

- `app/studio/(app)/clientes/[markbox]/estado-de-cuenta/page.tsx`
- `app/studio/(app)/clientes/__tests__/estado-de-cuenta-page.test.tsx`
- `scripts/qa/fixtures/formato-salida-base.json`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`
- `.agents/handoffs/task_4e2516973fec.md`

La única baja permitida del baseline es file de la página + owner monto + method
toLocaleString + signature fc77d4ec324d412c9ea5d298 + count 1. El hash idéntico
aparece en otras rutas: esas entradas permanecen byte/equivalencia de objetos
intactas; no se regenera el inventario ni se edita detector/gate. Identidad AST
antes/después y multiplicidad se guardan en recibo local, junto a hashes.

Aceptación: página real con readers ficticios, totales por contenedor real y
movimientos por tabla/fila/celdas, USD/VES/CNY/USDT, centavos, cero, saldo
negativo, moneda dominante y mezcla excluida, notas intactas, filtros y permiso
previo a cualquier lectura, cliente inexistente y enlaces preservados. Tipado
focal incluyendo tests, lint, suites de página/ledger y gate original se ejecutan
solo con cesión serial posterior al foco reservado de integración F15–F17.
Durante verify solo lectura/edición/AST local ligero, sin cargas ni navegador.
Sin servicios, datos reales, DB, envíos, instalación, build, push o publicación.

Cierre task_4e2516973fec en ventana recibida de F15–F17: página/ledger/ruta PDF
24/24 en tres suites, tipado focal incluyendo tests exit 0, lint exit 0 sin
warnings y gate original 8/8 exit 0 sin SKIP. Se conserva el primer intento de
tipos fallido por referencia local a next-env.d.ts inexistente; se retiró solo
esa raíz generada, no tests ni validaciones, y pasó. Única baja baseline 71→70
por identidad completa; las diez coincidencias de otras rutas y detector
permanecen intactos. Recibos en
`LOCALAPPDATA/DTD-rebrand-evidencia/task_4e2516973fec/`, límites en handoff.
Turno ligero cedido a F18 navegación con copia a Dirección; sin más cargas,
servicios, navegador, build, verify propios, push o publicación.

## Comprobante HTML Portal - task_4be1259a5556

Evidencia final adicional permitida: `.agents/handoffs/task_4be1259a5556-evidencia.json`.
Los HTML/PDF/PNG y trazas sintéticas permanecen fuera de Git, con hashes SHA256.

Base bff988492ea70fc541f924f739258e023ee240a2. Alcance solo /portal/facturas/[code]/comprobante HTML enlazado aparte del PDF. Tasa, cantidad y porcentaje conservan precision del Number soportado y usan lectura es-VE; dinero conserva el helper monetario existente. Sin DTO, parser, calculos, consultas, gates o PDF hermano. Allowlist exacta de cifras y evidencia:

- `app/portal/(app)/facturas/[code]/comprobante/page.tsx`
- `app/portal/(app)/facturas/[code]/comprobante/page.lectura.test.tsx`
- `scripts/comprobante-portal-0687.mjs`
- `.agents/handoffs/task_4be1259a5556.md`
- `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`

Invocación vigente del banco SSR: `node scripts/comprobante-portal-0687.mjs "<repo>" "<ref>" "<node_modules>"`.
Escribe cinco HTML y un recibo JSON en `LOCALAPPDATA/DTD-rebrand-evidencia/0686-0687-comprobante-portal`.
La extensión `.cjs` de los recibos históricos corresponde al ejecutable de ese momento.


## Bodeguero: pesos y capacidad (task_a067c838401c)
Base 45adfed740ee875b1326e1f914137ef19e2321f2, hijo propio. Allowlist previa:
- app/m/ve/bodeguero/_components/BodegueroClient.tsx
- app/m/ve/bodeguero/_components/BodegueroClient.pesos.test.tsx
- esta spec y .agents/handoffs/task_a067c838401c.md

Solo lectura humana de kg, capacidad usada/total y porcentaje de barra/aviso.
fmtNumeroPantalla conserva fracciones de pesos recibidos sin agrupar como
máquina; porcentaje con dos decimales como máximo y desigualdad explícita
si redondear ocultaría el lado real de 100. Misma función para barra y aviso.
computeCapacity, umbrales >90/>100, clamped de ancho, formularios, camión/chofer,
acciones y permisos intactos. Sin cambios a opciones de conductor o rating.
El manifiesto/gate original se coteja por identidad, sin regenerar o excluir.
Tanda serial después de ctx_4c95b267aad2 y verify exclusivo; sin servicios.

Cierre Bodeguero: baseline válido 10 fallos/12; candidato 12/12 exit 0, tipos
con pruebas y lint sin avisos exit 0, gate original Node 8/8 sin skips.
Inventarios por identidad sin altas/bajas; computeCapacity, useMemo, umbrales,
opciones conductor y geometría intactos. Dos fallos de doble realtime y sus
correcciones documentados en handoff propio. Sin servicios/verify general;
revisión e integración pendientes. Recurso cedido a Dashboard.
