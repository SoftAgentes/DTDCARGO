# Handoff · SDD-0687 §24 · PDF de la factura y comprobante del Portal en dólares, con la tasa (2026-12-02)

- Owner: Worker (subagente del Director), sesión `worker-pdf-factura-en-dolares`.
- Worktree aislado del agente; rama `SoftAgentes/pdf-factura-en-dolares`, base `origin/main` 2ea8d3bc2 (con la #870).
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md`, addendum §24.
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge ni publicación.
- Carril: con revisión previa (montos de facturación en documentos para el cliente).

## OBJETIVO ORIGINAL

Decisión de Sam (2026-12-01), «En dólares, con la tasa»: «El PDF muestra los
montos en USD convertidos con la tasa de la factura, y una línea de referencia
con el total en Bs y la tasa. No cambia la factura guardada.» Alcance: PDF de
la factura (Studio y Portal), comprobante del Portal y recibo de cobro si
muestra montos de una factura VES. Sin tocar datos guardados, numeración, RIF
ni campos legales; avisar antes si un texto dice que el documento es fiscal o
en Bs por exigencia legal.

## COMPLETADO

- `lib/studio/pdf/factura-pdf.tsx`: `papelEnDolares` (puro) decide cómo se
  escribe cada monto y el pie; `FacturaDocument` lo usa en precio, monto de
  línea, base/subtotal, IVA, total, abonado, saldo, nota de anulada y nota de
  descuadre, y agrega la línea de referencia. `calcularTotales` no cambia
  (descuadre y saldo siguen en la moneda guardada). Entrada nueva opcional:
  `fxRateSource`.
- Rutas del PDF (Studio y Portal): pasan `fxRateSource`.
- `lib/shared/montos-en-dolares.ts`: `lineaReferenciaEnMonedaOriginal`
  («Referencia: total Bs. X a tasa Y (fuente, fecha)»; sin tasa
  «Referencia: total Bs. X · Sin tasa»; USD/USDT sin línea).
- Comprobante del Portal: montos con `formatoEnDolares` (§23) y la misma línea
  de referencia.
- Spec 0687 §24.

## Revisión de textos legales (lo pidió el Director)

- Ningún texto visible del PDF ni del comprobante dice que el documento sea
  fiscal o que vaya en Bs por exigencia legal. El comprobante dice «No
  constituye factura fiscal» (sin cambio).
- El comentario de código de `factura-pdf.tsx` llama a la factura «documento
  fiscal» al justificar la excepción del RIF del emisor (SDD-0297). No es texto
  del papel; no se cambió.
- **Recibo de cobro** (`/studio/cobranzas/recibo/[code]`): no muestra montos de
  la factura, solo el monto recibido en la moneda del pago, y su texto es copia
  legal exacta (COPY §2, «NO constituye factura fiscal»). No se tocó.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| `pnpm exec tsc --noEmit -p .` | PASÓ |
| `eslint --max-warnings=0` de los 8 archivos tocados | PASÓ |
| `vitest run lib/shared lib/portal app/portal lib/studio/pdf app/studio/(app)/facturacion app/studio/_components` | PASÓ (278 archivos, 3905 pruebas) |
| Mutante: el papel escribe los montos en la moneda guardada | 3 casos en rojo |
| Mutante: el papel sin la línea de referencia | 2 casos en rojo |
| Mutante: el comprobante en la moneda guardada | 4 casos en rojo |
| `pnpm docs:check`, `pnpm sdd:check` | PASÓ |
| `pnpm verify` completo | NO EJECUTADO localmente (lo cubre el CI) |
| PDF real abierto en un visor con una factura VES | NO EJECUTADO |

## COMMITS

Ver la rama; commits selectivos con co-autoría.

## PR / BRANCH

Rama `SoftAgentes/pdf-factura-en-dolares`; PR a `main` (carril con revisión previa).

## PENDIENTES DE ESTA TAREA

- Revisión independiente y CI verde en la cabeza exacta (los lanza el Director).
- Abrir el PDF real (Studio y Portal) y el comprobante con una factura VES con
  tasa y otra sin tasa, y mirar que la línea de referencia y los montos con
  «Sin tasa» caben en sus columnas.

## FUERA DE ALCANCE DETECTADO

- Recibo de cobro: el monto del pago en VES se imprime en VES. Si Sam lo
  quiere en USD con la tasa del recibo, es copia legal (COPY §2) y pide su OK.
- Los formularios en la moneda de la factura y el saldo por cliente
  (`client_outstanding`) siguen listados en el handoff de la §23.

## Impacto documental

- Actualizado: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §24.
- No aplica: `project-rules.md` (la regla «todo en dólares» ya está; esto la
  aplica a los impresos), BRAND y diseño.

## HANDOFF AL DIRECTOR

Listo para revisión independiente. Mirar sobre todo que `calcularTotales` no
cambió (el descuadre y el saldo siguen en la moneda guardada) y que la línea
de referencia usa la fecha de la tasa (`fx_rate_valid_on`).

## Cambios pedidos por la revisión de bf5d4628c (2026-12-02)

1. ALTA · Fecha de la tasa: **corrección de un error mío**. Yo había escrito
   que `invoices` no guardaba la fecha de la tasa; sí la guarda:
   `invoices.fx_rate_valid_on` (0495), llenada al emitir. Ahora la leen
   `lib/studio/invoice-queries.ts` (`INVOICE_COLUMNS`) y
   `lib/portal/portal-queries.ts` (detalle), y la referencia del PDF y del
   comprobante usa esa fecha; si viene null se omite (nunca la de emisión).
   Permiso del Portal comprobado en las migraciones: `invoices` se concede a
   `authenticated` por tabla (0077:108, 0407:91), sin grants por columna, y la
   columna vino en la misma 0495 que `fx_rate_source`, que el Portal ya leía.
   Corregidos el comentario de `montos-en-dolares.ts`, la §24 y este handoff.
2. MEDIA · Redondeo visible: pie del PDF y del comprobante con «Las cifras en
   USD se redondean por renglón; prevalece el total.» (`pieDeMontosEnDolares`,
   compartido). Pruebas con montos que no dividen exacto (tres líneas de 10 Bs
   a 36,5: USD 0,27 cada una y base USD 0,82). Regla declarada en la §24.5.
3. BAJA/MEDIA · Nota de descuadre de una factura convertida en la moneda
   guardada, con la diferencia (`notaDescuadre`); en USD conserva su texto.
4. BAJA · Unidad de la tasa (`Bs./USD`, `¥/USD`; `unidadDeTasa`) y pie de
   moneda en el comprobante.

Pruebas nuevas: CNY en el PDF, anulada en VES (abonado en USD), descuadre en
VES y en USD, fecha de la tasa omitida, pie del comprobante. Mutantes de la
revisión: fecha de emisión en vez de la de la tasa → 4 en rojo; pie sin la
regla del redondeo → 4; nota de descuadre en USD para una convertida → 1.

Validación tras la revisión: `tsc` PASÓ; `eslint` de lo tocado PASÓ; vitest
de lib/shared, lib/portal, app/portal, lib/studio/pdf, Facturación, Cobranzas, Clientes, `invoice-queries`, `payment` y `app/studio/_components` PASÓ (317 archivos, 4353 pruebas); `docs:check` PASÓ. Main no se trajo (la #875 entra antes; se
trae cuando avise el Director).


## Corrección de espaciado · PR #876 · 2026-12-02

- Owner: worker-7c4efd6b; sesión Orca 7c4efd6b-1762-4532-9a5f-e3057509340d, tarea task_f44e5cd412d9, dispatch ctx_dc07424d4fc4.
- Ruta: C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/sdd-0687-pdf-876-espaciado.
- Rama local: SoftAgentes/sdd-0687-pdf-876-espaciado; destino autorizado: refs/heads/SoftAgentes/pdf-factura-en-dolares.
- Base remota comprobada: 3a678257a2af9f3ed2ded129efc75a510a933201. Se conservan todos sus commits.
- OBJETIVO ORIGINAL: corregir separación y envoltura sin tasa de §24, sin alterar conversión, fecha, textos ni comprobante.
- COMPLETADO: columnas sin tasa con ancho reservado, padding y flexShrink 0; concepto flexible con minWidth 0; valores de totales ampliados con separación de 16 puntos. Los importes largos envuelven dentro de la celda. El caso con tasa conserva estilos previos.
- VALIDACIÓN: 47/47 pruebas focales PASÓ; diff --check PASÓ. Render sintético real por ambas rutas: HTTP 200, PDF válido, inline Studio y attachment Portal. Inspección PNG antes/después confirma referencia ordinaria sin saltos y separación de cantidad/precio y etiqueta/valor. Igualdad de píxeles Studio/Portal sin tasa y antes/después con tasa PASÓ. Variante larga sintética envuelve dentro de la columna; no es prueba de datos reales.
- Evidencia fuera de Git: %TEMP%/dtd-876-espaciado-antes, %TEMP%/dtd-876-espaciado-despues, %TEMP%/dtd-876-espaciado-largos; arnés original y recibos intactos. pnpm verify en ejecución, log %TEMP%/dtd-876-espaciado-verify.log.
- COMMITS: el commit que introduce esta sección contiene la corrección; SHA de producto: 0dcf0f1e378f766a540bd9f06d17e15cff672585.
- PR / BRANCH: https://github.com/SoftAgentes/DTDCARGO/pull/876, push fast-forward explícito autorizado, sin merge ni publicación.
- PENDIENTES DE ESTA TAREA: resultado de verify, repetición visual independiente y revisión/CI del Director.
- FUERA DE ALCANCE DETECTADO: paginación preexistente del comprobante; PR #875.
- Impacto documental: solo este handoff; regla §24 y diseño no cambian. Gobernanza: cumplimiento de allowlist del encargo, sin escrituras DB ni datos reales.
- HANDOFF AL DIRECTOR: repetir arnés sobre el SHA publicado con salida propia; el comprobante y ambas rutas siguen sin cambios y usan el documento común.

### Evidencia adicional del cierre

- La suite global detectó una regresión de forma del estilo en `papel-bd076.test.ts`: el saldo USD recibía un arreglo en vez del objeto esperado. Corregido preservando el objeto original en todos los valores con tasa/USD; ambos archivos focales PASARON (49/49). Render de referencia repetido tras la corrección (mismos tamaños PDF que antes de este ajuste).
- ESLint focal con cero advertencias: PASÓ. TypeScript focal del proyecto: PASÓ.
- Comparación por píxeles de todos los documentos preservados: ambos PDF con tasa y ambos comprobantes son idénticos antes/después; los comprobantes siguen en dos páginas. Recibo: `%TEMP%/dtd-876-espaciado-despues/comparacion.json`.
- Nota compartida en `dtd-cerebro/buzon/2026-12-02-codex-pdf-sin-tasa.md`, commit local `ed269ea`. Publicación NO completada: pull --rebase rechazado por archivos sin seguimiento preexistentes que serían sobrescritos y push rechazado por non-fast-forward. Se conservó todo; Director puede publicar la nota durante su rutina.
- Incidencia de inicio: el claim con el identificador Orca completo fue rechazado por sus dos puntos; se adquirió con el owner válido `worker-7c4efd6b` y se comprobó con guard antes del commit.

### Resultado final del encargo de espaciado

Este cierre sustituye los estados «en ejecución» y pendientes de verify de la sección anterior.

- COMMITS: `0dcf0f1e378f766a540bd9f06d17e15cff672585` (espaciado) y `bcff33266fea9c7a610270ec71389f76ff1f03a4` (preservar forma del estilo con tasa/USD). Ambos publicados por fast-forward explícito en la rama de la PR #876; el commit documental de esta sección no cambia producto.
- VALIDACIÓN: `pnpm verify` FALLÓ, exit 1; 14/17 pasos medidos. Harness PASÓ con 396 pruebas y 5 omisiones; lint PASÓ con 57 advertencias del árbol; límites RSC, tipos, cuatro Edge Functions, docs, numeración, constantes, componentes, gobernanza y símbolos de migraciones PASARON. Build de producción PASÓ; el script restauró tsconfig.json y el árbol quedó limpio antes de este cierre.
- Suite global, reintento sobre producto corregido: 1477 archivos aprobados, 1 fallido, 6 omitidos; 23582 pruebas aprobadas, 1 fallida y 47 omitidas. El único fallo persistente es `lib/studio/__tests__/crm-carga-kommo.migration.test.ts:305`: spawnSync bash devuelve status null donde espera 2. FUERA DE ALCANCE DETECTADO; no se modificó.
- E2E FALLÓ tras su reintento: 229 aprobados, 18 fallidos, 20 omitidos. Fallos en calculadora (hidratación, sin peso y standalone) y cabeceras de ficha-chat; ejecución sintética deny-only, sin DB real. Detalles y trazas en el log local completo. No se atribuye causalidad del PDF a estos fallos y no se modificaron módulos ajenos.
- migrations-applied NO EJECUTADO por variables Supabase ausentes; sql-tests y schema-rebuild NO DISPONIBLES por Docker ausente. Cierre global INCOMPLETO además de FALLIDO, sin aplicar migraciones ni copiar secretos.
- Pruebas focales finales de factura y papel BD-076 PASARON (49/49), ESLint focal PASÓ, render de ambas rutas PASÓ. La regresión de forma del estilo detectada en la primera pasada global quedó corregida y también pasó en el reintento completo.
- PENDIENTES DE ESTA TAREA: repetición visual independiente, revisión y CI en cabeza exacta por el Director. Sin merge, publicación web ni nuevas PR. No se declara §24 done ni aceptación humana.
- HANDOFF AL DIRECTOR: producto listo para repetir visual; usar salida propia del arnés original sobre la cabeza publicada. Evidencia en las carpetas temporales indicadas arriba y log `%TEMP%/dtd-876-espaciado-verify.log`. Pendiente externo: publicar nota local de dtd-cerebro cuando se resuelva su conflicto preexistente de archivos sin seguimiento.
