# Tesorería: formularios «Nueva CxP» y «Registrar pago» en dólares

- Fecha: 2026-12-01.
- Task ID: `tesoreria-formularios-en-dolares`.
- Owner / claim: subagente Worker `agent-abf71eb2f6926ba83` (encargo de Dir_DTD).
- Worktree: `.claude/worktrees/agent-abf71eb2f6926ba83` (el mismo de la #866,
  limpio al cambiar de rama; guard PASÓ).
- Rama: `SoftAgentes/tesoreria-formularios-en-dolares`, desde `origin/main` =
  `1da35936d` (merge de la #866).
- SDD: 0687, nueva §21 (addendum).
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
  «Tasa (Bs. por USD)» obligatoria; equivalente `≈ $X` en vivo; sin tasa
  escrita no llama al servidor y el error va debajo del campo
  (`aria-invalid` + `aria-describedby`); si el servidor rechaza la tasa, su
  mensaje va al mismo lugar.
- **Registrar pago** (`PayForm`): símbolo de la moneda de la CxP; equivalente
  en USD; «quedan $X (Bs. Y) pendientes»; CxP sin tasa → explicación en el
  campo y «Confirmar pago» deshabilitado.
- **Servidor:** `errorPagoSinTasa` (en `lib/studio/treasury/types.ts`, pura) y
  `registerPaymentFor` devuelve `fieldErrors.amount` sin llamar a la RPC.
  `createBill` y `registerPayment` (acciones de la página) devuelven además
  `fieldErrors`.
- Spec 0687 §21 (pantallas de la #866 + formularios).

No cambia lo que se guarda (monto en la moneda del documento, tasa congelada),
el asiento ni las RPC.

## Validación

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit -p .` | PASÓ |
| `eslint` de `app/studio/(app)/tesoreria`, `lib/studio/treasury` y `NumericInput.tsx` | PASÓ (sin avisos tras quitar un import) |
| `vitest` ampliado: `lib/shared`, `lib/studio/{treasury,direccion,costing}`, `app/studio/(app)/{tesoreria,__tests__}`, `app/studio/_components`, dos de `lib/studio/__tests__` | PASÓ (130 archivos, 2043 pruebas) |
| `docs:check` | PASÓ (698 specs) |
| `sdd:check` | PASÓ (solo los choques históricos ya conocidos) |
| Mutante: el formulario guarda sin tasa | FALLA «sin tasa no se guarda» |
| Mutante: el servidor paga una CxP sin tasa | FALLAN 3 (2 de servidor, 1 de pantalla) |
| Mutante: el campo pone «$» sobre VES/CNY | FALLAN 3 |
| Mutante: equivalente mal convertido (monto × tasa) | FALLAN 3 |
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
- `createBillFor` sigue aceptando la tasa vigente de `fx_rates` cuando la tasa
  llega vacía (SDD-0569). El formulario ahora siempre la exige escrita; si Sam
  quiere que el servidor también la exija escrita, es un cambio de la regla de
  la 0569.
- Otros formularios con `NumericInput currency="USD"` fuera de Tesorería
  (gastos, facturación) no se revisaron aquí.
