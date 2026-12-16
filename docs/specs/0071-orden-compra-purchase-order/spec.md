---
sdd: "0071"
title: "Orden de compra (Purchase Order · compra asistida → Bill): el lado COMPRAS del modelo QuickBooks"
status: done
author: "Claude Code (carril comercial · sesión con founder 2026-06-07)"
created: 2026-06-07
updated: 2026-12-16
supersedes: null
superseded_by: null
related: ["0061", "0057", "0044", "0021", "0041", "0043", "0058", "0062", "0016", "0489"]
confidencialidad: interno
---

# DTD-0071 — Orden de compra (Purchase Order · compra asistida)

> **Nota de numeración (2026-06-12):** renumerado de **0063 → 0071** y migración **0114 → 0124**. Los números 0063 (`servicios-detalle-publico`) y 0114 (`financiero_china`) ya estaban tomados en `main` cuando se cortó este lane; 0071/0124 verificados libres en todas las ramas. Sin cambios de lógica — solo numeración (carpeta, front-matter, comentarios y archivo de migración).

> Sub-SDD de **0061 Fase D** (lado COMPRAS). Construye la **OC de DTD**: cuando DTD
> **compra la mercancía POR el cliente** (agente de compra · "compra asistida"),
> registra qué le compra al proveedor → al recibir genera el **Bill** (0044). Cierra
> la simetría QB: ventas (Orden de venta → Factura) ↔ compras (Orden de compra → Bill).

## 1. Resumen en una línea

DTD crea una **Orden de compra `OC-YYYY-NNNN`** para comprarle al proveedor chino por
cuenta del cliente; la OC trackea proveedor + ítems + costo, se liga (opcional) a la
Orden de venta que la originó, y **al recibir la mercancía genera un Bill** en Tesorería.

## 2. Por qué (grounding · verificado)

- **La compra asistida ya es un negocio real, sin riel en el ERP.** El espejo Kommo
  (SDD-0043) tiene un pipeline **"Compra asistida" con 232 leads** (SDD-0062 §2.1, dato
  de prod). Hoy el ERP **no modela** ese flujo → no hay trazabilidad ni Bill automático.
- **El lado COMPRAS del QB está a medias.** 0061 §4 mapea Órdenes de compra = 2 sub-tipos:
  *OC de cliente* = **Prealertas** (0057, **existe**) y *OC de DTD* (**NUEVA**). El Bill ya
  existe (**0044 Tesorería**: `bill-queries.ts`, `BillDrawer`, `supplier-payment-posting`).
  Falta la **OC de DTD** y su puente a Bill.
- **Cierra la cadena de trazabilidad** que pidió el founder: `Bill ← OC de DTD ← Orden de
  venta ← Estimado` (los 3 links).

## 3. Decisiones ancladas (con el founder · sesión 2026-06-07)

1. **OC de DTD = entidad nueva** (`purchase_orders`, `OC-YYYY-NNNN`). **NO absorbe la
   prealerta** — la prealerta (OC de cliente) sigue siendo su propia entidad (0057). El
   **módulo "Órdenes de compra" LISTA las dos** (prealertas etiquetadas "OC cliente" +
   purchase_orders "OC DTD"). Mismo criterio "link, no absorber" que la Orden de venta.
2. **Genera Bill al recibir** (0044). La OC de DTD, al confirmarse la recepción, crea el
   Bill (lo que DTD le debe al proveedor) → Pay Bills / Tesorería.
3. **Link opcional a Orden de venta** (`purchase_orders.sales_order_id`, nullable). Una OC
   puede nacer de una OV (drop-ship) **o standalone** (un lead de "Compra asistida" de Kommo
   pide comprar, sin OV previa) → la OC NO depende de que exista la OV.
4. **Proveedor:** reusa `suppliers_cn` (0057) cuando aplica; permite proveedor libre.
5. **No romper datos.** Aditivo. Migración **0124** (verificado libre en todas las ramas al crear).

## 4. Modelo de datos + trazabilidad

```
                       (cliente pide / lead "Compra asistida" Kommo / desde una OV)
                                        │
ORDEN DE COMPRA de DTD (purchase_orders, OC-)   ← NUEVO en 0071
  · client_markbox · supplier (suppliers_cn | libre) · ítems + costo USD
  · sales_order_id (→ OV, nullable) · status · bill_id (nullable)
        │ recepción confirmada (mercancía llega / proveedor factura a DTD)
        ▼
BILL (0044 Tesorería)  → Pay Bills
        ▲
        └─ trazabilidad: "este Bill viene de OC-0007 ← OV-0042 ← EST-2026-0042"
```

**Tablas/RPC de 0071 (migración 0124):**
- `purchase_orders` (OC-) + RLS por tenant: `client_markbox`, `supplier_id` (FK
  `suppliers_cn`, nullable) / `supplier_name` libre, `sales_order_id` (nullable, FK futura),
  `status`, `total_cost_usd`, `bill_id` (nullable, link al Bill generado), `notes`, timestamps.
- `purchase_order_items` (líneas): `purchase_order_id`, `description`, `qty`, `unit_cost_usd`, `position`.
- `next_purchase_order_code(p_tenant_id uuid)` → `OC-YYYY-NNNN` (cuenta solo `OC-%`, padding 4).
- Link a `bills` (0044): `purchase_orders.bill_id` (la OC apunta al Bill que generó).

**Status (enum de display):** `borrador → confirmada → recibida → facturada (Bill) → cerrada · cancelada`.

## 5. Approach por fases

### Fase 1 (0071 · ESTE spec) — fundación OC de DTD
- Migración **0124**: `purchase_orders` + `purchase_order_items` + RLS + `next_purchase_order_code` + link a `bills`.
- `lib/studio/purchase-orders/` (queries + types + validators manuales, sin Zod, patrón del repo).
- Crear/editar una OC de DTD (proveedor + ítems + costo); transiciones de status.
- **Recibir → generar Bill**: server action que postea el Bill en Tesorería (reusa
  `supplier-payment-posting` / `bill-queries` de 0044) y liga `bill_id` ↔ `purchase_order_id`.
- Módulo **`/studio/ordenes-compra`**: lista **prealertas (OC cliente) + purchase_orders
  (OC DTD)** juntas + detalle con provenance + drawer de creación.
- Tests (Vitest) de los criterios + helpers puros.

### Fuera de 0071 (sub-SDDs / fases siguientes)
- **Puente OV → OC de DTD** (botón "Convertir en orden de compra" desde la Orden de venta) →
  llega cuando exista la OV (sub-SDD hermano).
- **Cruce con Kommo "Compra asistida"** (importar el lead → OC) — reusa `lib/studio/kommo*`.
- Compra asistida avanzada (cotización al proveedor, tracking de compra, multi-proveedor, pagos).

## 6. Acceptance (Fase 1 · 0071)

- [ ] `purchase_orders` + `purchase_order_items` con RLS por tenant + `next_purchase_order_code` → `OC-`.
- [ ] Crear/editar una OC de DTD (proveedor + ítems + costo); status lifecycle.
- [ ] "Recibir" la OC → **genera un Bill** en Tesorería (0044) con link bidireccional (`bill_id` ↔ `purchase_order_id`).
- [ ] `/studio/ordenes-compra` lista OC cliente (prealertas) + OC DTD (purchase_orders) + provenance.
- [ ] Datos `prealertas`/`bills` intactos. `node scripts/verify.mjs` 🟢. `ui-ux-designer` OK.

