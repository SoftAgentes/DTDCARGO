---
sdd: "0729"
title: "Embarques: precio público estimado cuando no hay factura ni pre-orden"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-21
updated: 2026-12-21
supersedes: null
superseded_by: null
related: ["0012", "0661", "0674", "0689", "0690", "0718", "0726"]
confidencialidad: interno
---

# SDD-0729 - Embarques: precio público estimado cuando no hay factura ni pre-orden

## 1. Contexto y diagnóstico verificado

En la vista de Embarques, un embarque sin fila viva en `invoices` (factura o
pre-orden) dice «Sin precio» porque `textoMonto` en
`app/studio/(app)/embarques/_components/EmbarquesClient.tsx` sólo conoce
`montos`, y `leerMontosDeContenedores` consulta únicamente `invoices`.

El precio público ya existe en el ERP: `rates.is_public` y la RPC anón
`public_cbm_rate()` alimentan la calculadora web (`/tarifas`) y los estimados
de importación (`lib/studio/document-import/estimate.ts`). La tarifa del
cliente también existe en las listas de precios (`resolveRateForClient`,
SDD-0269). Hoy Embarques no usa ninguna de las dos cuando todavía no hay
documento de facturación.

La regla de facturación no cambia: Facturación sigue exigiendo sus líneas y
documentos; esto es sólo una lectura estimada de referencia para el equipo que
ve Facturación.

## 2. Decisión

1. **Prop separada en el servidor.** La página prepara `estimados` (tipo
   `EstimadosDeContenedores`) para los embarques sin factura ni pre-orden y la
   pasa a `EmbarquesClient` aparte de `montos`. No se reutiliza el campo de
   monto facturado ni se suman estimados dentro de `MontoAcumulado`.
2. **Fórmula reutilizada.** El monto estimado se calcula con
   `calcularEnvioLCL` de `lib/calculadora.ts`, la misma función de la
   calculadora pública y de los estimados de importación. Se le pasan el CBM y
   el peso del embarque, el destino en Venezuela resuelto al catálogo de
   ciudades del calculador y la tarifa por CBM/piso. No se duplican fórmulas
   de volumen, densidad, piso ni entrega nacional.
   - Servicios con fórmula por volumen: `puerta_a_puerta_DDP` (modo `ddp`,
     ciudad de destino del embarque) y `consolidado_lcl` (modo `consolidado`,
     destino sintético hasta puerto de la calculadora). FCL y transporte
     terrestre no tienen precio público por volumen/peso en ese motor y se
     quedan sin estimado.
   - Sin CBM positivo, destino desconocido o alerta de la calculadora no se
     inventa un monto.
3. **Orden de tarifa: cliente → pública.**
   - Si el cliente tiene una tarifa propia, precio pactado o descuento en su
     lista (`resolveRateForClient`, origen distinto de `casa`), manda esa.
   - Si no, se usa la tarifa pública (`getPublicCbmRate()`, la misma de
     `/tarifas`) y, como último recurso, la tarifa de la casa si la pública no
     estuvo disponible. Para `consolidado_lcl` sin tarifa del cliente se usa
     la tarifa pública del consolidado de la calculadora
     (`CONSOLIDADO_CBM_RATE`).
4. **Etiqueta clara.** En la vista, el monto estimado se muestra siempre como
   «Estimado $…» (nunca como un total facturado). La franja aclara «Precio
   estimado, no facturado» y el encabezado del contenedor lo rotula «Estimado»
   detrás del mismo ojo de privacidad que el total sin facturar.
   - `Pagado` y `Saldo` quedan en «—» mientras no haya factura/pre-orden: el
     balance no se calcula sobre un estimado.
5. **La factura manda siempre.** Los embarques con fila viva en `invoices`
   (factura o pre-orden, incluidos borradores) quedan fuera de `estimados` en
   el servidor y, además, `sumarEstimados` salta cualquier embarque cuyo
   `MontoAcumulado.facturas` sea mayor que 0. Con factura se muestra el monto
   real y no el estimado.
6. **Visibilidad en el servidor.** `estimados` sólo se calcula y se pasa con
   el mismo candado que los montos: rol `accounting` o `admin` y puerta del
   módulo `invoices` abierta (`moduleViewDenial(supabase, "invoices") === null`).
   Los demás roles no leen tarifas ni reciben la prop. El Portal del cliente no
   usa esta vista ni esta prop, así que el cliente no ve un precio que no se le
   ha fijado.
7. **Sin migraciones.** No se agrega ni modifica esquema, RLS ni permisos.
   Tampoco cambia la lógica de facturación, totales, `precioManual` ni el
   catálogo de la SDD-0726.

## 3. Alcance

### Entra

- Lectura y cálculo de estimados por embarque desde el servidor
  (`lib/studio/embarques-precio-estimado.ts`), con caché por cliente/ruta y
  lectura de la tarifa pública una sola vez por página.
- Prop `estimados` en `EmbarquesClient`, con render en encabezado, franja de
  totales y detalle por cliente; helpers puros `sumarEstimados` en
  `embarques-contenedores.ts`.
- Pruebas focales de cálculo, prioridad de tarifa, factura vs. estimado y
  visibilidad por rol.

### No entra

- Facturación, pre-órdenes, emisión, totales, IVA, correos o PDF.
- Portal del cliente, móvil o sitio público.
- Tarifas del catálogo, `precioManual` o cambios de la SDD-0726.
- Migraciones, RLS o cambios de roles/permisos.
- FCL, transporte terrestre o cualquier servicio sin fórmula pública por
  volumen/peso.

## 4. Allowlist exacta

- `lib/studio/embarques-contenedores.ts`
- `lib/studio/embarques-precio-estimado.ts` (nuevo)
- `app/studio/(app)/embarques/page.tsx`
- `app/studio/(app)/embarques/_components/EmbarquesClient.tsx`
- `lib/studio/__tests__/embarques-precio-estimado.test.ts` (nuevo)
- `app/studio/(app)/embarques/__tests__/page-estimados-por-rol.test.ts` (nuevo)
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.estimados.test.tsx` (nuevo)
- `docs/specs/0729-precio-publico-estimado-embarques/spec.md`
- `docs/specs/README.md`
- `.agents/handoffs/task_b0fc209cb2cd.md`

## 5. Criterios de aceptación

1. Sin factura ni pre-orden, un embarque DDP con CBM y destino conocidos
   muestra un monto estimado con la etiqueta «Estimado», calculado con la
   tarifa pública y la fórmula de `calcularEnvioLCL`.
2. Si el cliente tiene tarifa propia/pactada/descuento, el estimado usa esa
   tarifa antes que la pública.
3. Si el embarque tiene factura o pre-orden, se muestra el monto real y no el
   estimado; el saldo se mantiene oculto hasta facturar.
4. Un rol sin permiso de Facturación no recibe la prop `estimados`, no se leen
   tarifas para él y la vista no pinta ningún estimado.
5. El Portal del cliente no muestra el estimado (no se toca su superficie).
6. No hay migración ni cambio en facturación, `precioManual` o el catálogo.

## 6. Evidencia

Se registra en el handoff `.agents/handoffs/task_b0fc209cb2cd.md` con los
resultados reales de las pruebas focales, ESLint de los archivos tocados,
`tsc`, `docs:check` y `sdd:check`.
