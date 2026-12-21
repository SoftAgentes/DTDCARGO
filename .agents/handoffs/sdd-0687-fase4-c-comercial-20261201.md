# SDD-0687 fase 4, grupo C (comercial): formato a mano al formateador único

Fecha: 2026-12-01. Rama `SoftAgentes/0687-fase4-c-comercial`, base `SoftAgentes/0687-fase3-formateador-desde-main` (PR #845, sin fusionar). Cuando #845 entre a `main`, traer `main` con merge.

## Qué cambió

Los números que se muestran en cotizador, órdenes de compra y de venta, proveedores, reclamos, costing, tarifas, clientes (estado de cuenta, dirección de entrega) y fidelización pasa por `lib/money.ts` (`fmtUsd`, `fmtAmount`, `fmtNumero`, `fmtMedida`) en vez de `toLocaleString("en-US")` o `toFixed`.

- Montos: `$1.234,50`. Los helpers locales `fmt`/`fmtMoney` de OC y OV quedan como envoltorios de `fmtAmount`/`fmtNumero`.
- Porcentajes de costing, scorecard, fidelización y `fmtDescuento`: coma decimal.
- Peso del estimado: `fmtMedida(kg, "kg")` (`1.250 kg`).
- Mensajes de error al usuario con montos (`payment-types`, `fidelizacion/actions`) usan `fmtUsd`.
- Cifras no válidas se ven «—» (decisión 8 A) en lugar de `NaN` o `$0.00`.

- Revisión de #849: el `$` escrito a mano delante de un número (tarifas del cotizador y de ImportRatesDrawer, órdenes de compra y venta, reclamos, costing, packing lists) pasó a `fmtUsd`/`fmtMonto`, para que el negativo salga `-$` y el inválido «—». Se quitaron los envoltorios `fmt`/`fmtMoney` de OC y OV.
- `lib/studio/payment-types.ts` pertenece a Cobranzas (grupo A) y se tocó aquí solo para el monto del mensaje de saldo.
- `RateSuggestionLine` del QuoteDrawer se exporta para poder probarla.

## Clasificación de lo que NO se tocó (toFixed internos o fuera de alcance)

| Sitio | Motivo |
|---|---|
| `cotizador/actions.ts` (total del correo de aviso y `notes` de la orden convertida) | Correo y texto persistido: no es pantalla; el correo es de otra fase. |
| `clientes/_components/ClientDrawer.tsx` (lat/lng `toFixed(6)`) | Coordenadas en inputs que luego se guardan. |
| `lib/studio/quote-types.ts` `buildQuoteBreakdown` (`toFixed(3)` del volumen) | Fuente única del texto de WhatsApp y del PDF: fuera del grupo. |
| `buildCostingCsv` | CSV, fase 5. |
| Peso y CBM de las filas del packing list (`Num`, 2 y 3 decimales fijos) | Siguen con decimales fijos; pasarlos a `fmtMedida` queda para una pasada de medidas. |
| `ReferralSettingsDrawer` (`$` suelto junto a un input) | Es un adorno de input, no una cifra. |
| Fechas con `toLocaleDateString("es-VE")` | No son cifras. |

## Verificación

- `pnpm exec tsc --noEmit`: PASÓ.
- `pnpm exec eslint` sobre los archivos tocados: PASÓ.
- Vitest enfocado: ver resultado en la PR.
- `pnpm verify` completo: NO EJECUTADO (el portón es el CI).

## FUERA DE ALCANCE DETECTADO

- `buildQuoteBreakdown` conserva `toFixed(3)` para el volumen en WhatsApp/PDF: lo atiende el grupo de PDF y WhatsApp.

## Impacto documental

Ninguno más allá de este handoff; la spec ya cubre la fila 4 de §5.