## 7. Fuera de alcance

- La **Orden de venta** (sub-SDD hermano) y el puente OV→OC.
- Modificar Prealertas (0057) o Tesorería/Bill (0044) más allá del link/posteo.
- Compra asistida "completa" (negociación, pagos al proveedor, multi-proveedor) — por etapas.

## 8. Diseño

Módulo + drawer nuevos → `ui-ux-designer` antes del commit. Reusa primitivas del Studio
(DrawerShell, Badge, ActionButton, EmptyState, KpiCard) + tokens `var(--*)` + `BRAND.md`.
Norte: el pipeline "Compra asistida" existe en Kommo; sin mockup del Norte para esta pantalla
→ si hace falta diseño nuevo, `DESIGN-CHECK`.

## 9. Notas

- Hereda el patrón de link (SDD-0058 `kommo_lead_id`, 0061 OV↔prealerta) y de posteo a
  Tesorería (0044 `supplier-payment-posting`).
- La OC de DTD es el gemelo "compras" de la Orden de venta: misma mecánica de conversión QB.
- `sales_order_id` queda nullable (FK suave) hasta que exista la entidad Orden de venta.

## 10. Notas de implementación (Fase 1 · vía harness)

**Estado:** Fase 1 implementada en `feat/orden-compra`. Gate `node scripts/verify.mjs` 🟢
(lint + rsc-boundary + typecheck + test + docs:check). Migración 0124 **NO** aplicada a
prod (la aplica el founder). `ui-ux-designer` pendiente antes del commit.

**Archivos:**
- `supabase/migrations/0124_purchase_orders.sql` — `purchase_orders` (OC-) +
  `purchase_order_items` + RLS por tenant (patrón 0088/0096: `by tenant` +
  `service_role all`) + `next_purchase_order_code` (OC-YYYY-NNNN, cuenta solo
  `OC-%`, padding 4) + FK indexes (patrón 0013) + grants explícitos + triggers
  `updated_at`. Extiende el CHECK de `entity_audit_log` con `'purchase_order'`
  (re-arma con la lista completa de 0088 + el nuevo valor; aditivo).
- `lib/studio/purchase-orders/types.ts` — tipos, enum de status + labels/tones,
  grafo de transiciones (`canTransition`/`isTerminalStatus`/`canReceive`),
  cálculo de total puro (`itemLineTotal`/`computeTotalCost`), validador manual
  `validatePurchaseOrderInput` (sin Zod), mapeo puro OC→Bill
  `buildBillPayloadFromPo`, espejo del código `formatPurchaseOrderCode`.
- `lib/studio/purchase-orders/queries.ts` — `listPurchaseOrders`,
  `getPurchaseOrder`/`getPurchaseOrderByCode`, `listPurchaseOrderItems`,
  `purchaseOrderStats` (defensivo si 0124 no está aplicada).
- `lib/studio/purchase-orders/actions.ts` — `createPurchaseOrder`,
  `updatePurchaseOrder` (reemplaza ítems, solo borrador/confirmada),
  `setPurchaseOrderStatus`/`cancelPurchaseOrder` (valida el grafo),
  `receivePurchaseOrder` (⭐ el puente).
- `app/studio/(app)/ordenes-compra/` — `page.tsx` (server) + `actions.ts`
  (re-export "use server") + `_components/OrdenesCompraClient.tsx` (KPIs + 2 tabs:
  OC DTD / OC cliente) + `_components/PoDrawer.tsx` (detalle + provenance +
  recepción, y `NewPoDrawer` con ítems). Entrada al sidebar en grupo COMERCIAL
  (junto a "Proveedores CN"), id `purchase-orders`.
- `lib/studio/purchase-orders/__tests__/types.test.ts` — 24 tests (validadores,
  total, lifecycle, mapeo OC→Bill, código).

**Decisión `expense_account_id` (el punto a resolver del prompt):**
El Bill (`supplier_bills`, 0044) exige `expense_account_id` (cuenta contable). NO se
hardcodea ningún id de cuenta. Al **Recibir**, el form de recepción lista las cuentas
de costo/gasto (`listExpenseAccounts`) y **pre-selecciona la 1ª cuenta COGS (code `5.*`)**
como default sensato (compra de mercadería = costo de venta); el operador puede cambiarla.
La server action `receivePurchaseOrder` **valida "faltan datos: elegí la cuenta de
costo/gasto"** si no llega ninguna, y aborta si el plan de cuentas está vacío. Razón:
robusto contra seeds distintos por tenant + el operador ve/elige la imputación.

**Decisión proveedor del Bill (`supplier_id`):** `purchase_orders.supplier_id` → FK a
`suppliers_cn` (0105, proveedor chino *del cliente*), que **NO** es el `suppliers` (PRV-)
de Tesorería (vendor que *DTD* paga). El Bill necesita un `suppliers`. Al recibir,
`ensureTesorerySupplier()` busca un `suppliers` por nombre (el de la ficha `suppliers_cn`
o el `supplier_name` libre) y, si no existe, **crea uno** (PRV-, type `proveedor_cn`).
Luego reusa `createBillFor` de Tesorería (no duplica la causación) y linka bidireccional
`purchase_orders.bill_id` ↔ Bill + status `facturada`. El `reference` del Bill = el código
de la OC (rastro `Bill ← OC`).

**Lifecycle:** `borrador → confirmada → recibida → facturada → cerrada · cancelada`.
`facturada` la pone SOLO el motor (`receivePurchaseOrder` al crear el Bill), no es
transición manual (el grafo `canTransition` lo prohíbe desde la UI).

**Fuera de Fase 1 (confirmado, no implementado):** puente OV→OC (la entidad Orden de
venta no existe — `sales_order_id` queda nullable sin FK); cruce con Kommo "Compra
asistida"; edición de ítems post-recepción; compra asistida avanzada (cotización al
proveedor, multi-proveedor, pagos). No se tocó Prealertas (0057) ni Tesorería/Bill (0044)
más allá de leer/linkear/postear (createBillFor) y extender el CHECK del audit.

## 11. Adenda propuesta · recepción con CxP transaccional

Estado de la adenda: candidato local para revisión previa. La sección 10 documenta la primera implementación. Esta adenda propone cambiar el escritor de recepción y conserva el resto del ciclo de Compras.

Al causar una orden, Contabilidad o Admin con edición efectiva de Compras elige el PRV financiero por ID en la lista activa de Tesorería de su tenant. El cajón muestra código y nombre para distinguir homónimos. La ficha logística del cliente sigue asociada a la orden y se muestra en la trazabilidad. La recepción usa una cuenta de costo/gasto y un vencimiento opcional. SQL deriva el importe del costo USD de la orden y conserva el código CA como referencia y en el concepto y la nota de la CxP.

La acción existente de Studio llama a `receive_purchase_order_and_create_bill` con el mismo cliente autenticado en todos los intentos. El origen durable en la CxP es `(tenant_id, purchase_order_id)`. La RPC y las claves diferidas confirman la obligación y el `bill_id` que conservan los lectores existentes. Se comunica éxito únicamente con el ID válido de CxP, el ID de la orden solicitada, correlativo CXP válido y un resultado `created` o `already_linked`.

