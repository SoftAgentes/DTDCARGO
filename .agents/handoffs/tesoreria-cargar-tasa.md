# Tesorería: botón «Cargar tasa» en CxP viejas sin tasa

- Fecha: 2026-12-01.
- Task ID: `tesoreria-cargar-tasa`.
- Owner / claim: subagente Worker `agent-abf71eb2f6926ba83` (encargo de Dir_DTD).
- Worktree: `.claude/worktrees/agent-abf71eb2f6926ba83` (guard PASÓ).
- Rama: `SoftAgentes/tesoreria-cargar-tasa`, desde `origin/main` = `ad410ea60`.
- SDD: 0687, addendum previsto §24 (aún no escrito).
- Estado: **DETENIDO antes de programar.** Hace falta una migración y tocar
  asientos; según el encargo, eso pide el OK nominal de Sam. No hay código ni PR.

## Objetivo

Decisión de Sam (2026-12-01): «Botón «Cargar tasa»». La opción decía: «Una
acción en la CxP, solo para admin, que le pone la tasa una sola vez (con
registro de quién y cuándo). Puede pedir una migración pequeña con tu OK
nominal.»

## Investigación (solo lectura del repo; no se leyó producción)

1. **RLS y grants de `supplier_bills`:** sí permiten el UPDATE.
   `supplier_bills_accounting_update` (0470) deja actualizar cualquier columna
   a `accounting` y `admin` del tenant, y `authenticated` tiene `update`.
   «Solo admin» no existe en la base: hoy `accounting` también puede cambiar
   `fx_rate` por PostgREST. Desde la acción del servidor solo se podría filtrar
   por rol en el código.
2. **Triggers que lo impidan:** ninguno. `supplier_bills` no tiene
   `write_version` (solo `invoices` lo tiene, 0495), ni trigger de
   inmutabilidad. Sus triggers son `supplier_bills_touch` (updated_at, 0088),
   `audit_d2_supplier_bills` (0290) y `supplier_bills_validate_cost_link` (0536,
   solo el vínculo de costo). Las columnas `fx_rate_source` (check bcv, manual
   u operacion), `fx_rate_valid_on` y `fx_rate_is_override` existen (0495).
   «Una sola vez» se podría hacer con `update … where fx_rate is null` (atómico
   por fila), pero solo en la acción: un PATCH directo de `accounting` lo
   saltaría.
3. **Registro de quién y cuándo: NO alcanza sin migración.** El trigger
   `audit_d2_financial_change` (0290, la única versión) solo registra en
   `supplier_bills` los cambios de `status` o `deleted_at`; cualquier otro
   UPDATE cae en `v_changed := false` y **no deja rastro**. Tampoco se puede
   registrar desde la acción: `append_audit_event` solo lo ejecuta
   `service_role` (0294). Lo único que quedaría es `updated_at`, sin autor.
4. **El asiento contable SÍ depende de la tasa.** `postBillJournalEntry`
   (`lib/studio/accounting/bill-posting.ts:137-138`) devuelve
   `skipped: "missing-fx-rate"` sin tasa, y antes de la SDD-0572 (2026-10-20)
   una VES sin tasa sumaba 0 y caía en `zero-amount`. **Inferencia:** las CxP
   VES/CNY sin tasa no tienen asiento de causación (`journal_entry_id` nulo).
   Cargar la tasa sin asentarlas deja la contabilidad sin ese gasto ni la deuda
   en 2.1.1. Lo mismo pasa con sus pagos: `postSupplierPaymentJournalEntry` no
   asienta sin tasa.
