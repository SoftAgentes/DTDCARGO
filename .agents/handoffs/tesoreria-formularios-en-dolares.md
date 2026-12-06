# Tesorería: formularios «Nueva CxP» y «Registrar pago» en dólares

- Fecha: 2026-12-01.
- Task ID: `tesoreria-formularios-en-dolares`.
- Owner / claim: subagente Worker `agent-abf71eb2f6926ba83` (encargo de Dir_DTD).
- Worktree: `.claude/worktrees/agent-abf71eb2f6926ba83` (el mismo de la #866,
  limpio al cambiar de rama; guard PASÓ).
- Rama: `SoftAgentes/tesoreria-formularios-en-dolares`, desde `origin/main` =
  `1da35936d` (merge de la #866).
- SDD: 0687, nueva §22 (addendum; la #868 trae su propia §21).
- Permisos: publicar la rama y abrir la PR contra `main`. No fusionar ni publicar.
  Sin migraciones. No cambiar cómo se guardan los montos ni el asiento.

## Objetivo

Principio de Sam (2026-12-01, textual): «Todo el sistema tiene que ser en
dólares. Si nosotros metemos a un proveedor (como lo hace QuickBooks), por
ejemplo en yuanes, automáticamente está el factor yuanes, pero se convierte a
dólares con una tasa que pongamos. Igual pasa con los bolívares: solamente si se
requiere alguna factura fiscal es que se va a transformar a bolívares. Mientras
tanto, todo el sistema de visualización va a ser en dólares y los reportes en
dólares.» Para los formularios, «Solo dólares» con el modelo QuickBooks que
Dir_DTD le explicó a Sam (no lo objetó).

## Lo que encontré antes de cambiar

- **Nueva CxP:** el servidor ya exige tasa fuera de USD/USDT
  (`tasaDelDocumento` en `lib/studio/fx-rates.ts` + `validateBillInput`,
  SDD-0569): la escrita o, si viene vacía, la vigente de `fx_rates`; sin
  ninguna, rechaza. Se reutilizó sin cambios. Pero el formulario ignoraba los
  `fieldErrors` (la acción de la página los aplanaba a `error`), el campo de
  monto decía `$` sobre bolívares y no había equivalente en USD.
- **Registrar pago:** la RPC `register_supplier_payment_order` (0533) hereda
  moneda y tasa de la CxP, pero **no** rechaza una CxP en VES/CNY sin tasa: el
  pago se guardaba con `fx_rate` nulo. No hace falta migración: la validación
  va en la acción `registerPaymentFor`, antes de la RPC.

## Hecho

- `NumericInput` admite `CNY` (`¥`) y `USDT`; el margen del símbolo crece con
  su largo.
- `monto-en-usd.ts`: `monedaDelCampo`, `unidadDeTasa`, `errorDeTasa`,
  `equivalenteUsd` (con `usdOrNull`) y `quedanTexto`.
- **Nueva CxP** (`BillDrawer.tsx`, `NewBillDrawer`): símbolo real en el monto;
  «Tasa (Bs. por USD)»; equivalente `≈ $X` en vivo. Regla de la 0569 intacta:
  con la tasa vacía y vigente en el catálogo dice «Se usará la tasa vigente:
  36,5000 (BCV, 28/11/2026)» (regla de `fx_rate_on` sobre las filas que pasa
  `page.tsx`, ver abajo), calcula con
  ella y envía `fxRate: null` (el servidor congela la vigente con su fuente).
  Solo se bloquea sin tasa escrita ni vigente: error en el campo
  (`aria-invalid` + `aria-describedby`), foco al campo y `Aviso` de error junto
  al botón. Si el servidor rechaza la tasa, su mensaje va al campo y no se
  repite arriba. Placeholders `0,00` y `ej. 36,50`.
- **Registrar pago** (`PayForm`): símbolo de la moneda de la CxP; equivalente
  en USD; «quedan $X (Bs. Y) pendientes»; CxP sin tasa → explicación en el
  campo (con qué hacer) y «Confirmar pago» deshabilitado. Si el servidor
  rechaza el monto, el detalle va al campo con el foco y el error general solo
  dice «No se registró el pago: revisa el monto».
- **Servidor:** `errorPagoSinTasa` (en `lib/studio/treasury/types.ts`, pura) y
  `registerPaymentFor` devuelve `fieldErrors.amount` sin llamar a la RPC.
  `createBill` y `registerPayment` (acciones de la página) devuelven además
  `fieldErrors`.
- Spec 0687 §22 (pantallas de la #866 + formularios).
- **Efecto visual declarado:** `NumericInput` calcula el margen izquierdo con el
  largo del símbolo: los campos en `Bs.` pasan de 30 a 44 px también en
  Cobranzas y Facturación (`CobranzaDrawer`, `InvoiceDetailClient`,
  `InvoiceDrawer`); los de `$` no cambian.
- `avisos-finanzas-contract.test.ts`: BillDrawer pasa de 2 a 3 avisos (total
  del tramo 63 → 64).

No cambia lo que se guarda (monto en la moneda del documento, tasa congelada),
el asiento ni las RPC.

## Revisión independiente de 43f8ec60f: CHANGES_REQUESTED, atendida

| Hallazgo | Corrección |
|---|---|
| 1 ALTA: exigir tasa escrita cambiaba lo guardado (todo `manual`/override) | Opción (a): tasa vacía + vigente → texto «Se usará…», equivalente con `ultimaTasa`, envía `fxRate: null`; solo bloquea sin escrita ni vigente. Spec §22.2-1 y -5 corregidas |
| 2 MEDIA a11y | Foco a `nb-fx` / `tes-pay-amount`; `Aviso` de error junto al botón; pruebas de `aria-describedby` y foco en los dos campos |
| 3 BAJA mensaje sin salida y duplicado | `errorPagoSinTasa` dice qué hacer; el detalle va solo al campo |
| 4 BAJA padding en Bs. fuera de Tesorería | Declarado en spec §22.2-7 y aquí |
| 5 BAJA placeholders | `0,00` y `ej. 36,50` |
| Renumerar §21 → §22 | Hecho (la #868 aún no estaba en `main` al traerlo: `origin/main` = `1da35936d`) |

## Re-revisión de afeb2264f: CHANGES_REQUESTED, atendida

| Hallazgo | Corrección |
|---|---|
| A MEDIA: `ultimaTasa` anunciaba la última del catálogo, no la que congela `fx_rate_on(emisión)` | `tasasRecientes` (lib/studio/fx-rates.ts) pasa 30 filas por moneda; `tasaVigenteEn` aplica la regla exacta de la 0495 (fecha más reciente <= emisión; ese día bcv 0, manual 1, resto 2) con la fecha de emisión en pantalla. Sin ninguna <= emisión: «La tasa la fija el servidor al guardar.», sin cifra, y deja guardar |
| B MEDIA: el mensaje prometía «que le cargue la tasa», camino inexistente | «si ya tiene pagos, avisa a administración: hace falta corregir la tasa de la CxP y hoy no se puede desde el Studio». Spec §22.2-5 corregida |

Mutantes: sin filtro de fecha (6 fallan), sin precedencia del día (2), la
última del catálogo como antes (3), bloquear si solo hay posteriores (1),
mensaje viejo (1). Tras la re-revisión: `tsc` PASÓ, `eslint` PASÓ, `vitest`
del conjunto ampliado PASÓ (147 archivos, 2210 pruebas) y
`lib/studio/__tests__/fx-rates*.test.ts` PASÓ (incluye `tasasRecientes`).
`main` no se trajo todavía: se trae cuando entre la #868 (su §21 va antes de
esta §22).

## Validación

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit -p .` | PASÓ |
| `eslint` de `app/studio/(app)/tesoreria`, `lib/studio/treasury` y `NumericInput.tsx` | PASÓ (sin avisos tras quitar un import) |
| `vitest` ampliado: `lib/shared`, `lib/studio/{treasury,direccion,costing}`, `app/studio/(app)/{tesoreria,__tests__,cobranzas,facturacion}`, `app/studio/_components`, dos de `lib/studio/__tests__` | PASÓ (147 archivos, 2203 pruebas, tras la revisión) |
| `docs:check` | PASÓ (698 specs) |
| `sdd:check` | PASÓ (solo los choques históricos ya conocidos) |
| Mutante: el formulario guarda sin tasa | FALLA «sin tasa no se guarda» |
| Mutante: el servidor paga una CxP sin tasa | FALLAN 3 (2 de servidor, 1 de pantalla) |
| Mutante: el campo pone «$» sobre VES/CNY | FALLAN 3 |
| Mutante: equivalente mal convertido (monto × tasa) | FALLAN 3 |
| Mutante: la vigente se manda como escrita | FALLA «tasa vacía con vigente…» |
| Mutante: bloquea aunque haya vigente | FALLA «tasa vacía con vigente…» |
| Mutante: sin foco en la tasa / sin `aria-describedby` | FALLA «sin tasa escrita ni vigente…» |
| Mutante: el error de la tasa se repite arriba | FALLA «si el servidor rechaza la tasa…» |
| Mutante: el pago sin foco / repite el detalle arriba | FALLA «si el servidor rechaza el monto…» |
| Mutante: el mensaje sin la salida | FALLA «sin tasa guardada: … qué hacer» |
| `pnpm verify` completo | NO EJECUTADO: lo cubre el CI de la PR |

En el camino, `avisos-finanzas-contract` pidió no poner `role="alert"` a mano
(el rol lo pone `Aviso`): los errores de campo quedaron con `aria-invalid` y
`aria-describedby`.

## Pendientes de esta tarea

- Revisión independiente (carril con revisión previa: pagos y montos) y CI verde.

## FUERA DE ALCANCE DETECTADO

- **CxP viejas en VES/CNY sin tasa ya no se pueden pagar** desde el Studio
  (falla cerrado, como pidió Sam). No hay pantalla para cargarle la tasa a una
  CxP existente: haría falta una corrección de datos autorizada o una función
  nueva «poner tasa a la CxP». Decisión para Sam.
- `page.tsx` pasa 30 filas por moneda: si la emisión es anterior a todas, se
  dice «La tasa la fija el servidor al guardar.» aunque el servidor pudiera
  encontrar una más vieja; no se anuncia cifra falsa, solo se pierde el aviso.
- Una CxP con pagos y sin tasa no tiene salida en el Studio (no hay edición de
  la CxP; Admin › Tasas solo toca `fx_rates`): el mensaje lo dice tal cual.
- Otros formularios con `NumericInput currency="USD"` fuera de Tesorería
  (gastos, facturación) no se revisaron aquí.