Los reintentos automáticos se limitan a dos transacciones nuevas tras el primer intento, solo ante `23505` con `PO_BILL_CODE_COLLISION`. Se conserva el mismo payload. RPC ausente, caché de esquema anterior o pérdida de respuesta dejan el flujo en esta misma RPC. Para un resultado incierto el cajón conserva los datos, avisa que falta confirmación y permite repetir explícitamente la misma solicitud. El formulario de recepción queda en revisión de solo lectura ante `PO_BILL_LEGACY_REVIEW`.

La selección del PRV sustituye la búsqueda y el alta por nombre que describe la sección 10. Los proveedores logísticos, las órdenes del cliente, el alta manual de CxP, el posteo, los pagos y la conciliación histórica pertenecen a sus flujos actuales.

### Aceptación propuesta

1. Desde Compras se puede abrir una orden ficticia recibida, ver su proveedor logístico y elegir explícitamente un PRV activo. Ante dos PRV homónimos, se envía el ID elegido. Catálogo ausente o vacío y falta de PRV bloquean el envío. Las opciones financieras se serializan como ID, código y nombre.
2. La acción valida UUID y fecha, exige la capacidad financiera y permite que la RPC revalide tenant y edición de Compras. Durante la solicitud el botón evita duplicados y el cajón bloquea cerrar o cambiar la orden. Ante un fallo, el aviso persistente recibe foco. Aplican [FRM-01](../../governance/policies/frm-01.md), [ERR-01](../../governance/policies/err-01.md) y [BTN-01](../../governance/policies/btn-01.md) mediante los controles canónicos.
3. El cajón distingue vínculo creado, vínculo ya existente, revisión de legado y recepción sin confirmar. Un recibo incompleto o de otra orden, un fallo de transporte y `PGRST202` no producen éxito ni escrituras alternativas. El reintento exacto conserva el ID si el intento inicial confirmó.
4. Una orden inexistente y una de otro tenant, consultadas con la misma identidad autorizada en su tenant, devuelven el mismo HTTP 404 y el mismo JSON con `PT404 / PO_BILL_ORDER_NOT_FOUND` y sin efecto persistido. Studio traduce ambos casos a «No encontramos la orden de compra».
5. Las pruebas de PostgreSQL y PostgREST comprueban las ACL reales, la unicidad por tenant y orden, el vínculo recíproco y la colisión de correlativo. HTTP `409/23505` con el diagnóstico específico permite reintentar la RPC. Otros errores no toman ese reintento.
6. Antes de habilitar órdenes nuevas, el corte requiere una migración revisada con default de elegibilidad falso, recarga de caché, evidencia del retiro del escritor anterior y compatibilidad con altas manuales. Con CxP ya creadas se conserva el contrato de lectura y de origen. El [guion de transición](../../../.agents/handoffs/compras-recepcion-cxp.md) sigue siendo la referencia del corte.

### Allowlist propuesta para este corte local