5. **Pagos ya hechos sobre esas CxP:** la orden hereda moneda y `fx_rate` de la
   CxP (RPC de la 0468/0533), así que tienen `fx_rate` nulo. Hoy se ven «Sin
   tasa» (#866), no suman a los KPI en USD y, por la inferencia del punto 4, no
   tienen asiento. `supplier_payments` tiene la misma RLS de UPDATE
   (accounting/admin, 0470) y el mismo trigger de auditoría, que solo registra
   `deleted_at`.
6. **Cuántas hay:** no lo sé. Medirlo pide leer producción (un conteo de
   `supplier_bills` con `currency in ('VES','CNY') and fx_rate is null and
   deleted_at is null`, y de sus `supplier_payments`), y eso necesita la
   autorización de Sam.

## Diseño propuesto (para el OK nominal)

### Opción A (recomendada): RPC atómica + asientos desde la acción

Migración nueva (número a reservar con el Director):

- `public.set_supplier_bill_fx_rate(p_bill_id uuid, p_rate numeric,
  p_is_override boolean)`, `security definer`, `search_path = ''`, execute solo
  a `authenticated`:
  - exige `current_studio_role() = 'admin'` y el tenant de la sesión;
  - `select … for update` de la CxP; rechaza si no existe, está borrada o
    anulada, si la moneda no es VES/CNY, o si `fx_rate is not null` («una sola
    vez»);
  - con `p_is_override = false` toma la tasa de `fx_rate_on(tenant, currency,
    issue_date)` y guarda su `source` y `valid_on`; con `true` guarda la escrita
    como `manual`, `valid_on = issue_date`, `is_override = true` (la semántica
    de `tasaDelDocumento`, SDD-0569);
  - pone la misma tasa a sus `supplier_payments` vivos con `fx_rate` nulo
    (heredan la de la CxP, como hace la RPC de pago);
  - llama a `append_audit_event` con `bill_fx_rate_set`, actor `auth.uid()`,
    antes/después (`fx_rate`, `fx_rate_source`, `fx_rate_valid_on`,
    `fx_rate_is_override`) y los ids de los pagos tocados.
- Opcional y recomendable: un trigger `before update` en `supplier_bills` que
  impida cambiar `fx_rate*` una vez puestos, salvo dentro de la RPC (una GUC
  local), para que «una sola vez» y «solo admin» valgan también contra un PATCH
  directo.
- La acción de servidor (`setBillFxRate`) llama a la RPC y después, con la tasa
  ya guardada, intenta los asientos que faltan: `postBillJournalEntry` de la
  causación y `postSupplierPaymentJournalEntry` de cada pago (best-effort e
  idempotentes, como hoy al crear: `entry-already-exists`).

### Opción B: sin RPC de pagos

Igual que A, pero sin tocar `supplier_payments` ni sus asientos: la CxP queda
con tasa y se puede pagar; los pagos viejos siguen «Sin tasa» y sin asiento.
Más chica, pero deja la contabilidad incompleta y el KPI de pagado sin ellos.

### Opción C: sin migración (no la recomiendo)

UPDATE desde la acción con `.is("fx_rate", null)` y filtro de rol en código. No
cumple «registro de quién y cuándo» (el trigger no lo registra y la acción no
puede escribir en la auditoría), «solo admin» y «una sola vez» no valen contra
PostgREST, y los asientos quedan igual que en A.

### En las tres

- En el drawer, solo para admin y CxP VES/CNY con `fx_rate` nulo: botón «Cargar
  tasa», formulario con la tasa propuesta por `tasaVigenteEn` para
  `issue_date` (editable; si se edita va como override).
- Después, el mensaje de `errorPagoSinTasa` (`lib/studio/treasury/types.ts`)
  pasa a decir que un admin puede cargar la tasa desde la CxP.
- Pruebas: solo admin, una sola vez, sin tasa → con tasa, el pago queda
  habilitado; en SQL (PGlite) la RPC y, si va, el trigger.

## Preguntas para Sam (vía Dir_DTD)

1. OK nominal a la migración de la opción A (o B).
2. ¿Asentar en la contabilidad la causación de esas CxP y sus pagos al cargar
   la tasa? Sin eso, la tasa queda puesta pero el libro sigue sin esos montos.
3. Autorización para un conteo en producción de CxP VES/CNY sin tasa y de sus
   pagos (solo el número, sin montos).

## Validación

No aplica todavía: no hay código. Fuentes leídas: migraciones 0088, 0290, 0294,
0468, 0470, 0495, 0533, 0536; `lib/studio/accounting/{bill-posting,supplier-payment-posting}.ts`;
`lib/studio/treasury/{treasury-actions,types}.ts`; `lib/studio/fx-rates.ts`.

## FUERA DE ALCANCE DETECTADO

- La auditoría D2 de `supplier_bills` y `supplier_payments` no registra cambios
  de montos ni de tasa (solo `status`/`deleted_at`): un PATCH de `accounting`
  sobre `total_amount` o `fx_rate` hoy no deja rastro. Vale una revisión aparte.
