# SDD-0687 fase 5a — PDF e impresos a `1.234,50`

- Owner: Worker (subagente del Director Dir_DTD), sesión `worker-0687-fase5a`
- Rama: `SoftAgentes/0687-fase5a-impresos`, base `origin/SoftAgentes/0687-fase4-cierre` (`50ffff167`, PR #851 sin fusionar)
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §17
- Permisos: push de la rama propia y PR a `main`. Sin merge ni publicación.

## OBJETIVO ORIGINAL

Pasar a `1.234,50` los PDF (factura, estado de cuenta, recibo, finiquito), el
recibo de cobranza imprimible, el packing list confirmado y los libros y
comprobantes fiscales impresos, según la decisión 4 A de Sam del 2026-12-01
(«Todo a 1.234,50 (Recomendado)») y «Sí, confirmo la A» (decisiones 3, 5, 7
y 8). Bajar el contrato de salida.

## COMPLETADO

- `montoConMoneda` (factura y estado de cuenta, y sus notas): `USD 1.234,50`,
  `USD -250,00`; `NaN` da `USD —` (antes `USD 0.00`). Abono con `-` delante.
- `usd()` de `pdf-doc.tsx` con `fmtUsd`; `recibo-pdf.tsx` deja su copia.
- `fmtAmount` de `receipt-template.ts` delega en el formateador único.
- `document-import/pdf.tsx`: `fmtNumero`/`fmtAmount` (agrupa desde 4 cifras);
  expone `cifrasDelPapel` para pruebas.
- Fiscal: los impresos usan los mismos formateadores que la pantalla. CSV sin tocar.
- Contrato de salida: 30 → 24 archivos, `enUS` 29 → 23, `dolar` 29 sin cambio.
- Enmienda §17 con las citas de Sam y allowlist exacta.
- No toca `lib/shared/cifras.ts` ni `lib/money.ts`.

## VALIDACIÓN

- PASÓ: vitest de `lib/studio/pdf`, `lib/studio/receipts`,
  `lib/studio/document-import/pdf.test.tsx`, `app/studio/(app)/fiscal`,
  `lib/studio/renditions`, `lib/portal` (96 archivos, 1499 pruebas, 6 omitidas
  por fuente CJK ausente, preexistente).
- PASÓ: `cifras-salida-contract.test.ts`, `kpi-cifra-en-tinta-contract.test.tsx`
  y consumidores (ruta del estado de cuenta, avisos de finanzas, color g4/g8,
  frontera del Portal): 8 archivos, 97 pruebas.
- PASÓ: eslint sobre lo tocado (0 errores; 1 aviso preexistente `jsx-a11y/alt-text`
  en el `Image` de react-pdf). `tsc --noEmit` sin errores. `docs:check` y `sdd:check`.
- NO EJECUTADO: `pnpm verify` (por encargo: otros Workers; el portón es el CI).
  Render real del packing list con fuente CJK (prueba omitida sin la fuente).

## PENDIENTES DE ESTA TAREA

- Cuando #851 entre a `main`, traer `main` con merge y repetir las pruebas enfocadas.
- Revisión visual de un PDF real (factura, estado de cuenta) en la imagen de prueba.

## FUERA DE ALCANCE DETECTADO

- `usdConSigno` de transportistas conserva `−` (U+2212); ya anotado en §16.4.
- Resto de la fase 5 (correos, WhatsApp, recordatorios, CSV/Excel) y fase 6: otros Workers.

## Impacto documental

Spec 0687 §17 actualizada. Sin otros documentos canónicos afectados.