- `app/studio/(app)/ordenes-compra/page.tsx`
- `app/studio/(app)/ordenes-compra/_components/OrdenesCompraClient.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.recepcion.test.tsx`
- `app/studio/(app)/ordenes-compra/_components/ReceiveForm.tsx`
- `lib/studio/purchase-orders/actions.ts`
- `lib/studio/purchase-orders/types.ts`
- `lib/studio/purchase-orders/__tests__/types.test.ts`
- `lib/studio/purchase-orders/__tests__/recepcion-accion-rpc.test.ts`
- `lib/studio/purchase-orders/__tests__/recepcion-transaccional.test.ts`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-base.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-semilla.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_postgrest.py`
- `docs/specs/0071-orden-compra-purchase-order/spec.md`
- `.agents/handoffs/compras-recepcion-cxp.md`

La sección 11 describe el corte del fixture experimental. La propuesta de instalación y su alcance adicional están en la sección 12.

## 12. Propuesta de instalación del contrato de recepción

`0577_recepcion_compra_cxp_atomica.sql` reemplaza el fixture SQL de la sección 11. **0577 es una reserva local provisional.** Se debe volver a cruzar con las referencias, PR y worktrees accesibles antes del corte. El baseline declara la espera y el gate de símbolos documenta el degradado al faltar la RPC o su entrada de caché. La espera no acredita aplicación ni disponibilidad en un entorno compartido.

### DDL y compatibilidad

- `purchase_orders` recibe `bill_origin_ready NOT NULL DEFAULT false`, `enforced_bill_id` generado a partir de `bill_id` solo cuando la orden es elegible, un `CHECK` de estado y una llave compuesta. Se conserva `bill_id` como proyección para los lectores actuales. `supplier_bills` recibe `purchase_order_id` anulable y una llave compuesta. El índice único parcial y dos FK diferidas hacen indivisible el vínculo en ambos sentidos. Un alta manual sigue con origen nulo. Las filas vinculadas o ambiguas previas a la instalación mantienen sus datos y la revisión de legado.
- Los triggers validan el alta de origen incluso por escritura directa, protegen el origen y el importe vinculado y conservan los controles de proveedor y cuenta. La RPC opera con `SECURITY INVOKER`, permiso de ejecución para `authenticated`, membresía Admin/Contabilidad, edición de Compras y las políticas RLS existentes. Los grants de escritura de tabla de `authenticated` se pasan a las columnas previas. La instalación aborta si el rol conserva escritura efectiva sobre el marcador o la proyección nuevos.
- El archivo se ejecuta íntegro en una transacción, con `lock_timeout` de 5 s y `statement_timeout` de 30 s por sentencia. En PostgreSQL 17, la columna generada almacenada reescribe `purchase_orders`. Los índices y la validación de restricciones también toman bloqueos durante el corte. El tamaño, el tiempo y la ventana aceptables requieren medición en una copia de volumen representativo bajo la autorización correspondiente. Que el replay rápido pase con datos ficticios acredita el DDL, no la duración sobre tablas grandes.
- El [ensayo local de volumen](../../../.agents/handoffs/compras-recepcion-cxp.md#medición-local-de-0577) comprobó la reescritura de `purchase_orders` y lectores bloqueados en las dos tablas durante la instalación. Usó 200.002 órdenes y 40.001 CxP ficticias. El dimensionamiento con concurrencia y almacenamiento representativos sigue pendiente.

### Controles de despliegue y aceptación

1. Verificar el SHA y número final, el SQL exacto y el entorno aprobado. Revisar cardinalidades, transacciones largas y bloqueos sobre las dos tablas antes de intentar instalar. Ante timeout o falla de precondición, verificar rollback y programar un nuevo intento. Mantener `DEFAULT false` y no modificar filas existentes en la instalación.
2. En laboratorio, comprobar que una sesión con bloqueo provoca rollback de DDL y ACL, que el instalador conserva una orden facturada con vínculo anterior y otra facturada sin vínculo, y que un alta posterior desde el contrato anterior sigue con elegibilidad falsa. Probar las ACL y `SECURITY INVOKER` sin abrir políticas. Ejercitar el mismo archivo numerado en PGlite y PostgreSQL nativo.
3. Tras la instalación, confirmar el default, ACL, estado de constraints y los conteos del [guion de transición](../../../.agents/handoffs/compras-recepcion-cxp.md). Recargar esquema de PostgREST y esperar a que la RPC responda con su contrato. Confirmar que Studio con RPC ausente informa indisponibilidad y deja la orden consultable. Mantener espera registrada hasta que el dueño valide instalación y ledger.
4. Verificar en navegador local bajo identidad ficticia el PRV explícito, el vínculo creado por la acción real, su recuperación tras pérdida de respuesta, el aviso de legado y los límites de Comercial y tenant ajeno. Posponer el retiro operativo del escritor antiguo y la habilitación a su corte aprobado, según §11. Con vínculos nuevos persistidos, conservar RPC y restricciones al pausar o revertir la web.

### Allowlist adicional de la instalación local

- `supabase/migrations/0577_recepcion_compra_cxp_atomica.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `lib/studio/purchase-orders/__tests__/recepcion-transaccional.test.ts`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-esquema-real.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_volumen.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-real-carreras.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-real-preinstalacion.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-real-compatibilidad.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-real-http.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_postgrest.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_studio.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_studio.mjs`
- `docs/specs/0071-orden-compra-purchase-order/spec.md`
- `.agents/handoffs/compras-recepcion-cxp.md`

## 13. Corte de escritor y causación pendiente

**Estado de revisión.** La instalación de 0577 se mantiene aditiva y deja el default en falso. El guion de corte permite ensayar ambos escritores sobre la base ficticia. La activación operativa de Compras queda bloqueada hasta coordinar y probar la causación contable idempotente. El resultado «CxP vinculada» del candidato de laboratorio confirma la obligación y su vínculo.

1. **Instalar y convivir.** Mantener `DEFAULT false` y el escritor anterior como único escritor de recepción expuesto. Su secuencia es marcar `recibida`, crear la CxP sin `purchase_order_id`, intentar el asiento de causación y actualizar `bill_id` y `facturada`. La FK de 0577 rechaza un enlace incompatible en una orden elegible, pero la escritura anterior podría haber persistido la CxP y su asiento antes. La versión nueva no vuelve al escritor anterior por fallo, caché o respuesta perdida.
2. **Pausar y drenar.** Cerrar el ingreso a las mutaciones mientras haya versiones anteriores alcanzables. El [modo mantenimiento SDD-0505](../../../lib/runtime/maintenance.ts) devuelve HTTP 503 a mutaciones, incluidas Server Actions. Para el corte, cualquier bypass debe estar inhabilitado y los orígenes directos, revisiones anteriores y rutas alternativas deben quedar inaccesibles para usuarios. Las peticiones admitidas antes del cierre deben terminar. Si una queda incierta, pausar y revisar sus efectos por ID. Mantener la barrera hasta constatar que no queda una revisión anterior viva que pueda recibir mutaciones. Solo entonces continuar con un único escritor nuevo.
3. **Cambiar el estado de la base.** El dueño de `purchase_orders` y de la función, o el operador de migración autorizado con esas facultades, ejecuta [pausar](../../../lib/studio/purchase-orders/__tests__/fixtures/recepcion-corte-pausar.sql) en una transacción. Mantiene default falso y revoca `EXECUTE` efectivo a `authenticated`. Los usuarios de Studio conservan las escrituras legítimas de sus columnas previas. Con el retiro del escritor probado y el recibo contable acordado, [activar](../../../lib/studio/purchase-orders/__tests__/fixtures/recepcion-corte-activar.sql) exige ese estado pausado y cambia el default a verdadero y restaura `EXECUTE` juntos. El corte es global para las altas posteriores que omiten el marcador y las filas previas conservan su valor. Contabilidad y Admin siguen sujetos a rol, módulo y RLS. Recargar caché y comprobar la ruta de alta, confirmación y recepción antes de abrir el ingreso a operadores.
4. **Volver a pausa o reanudar.** Si falla una comprobación, cerrar ingreso y drenar, repetir `pausar` y verificar default falso, `EXECUTE` denegado y cero efectos de un intento HTTP. Las obligaciones confirmadas, sus vínculos y la elegibilidad de filas existentes permanecen. Las altas realizadas con default falso entran al backlog. Con la causa resuelta y la revisión aprobada, `activar` restaura ambos controles. Una repetición sobre una orden ya vinculada debe devolver el mismo ID. Nunca reincorporar el escritor antiguo con órdenes elegibles o CxP de origen de Compras.

El backlog queda en revisión por orden. Una orden con vínculo se contrasta contra la CxP y asiento del mismo tenant por sus IDs persistidos. Una `recibida` o `facturada` sin vínculo puede tener CxP o asiento huérfanos por el orden de escrituras anterior. Se revisan estado, auditoría, documento financiero y asiento con evidencia explícita. Queda en espera si falta evidencia de que no se causó antes. Incluso una orden previa sin recepción documentada conserva su marcador hasta una autorización individual de conciliación o incorporación por ID, en un corte separado. No hay promoción masiva ni por nombre, coincidencia de referencia, monto o fecha. Esos datos solo pueden orientar una revisión humana.

La conexión propuesta con Tesorería parte del `bill_id` que devuelve la recepción para `created` o `already_linked`. El [handoff de causación](../../../.agents/handoffs/compras-recepcion-cxp.md#bloqueo-de-integración-de-la-causación-contable) define precondiciones, contrato de recuperación y prueba de concurrencia. La CxP no se crea de nuevo para recuperar un asiento ni se sustituye el asiento automático por una tarea manual.

### Aceptación y alcance del ensayo de corte

- La web archivada de la base debe producir, por la Server Action real, una orden recibida antes de insertar la CxP y luego un asiento DR costo/CR `2.1.1` y su enlace final. Durante el drenaje, repetir exactamente la solicitud anterior ante el ingreso cerrado debe dar 503. Después del retiro, el origin anterior debe quedar sin escucha. El backend del ensayo usa PostgreSQL, RPC y RLS reales, con Auth ficticio y un proxy local como barrera de ingreso.
- La pausa se prueba con default falso y `EXECUTE` revocado. La activación desde un estado no pausado y el intento del rol normal de cambiar el default se rechazan. Después del corte, el formulario normal de Studio debe crear y confirmar una orden elegible, luego una sola CxP, aun si se pierde la respuesta. Al pausar otra vez debe negarse incluso el intento sobre una orden elegible; reanudar debe devolver el mismo vínculo. Las filas previas conservan su clasificación.
- El delta de este corte se acota al texto de SDD-0071, su handoff consolidado, los guiones `recepcion-corte-pausar.sql` y `recepcion-corte-activar.sql`, la prueba `recepcion-transaccional.test.ts`, el runner `recepcion_corte.py` y sus adaptaciones en `recepcion-esquema-real.py`, `recepcion-real-compatibilidad.sql`, `recepcion_postgrest.py`, `recepcion_studio.py` y `recepcion_studio.mjs`.

## 14. Propuesta de causación recuperable por ID de CxP

**Estado.** La 0579 quedó registrada junto a la 0577 según el cierre de esta SDD. La activación de la recepción conserva las condiciones del corte de §13 y requiere comprobar causación, anulación y el tratamiento del pago previo de §15. El alta manual de Tesorería conserva su escritor y contrato.

### Contrato de escritura y recuperación

1. Después de validar un recibo `created` o `already_linked`, la acción de recepción envía a `post_purchase_order_bill` los mismos `purchase_order_id` y `bill_id`. El cliente autenticado se conserva. Un fallo de posteo deja la CxP confirmada y avisa «Causación pendiente». La columna computada `purchase_bill_posting_state` usa el mismo alcance RLS del invocador. Solo «Vinculado» acredita cabecera, dos líneas y puntero coherentes. Una CxP de Compras sin cabecera ni puntero ofrece «Reintentar causación». Un puntero inválido o una cabecera incoherente muestra «Requiere revisión». Al faltar una RPC o al perder su respuesta, la web conserva una sola vía de escritura.
2. La RPC es `SECURITY INVOKER`, con `EXECUTE` para `authenticated`, las ACL y RLS vigentes y `search_path` vacío. Revalida la barrera operativa de recepción, la membresía activa Admin/Contabilidad, la edición efectiva de Compras y el vínculo recíproco vigente y elegible en el mismo tenant. Bloquea primero la orden y después la CxP. Un vínculo que no existe, ajeno o legado se rechaza sin revelar otra entidad. La pausa de 0577 también bloquea este posteo.
3. La fecha proviene de `issue_date`. La moneda y tasa persistidas se convierten con `to_usd` de 0495. El equivalente funcional debe ser positivo y coincidir con el costo de la orden. Para un asiento nuevo, valida el período de 0133, la cuenta postable de costo/gasto de Compras y la cuenta postable `2.1.1` del tenant. Reutiliza `next_entry_code` y el reintento acotado del correlativo exacto de 0497. Confirma una cabecera `supplier_bill`, dos líneas balanceadas y `supplier_bills.journal_entry_id` en una transacción.
4. Las guardas de cabecera y líneas serializan la escritura por CxP de Compras. La restricción diferida exige coherencia al confirmar la cabecera, su estado, sus dos líneas y el puntero. Esto permite la transacción completa y rechaza la cabecera aislada, el cambio directo de puntero y las mutaciones de la cabecera o de las líneas que rompen el vínculo. El origen, la fecha, las cuentas, los importes y el estado de la causación forman parte del contrato. Ningún parámetro de sesión habilita escrituras excepcionales. Las capacidades de las CxP manuales se conservan. Solo se repara un puntero vacío hacia un asiento íntegro demostrado. Los casos ambiguos pasan a revisión y un asiento válido se puede releer si el período ya cerró.
5. El alta de una CxP de Compras empieza sin puntero ni borrado lógico. La guarda de borrado usa la misma fila de CxP que la creación de cabecera. Rechaza el archivo con un asiento vivo y el alta de una cabecera sobre una CxP archivada. La guarda de cabecera toma las cuentas del tenant bajo bloqueo compartido y exige la cuenta de costo/gasto y la cuenta `2.1.1` postables tanto para la RPC como para escritura directa. Para recuperar una causación existente se verifica su estructura. Un cambio posterior de clasificación o de postabilidad en el catálogo no modifica el asiento confirmado.

### Anulación y pago durante la recuperación

- La anulación de una CxP de Compras usa `void_purchase_order_bill_with_audit_reason` con el usuario invocador. Bloquea la CxP y delega en `void_supplier_bill_with_audit_reason` de 0470. El cambio de estado dispara una guarda exclusiva del origen Compras, incluso al entrar por la RPC vigente desde una pestaña anterior. El trigger usa la fila actual bajo bloqueo y ejecuta `void_journal_entry_with_audit_reason` de 0294 con el mismo motivo. Si la causación ganó, confirma `anulada` y `anulado` juntos con el mismo puntero y las dos líneas originales. Este es el efecto de anulación vigente para CxP. Si la anulación ganó, la causación que esperaba rechaza una obligación anulada. Un fallo en el asiento o un cierre por 0133 revierte también la CxP y su auditoría. El contrato actual de origen manual sigue con la RPC anterior y su paso contable separado. Una respuesta incierta de la RPC de Compras requiere releer la CxP antes de reintentar.
- La RPC vigente de pago 0468 bloquea la misma CxP. Puede liquidar una obligación ya persistida aun si está pendiente de causar, con las validaciones de saldo vigentes. La causación acepta posteriormente `parcial` y `pagada`, con la fecha original y sujeta a cierre. Tras una reapertura autorizada recupera el mismo `bill_id` sin cambiar el pago. Un pago existente impide anular la CxP. Este escenario liquida una obligación concreta y el eventual anticipo al proveedor queda fuera. La [regla de pago previo de §15](#15-pago-de-compras-antes-de-causar-la-obligación) exige aprobación y seguimiento. El diseño para los casos que alcanzan el cierre queda sujeto a revisión.
- En el Libro diario, la lectura invocadora identifica el origen por el ID de la CxP del mismo tenant. La fila de Compras deshabilita «Anular» y enlaza a Tesorería. La Server Action relee el origen bajo su permiso vigente. Las dos RPC de Diario, incluida la de excepción al cierre, rechazan la causación de Compras antes de bloquear su cabecera. La guarda de cabecera rechaza intentos directos de anulación que no vienen del cambio auditado de la CxP. Tesorería conserva su permiso actual, toma la CxP primero y actualiza el asiento bajo RLS, auditoría y cierre vigentes. El Diario manual y su excepción al cierre mantienen sus contratos. El corte no modifica adjuntos ni Storage.

### Aceptación y propuesta de instalación

- Dos sesiones nativas que intentan postear la misma CxP devuelven el mismo `entry_id`, con una sola cabecera y dos líneas. Descartar la respuesta tras el commit y repetir conserva el mismo resultado. Un fallo de las líneas revierte ambas líneas, la cabecera y el puntero. Cambios inválidos en fecha, estado, importe, tasa, cuentas, período, autorización o tenant producen rechazo o pendiente sin escrituras parciales. Una prueba separada conserva el flujo nominal de CxP manual.
- La prueba de navegador recorre la recepción normal, simula indisponibilidad en la primera llamada de posteo y verifica que el reintento desde la orden facturada crea únicamente el asiento de la CxP existente. PostgreSQL nativo y PostgREST verifican por separado el fallo real de línea y la pérdida de respuesta posterior al commit.
- Los contratos leen el [SQL instalable 0579](../../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql). Revalidar las reservas provisionales 0577 y 0579, confirmar 0577 instalada con default falso, aislar tránsito del escritor anterior y revisar manualmente vínculos de Compras preexistentes con cabeceras múltiples o incompletas, tenant cruzado, origen inválido o puntero contradictorio. 0579 instala funciones y guardas en una transacción con límites de bloqueo y sentencia, sin backfill ni cambios a permisos de tablas. Mantener la pausa de §13 durante el corte. Recargar PostgREST y verificar las dos RPC públicas, la lectura computada, ACL, ambas carreras y regresiones manuales. Los símbolos quedan registrados en el gate de migraciones en espera. La activación posterior exige revisión de Tesorería, comprobación del control de §15 en todas las vías de pago y autorización nominal.
- Dos conexiones reproducen los órdenes causación primero y anulación primero. El reintento de una anulación cuya respuesta se perdió conserva la misma CxP y el mismo asiento anulado. El fallo contable no confirma estado ni auditoría parcial. Las pruebas cubren rol, tenant, causal, pago existente, cabecera incompleta, cambios directos al asiento, mutación de líneas y puntero falso. Una CxP manual utiliza el contrato vigente.
- Las regresiones nativas vuelven a ensayar el alta con puntero ajeno, el borrado lógico de la CxP vigente y la paridad de validación de cuentas. El Diario rechaza ambos caminos de anulación de Compras mientras otra sesión mantiene bloqueada la cabecera y la recuperación espera con la CxP tomada. Repetir el recorrido de navegador de recepción, causación, aviso en Diario, anulación manual en Diario y anulación de la CxP en Tesorería.
- El vencimiento opcional de Recepción usa el `DateField` de SDD-0660. Muestra la fecha local en `dd/mm/aaaa`, entrega ISO a la acción y conserva la fecha de Caracas como valor inicial. Un campo vacío envía `null` y la RPC usa la fecha de emisión. Una fecha incompleta o imposible impide enviar el formulario.

### Allowlist propuesta del candidato local

- `app/studio/(app)/ordenes-compra/page.tsx`
- `app/studio/(app)/ordenes-compra/actions.ts`
- `app/studio/(app)/ordenes-compra/_components/OrdenesCompraClient.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx`
- `app/studio/(app)/ordenes-compra/_components/PendingPurchasePosting.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.recepcion.test.tsx`
- `app/studio/(app)/ordenes-compra/_components/ReceiveForm.tsx`
- `app/studio/_components/__tests__/fechas-contract.test.ts`
- `app/studio/(app)/contabilidad/actions.ts`
- `app/studio/(app)/contabilidad/_components/LibroDiarioTab.tsx`
- `app/studio/(app)/contabilidad/__tests__/libro-diario-reverso.test.tsx`
- `app/studio/(app)/contabilidad/__tests__/reverso-factura-acciones.test.ts`
- `lib/studio/journal-queries.ts`
- `lib/studio/journal-types.ts`
- `lib/studio/__tests__/journal-queries-reverso.test.ts`
- `lib/studio/purchase-orders/actions.ts`
- `lib/studio/purchase-orders/types.ts`
- `lib/studio/purchase-orders/posting-queries.ts`
- `lib/studio/purchase-orders/__tests__/recepcion-accion-rpc.test.ts`
- `lib/studio/purchase-orders/__tests__/causacion-compra.test.ts`
- `lib/studio/purchase-orders/__tests__/fixtures/causacion-compra-base.sql`
- `lib/studio/purchase-orders/__tests__/fixtures/causacion_compra_http.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion-esquema-real.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_postgrest.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_studio.py`
- `lib/studio/purchase-orders/__tests__/fixtures/recepcion_studio.mjs`
- `lib/studio/treasury/treasury-actions.ts`
- `lib/studio/treasury/__tests__/void-bill.test.ts`
- `supabase/migrations/0579_causacion_anulacion_compra_cxp.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `docs/specs/0071-orden-compra-purchase-order/spec.md`
- `.agents/handoffs/compras-recepcion-cxp.md`

La allowlist acumulada conserva también los archivos de recepción y corte de §11–13. El único SQL de causación es la 0579. Se retiró la copia previa del fixture. La migración 0577 y sus guiones de pausa y activación se conservan tal como estaban al iniciar este corte.

## 15. Pago de compras antes de causar la obligación

### Regla de negocio definida

**Permitir el pago previo con aprobación y seguimiento de las excepciones.**
Aplica a compras nuevas cuando ya existe la cuenta por pagar (CxP) de la orden
de compra (OC) y todavía falta el asiento de esa obligación. Puede tratarse de
un abono o de la liquidación del saldo. La aprobación debe preceder al pago.

Un anticipo sin deuda requiere otro flujo. Las CxP manuales conservan su circuito
de Tesorería y el legado sigue la conciliación por ID de §13. Una coincidencia
de proveedor, código, monto o fecha no incorpora una operación a esta regla.

### Contratos que preceden a 0584

| Etapa | Contrato que existe en el repositorio |
| --- | --- |
| Recepción | [0577](../../../supabase/migrations/0577_recepcion_compra_cxp_atomica.sql) vincula OC y CxP por tenant e ID. La CxP nace en USD por el costo total de la OC, sin tasa adicional. El corte documentado conservó `bill_origin_ready` en falso por defecto. El marcador de cada orden determina su elegibilidad. |
| Causación | [0579](../../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql) distingue `pending`, `linked` y `review`. `post_purchase_order_bill` admite CxP pendientes, parciales y pagadas. Usa la fecha y el total originales de la obligación, incluso si el saldo ya es cero. |
| Pago | [SDD-0489](../0489-carrera-pago-proveedor/spec.md) y [0468](../../../supabase/migrations/0468_pago_proveedor_atomico.sql) serializan el pago por CxP. El cuerpo vigente de [0533](../../../supabase/migrations/0533_fechas_caracas_operaciones.sql) usa el día de Caracas por defecto. La RPC `register_supplier_payment_order` registra la orden de pago (OP) y actualiza el importe pagado y el estado en una transacción. Admite pagar sin la causación y carece de aprobación por intento e idempotencia del pago. |
| Cuenta y asiento del pago | [0582](../../../supabase/migrations/0582_cuenta_pagadora_orden_proveedor.sql) valida en la escritura la cuenta de caja o banco **de DTD** del mismo tenant. Debe admitir asientos y tener tipo QBO `Bank` o un código que comience por `1.1.1`. [Tesorería](../../../lib/studio/treasury/treasury-actions.ts) intenta el asiento de la OP después. La transferencia y la cuenta receptora del proveedor se gestionan fuera de este registro. |

La decisión resuelve la pregunta de §14. Esta adenda describe el candidato de
[0584](../../../supabase/migrations/0584_pago_previo_compra.sql) y su interfaz
en Studio. El alcance en revisión no habilita órdenes antiguas, cambia el
valor por defecto de 0577 ni autoriza pagos individuales.

### Permisos y alcance del caso

La pertenencia activa a la empresa y el permiso efectivo de Tesorería se
verifican en cada operación. La lectura incluye al superadministrador de
plataforma con acceso al módulo en esa empresa, además de los perfiles de
administración y contabilidad. **Pagos previos** se consulta por empresa y
por intento, con paginación y antigüedad. El filtro **Solo pendientes** se aplica en la base antes de paginar. Al quitarlo vuelve el historial completo. La lista parte de las solicitudes
y conserva las excepciones de deudas ya liquidadas. La plataforma no agrega
datos de otras empresas.

Con edición, los roles `accounting` y `admin` pueden solicitar, registrar el
pago aprobado y recuperar el asiento del pago. La decisión de aprobar,
rechazar o revocar corresponde a otro `admin` con edición. La separación se
exige aunque quien solicita sea administrador. El permiso `can_reject` sigue
disponible para ese otro administrador si la cuenta pagadora deja de admitir
asientos o la fecha queda en un período cerrado. El rechazo documentado cierra
la solicitud y conserva su historial. La recuperación del asiento
de la deuda pasa por el permiso de Compras y su RPC vigente. Los anticipos
sin CxP, los pagos ordinarios de compras ya causadas y las CxP manuales
quedan fuera del circuito de aprobación del pago previo.

### Aprobación por intento

1. **Identificar la deuda para una solicitud nueva.** Resolver el tenant desde la
   sesión. Exigir OC elegible, sin baja, `facturada` o `cerrada`, con `bill_id` y `purchase_order_id` recíprocos,
   proveedor financiero por ID y CxP vigente, pendiente o parcial, con saldo positivo.
   Verificar el asiento mediante `purchase_bill_posting_state` con visibilidad
   completa dentro del tenant. Solo `pending` comprobado (sin cabecera ni puntero)
   admite solicitar la excepción. Con `linked`
   se sigue el pago ordinario. Un vínculo dudoso, `review`, lectura incompleta o
   falta de permisos detiene la operación para revisión.
2. **Solicitar.** Generar una clave estable antes del primer envío. Guardar una
   versión inmutable del intento con tenant, OC, CxP, proveedor, saldo observado,
   importe, moneda y tasa de la deuda, cuenta pagadora, método, fecha efectiva,
   referencia, motivo y soporte identificado. Fijar la fecha de Caracas al solicitar
   si se usa el valor por defecto. Reenviar la solicitud conserva la clave.
   Comparar los campos normalizados en el servidor, sin confiar en una marca
   de aprobación o una huella declarada por la pantalla.
3. **Decidir.** Registrar solicitud, aprobación, rechazo o revocación con identidad
   interna, fecha, motivo y versión. Solicitante y aprobador deben ser distintos.
   Aprobar habilita una sola ejecución de ese intento y conserva los permisos
   habituales del ejecutor. Rechazo, revocación, cambio de datos o de saldo
   invalidan la ejecución y obligan a solicitar de nuevo. Un segundo abono
   requiere otro intento y, si sigue pendiente la causación, otra aprobación.
4. **Mostrar el efecto.** Antes de confirmar, Tesorería muestra OC, CxP, proveedor,
   saldo, importe, cuenta pagadora y «Causación pendiente». Al terminar, distingue
   el recibo de la OP, el estado del asiento del pago y la causación de la deuda.
   Si falta respuesta, ofrece recuperar el mismo intento antes de iniciar otro.

### Escritura y concurrencia

- En una única transacción comprobar identidad, permisos efectivos y tenant.
  Cuando intervenga la OC, tomar primero la OC y luego la CxP, como en 0579.
  Serializar el intento y su aprobación bajo ese mismo orden. Tras la espera,
  releer el resultado confirmado **antes** de rechazar por saldo agotado o
  aprobación consumida. Para igual clave y contenido devolver los mismos IDs y
  recibo original, con saldo y estado actuales por separado. Igual clave con
  contenido distinto se rechaza. Recuperar por clave aun tras liquidar o anular.
  Si no se puede confirmar el resultado, conservar el intento como incierto sin
  generar otra clave ni recurrir a la RPC anterior.
- Para un alta nueva, revalidar vínculo, estado de causación, aprobación vigente,
  versión, saldo y cuenta. Conservar importe positivo de hasta dos decimales,
  tope estricto del saldo, moneda y tasa heredadas y correlativo por tenant de
  0468, junto con la guarda de 0582. Verificar también el permiso de edición de
  Tesorería al ejecutar. Si la causación ganó la carrera, cerrar la
  solicitud de excepción y pedir confirmación por la vía ordinaria. Si ganó la
  anulación de la CxP, rechazar el pago.
- Confirmar juntos consumo único, OP, saldo, recibo, evento de auditoría y
  excepción abierta. Exigir unicidad por tenant e intento y una sola OP por
  aprobación. Un fallo previo al commit revierte todo. Un fallo posterior del
  asiento del pago conserva la OP y deja pendiente recuperar ese asiento por ID.
- Hacer obligatorio el control en la base. La RPC previa sin clave ni aprobación,
  una pestaña antigua y la escritura directa por API deben quedar incapaces de
  registrar un pago previo por fuera de la transacción. Restringir altas y cambios
  de origen, vínculo, cuenta, monto, pagado y estado que la eludan. La guarda de
  escritura debe verificar que la OP y el cambio de saldo corresponden al mismo
  intento consumido en la transacción. Proteger también
  decisiones y recibos frente a modificación directa. Conservar RLS y probar
  explícitamente los caminos ordinarios, la vinculación contable y la anulación.
- Mantener el orden de 0468 al anular una OP (OP y luego CxP). Evitar tomar
  una OP existente bajo bloqueo después de la CxP. Resolver revocación y consumo
  bajo el mismo bloqueo del intento. Si el pago confirmó, solo cabe la anulación
  auditada. El pago vigente impide archivar o anular la CxP. Verificar el
  importe pagado y la presencia de una OP activa, incluso al modificar solo
  la fecha de baja. Una CxP histórica anulada o archivada con indicios de
  pago activo se marca `review` y sigue en **Solo pendientes**.

### Seguimiento hasta regularización

- Mantener un registro por excepción, consultable desde Compras y Tesorería,
  independiente de los listados de saldo abierto. Conservar los IDs de aprobación,
  intento, OC, CxP, OP y ambos asientos, responsable, antigüedad, historial de
  cambios, último resultado y próxima acción. Registrar cada transición sin
  sobrescribir el historial. Cada abono conserva su propia traza.
  El pendiente sigue visible al liquidar la deuda, cerrar la OC o cambiar de período.
- Abrir **Ver pagos previos en Tesorería** desde la compra elegible con CxP
  para consultar únicamente sus solicitudes. **Ver historial completo** vuelve
  a la lista de la empresa. La cronología se carga por intento y conserva el
  orden de los eventos, las fechas, el actor visible en la empresa y los motivos
  de cada decisión, incluida una aprobación revocada. La constancia de cada pago
  muestra el importe pagado acumulado y el total al registrarlo, separados del
  saldo vigente. Excluir de la proyección los IDs personales, las notas y el
  documento interno completo de la OP.
- Reintentar por los mismos IDs de OC y CxP con 0579. Verificar `linked` y el ID
  del asiento íntegro por la obligación completa. Recuperar por separado el asiento
  de cada OP sin repetir el pago. Cerrar la excepción con evidencia de ambos
  vínculos o de las anulaciones auditadas que correspondan. Anular la OP conserva
  el consumo de su aprobación y el seguimiento de la obligación si sigue vigente.
- Si la fecha original está cerrada y falta el asiento, registrar `period_closed`,
  conservar la excepción visible entre períodos y derivarla a revisión contable.
  No cambiar la fecha, duplicar el documento, forzar un asiento o reabrir el período
  automáticamente. Tras una reapertura por el procedimiento vigente, reintentar
  la misma causación. Un asiento íntegro ya existente puede verificarse aun con
  el período cerrado.

### Criterios de aceptación con datos ficticios

| Prueba | Resultado exigido |
| --- | --- |
| Abono y liquidación antes de causar | Dos intentos aprobados, dos OP y una deuda. Ambas excepciones siguen visibles a saldo cero hasta acreditar una causación común y el asiento de cada pago. |
| Clave repetida en dos sesiones y respuesta perdida tras confirmar | Una OP, una reducción de saldo, un consumo y un recibo recuperable, incluso con CxP pagada. Cambiar el importe o la cuenta con la misma clave se rechaza. |
| Aprobación ausente, reutilizada, revocada, ajena o con saldo desactualizado | Sin OP nueva ni efecto parcial. Comprobar por Studio, RPC anterior, PostgREST y escritura directa de tablas con los permisos reales del ensayo. |
| Dos abonos simultáneos, causación frente a pago, revocación frente a ejecución y anulación frente a pago | Probar ambos órdenes en PostgreSQL con espera observada. Sin sobrepago, interbloqueo, consumo doble ni aprobación retroactiva. |
| Fallo al persistir la excepción, fallo del asiento de la OP y cierre antes de causar | El primero revierte el pago. Los otros conservan recibo y seguimiento, también tras liquidar. Recuperar sin mover fechas ni duplicar asientos. |
| Aislamiento y regresión | Denegar lectura o escritura cruzada, cuenta inválida y origen dudoso. Comprobar pago ordinario ya causado, CxP manual, legado, anulación de OP y exclusión de anticipos. |

### Integración en Tesorería y salida

| Paso | Contrato |
| --- | --- |
| Consultar la CxP | `purchase_payment_context` distingue una compra pendiente del flujo ordinario y de un caso que requiere revisión. |
| Solicitar desde la CxP | `request_purchase_payment` registra el importe y la cuenta pagadora, el motivo y la referencia interna del soporte. |
| Revisar y decidir | `list_purchase_payment_requests` devuelve el seguimiento. `decide_purchase_payment` fija la decisión y el motivo. |
| Confirmar o recuperar | `execute_purchase_payment` consume una aprobación y recupera la OP por intento. Ante incertidumbre, la consulta por intento permite buscar el resultado sin repetir la escritura. |
| Regularizar | `post_purchase_payment` verifica o asienta la OP. La causación de la CxP se recupera por la OC original con 0579. |

Usar referencias internas breves. No guardar datos bancarios completos ni
identificadores de clientes en el motivo o el soporte. La empresa debe
designar responsables y acordar soportes y plazos de escalamiento. Este
corte no introduce límites adicionales, vencimiento automático ni
reapertura de períodos. Un cierre contable detiene las nuevas excepciones
afectadas y conserva el seguimiento de las registradas.

**Secuencia de publicación.** Revisar la 0584 con la 0577, la 0579, la 0582
y el escritor de 0468/0533 presentes. Ensayar en PostgreSQL y PostgREST
aislados antes del corte. Tras aprobación nominal y lectura previa sin
deriva, aplicar la migración en transacción, verificar registro y recargar
el esquema de PostgREST antes de publicar el código. Mantener la pausa de
§13 durante el cambio de escritor si corresponde. Una versión anterior de
Studio no debe poder pagar una obligación pendiente por la vía ordinaria.
Con la API indisponible, marcar el seguimiento como no disponible y
revisar el intento original. No recurrir a otro pago. Si se revierte la web,
conservar las guardas, las decisiones, los recibos y los pendientes en la base.
La reversión de datos o la desactivación de los controles requiere revisión
específica. Verificar por separado cualquier activación de compras nuevas.

**Recorrido local de aceptación.** En un árbol de Windows con dependencias
instaladas y sin configuración de servicios, indicar la distribución
portátil de PostgreSQL 17 y el ejecutable de PostgREST 14.

```powershell
python -B -X utf8 scripts/qa/pago-previo-compra/replay_native.py --pg-root $pgRoot
python -B -X utf8 scripts/qa/pago-previo-studio/recorrido.py --pg-root $pgRoot --postgrest-bin $postgrestBin
```

Cada comando crea su propio clúster temporal con datos ficticios. Ejecutarlos en
serie. El primero verifica el contrato aislado de 0584, el esquema completo y
las carreras con conexiones independientes. El segundo comprueba en
Chromium la separación de solicitante y aprobador, la visibilidad de la
excepción en el perfil de supervisión, el enlace desde Compras, la constancia,
la cronología y los dos asientos. Usa Auth simulado
y extensiones de plataforma sustituidas por el laboratorio. Guarda las capturas únicamente en un directorio temporal nuevo fuera del repositorio. El resultado
observado y los límites de cada comprobación figuran en el handoff.

### Inventario de permisos

El inventario de SDD-0500 incorpora siete acciones en Tesorería. Cinco exigen
edición. Las dos consultas `listarPagosPrevios` y `consultarPagoPrevio` requieren
vista antes de llamar a `list_purchase_payment_requests`. Ambas se documentan
de manera individual porque el analizador clasifica cada RPC como escritura.
La prueba exige orden de comprobación, denegación sin tocar datos y consulta
con la misma sesión. La 0584 vuelve a validar el acceso mediante
`pago_previo.actor(false)` y limita la lectura a la empresa activa.

### Archivos permitidos para §15

- `lib/studio/rbac-actions-guard.test.ts`
- `app/studio/(app)/ordenes-compra/page.tsx`
- `app/studio/(app)/ordenes-compra/_components/OrdenesCompraClient.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx`
- `app/studio/(app)/ordenes-compra/_components/PoDrawer.recepcion.test.tsx`
- `lib/studio/purchase-orders/types.ts`
- `lib/studio/purchase-orders/queries.ts`
- `docs/specs/0071-orden-compra-purchase-order/spec.md`
- `docs/specs/0489-carrera-pago-proveedor/spec.md`
- `app/studio/(app)/tesoreria/page.tsx`
- `app/studio/(app)/tesoreria/_components/BillDrawer.tsx`
- `app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx`
- `app/studio/(app)/tesoreria/_components/PagosPrevios.tsx`
- `app/studio/(app)/tesoreria/_components/PagosPrevios.test.tsx`
- `app/studio/(app)/__tests__/avisos-finanzas-contract.test.ts`
- `app/studio/(app)/tesoreria/pagos-previos-actions.ts`
- `app/studio/(app)/tesoreria/__tests__/pagos-previos.test.ts`
- `lib/studio/treasury/pagos-previos.ts`
- `lib/studio/treasury/types.ts`
- `lib/studio/treasury/bill-queries.ts`
- `supabase/migrations/0584_pago_previo_compra.sql`
- `supabase/tests/0584_pago_previo_compra.test.sql`
- `supabase/migrations-baseline.json`
- `supabase/pending-migration-symbol-declarations.json`
- `scripts/qa/pago-previo-compra/replay_native.py`
- `scripts/qa/pago-previo-compra/fixture.sql`
- `scripts/qa/pago-previo-studio/recorrido.py`
- `scripts/qa/pago-previo-studio/fixture.sql`
- `scripts/qa/pago-previo-studio/browser.mjs`
- `.agents/handoffs/compras-pago-previo-diseno.md`
- `.agents/handoffs/pago-previo-sql.md`
- `.agents/handoffs/pago-previo-studio.md`
- `.agents/handoffs/compras-pago-previo-implementacion.md`

## Cierre del registro de producción

Las migraciones 0577 y 0579 quedaron aplicadas el 15 de diciembre de 2026 a las 22:16:25 y 22:16:45 UTC, respectivamente. El corte conservó el valor por defecto falso de 0577 y recargó PostgREST. La activación de la recepción transaccional conserva las condiciones operativas de esta SDD.

[Registro de verificación de las migraciones contables](../../../.agents/handoffs/cierre-ledger-contable-0577-0583.md).

---
<!-- Validar con: node scripts/build-docs-index.mjs --check · regenerar índice: node scripts/build-docs-index.mjs -->
