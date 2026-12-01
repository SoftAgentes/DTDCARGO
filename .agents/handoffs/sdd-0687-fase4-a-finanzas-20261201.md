# SDD-0687 · fase 4, grupo A (finanzas núcleo) — handoff

- Owner: Worker `worker-0687-f4a` (subagente asignado por el Director).
- Rama: `SoftAgentes/0687-fase4-a-finanzas`, desde
  `origin/SoftAgentes/0687-fase3-formateador-desde-main` (PR #845, sin fusionar
  al abrir). Cuando #845 entre a `main`, se trae `main` con merge.
- SDD: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §5 fila 4, §6, §15.
- Permisos del encargo: push de la rama propia y PR a `main`. Sin merge ni
  publicación.

## OBJETIVO ORIGINAL

Que Facturación, Cobranzas, Contabilidad y Tesorería del Studio muestren toda
cifra con el formateador único (`lib/money.ts` → `lib/shared/cifras.ts`):
`$1.234,50`, sin formateadores propios en `en-US` ni `toFixed` de pantalla.

## COMPLETADO

Formateadores propios retirados (todos `toLocaleString("en-US")`):

- `facturacion/[code]/page.tsx`: `fmt` → `fmtUsd`; IVA `toFixed(0)` →
  `fmtNumero(…, { max: 0 })`; tasa FX `toFixed(4)` → `fmtTasa` (4 decimales,
  decisión 5 A; sin tasa se ve «—» en vez de `0.0000`).
- `facturacion/_components/FacturacionClient.tsx`, `InvoiceDetailClient.tsx`,
  `InvoiceDrawer.tsx`, `StudioInvoicePaymentReports.tsx`.
- `cobranzas/_components/CobranzaDrawer.tsx`, `CobranzasClient.tsx`,
  `IdentifyPaymentDrawer.tsx`, `PendingReportsNotice.tsx`.
- `tesoreria/_components/BillDrawer.tsx`, `TesoreriaClient.tsx`.
- `contabilidad/_components/format.ts`: `fmtAmount`, `fmtSigned` y `fmtMoney`
  usan el helper; conserva el negativo entre paréntesis. Ya no convierte `NaN`
  en `0.00`: se ve «—» (decisión 8 A).
- `contabilidad/_components/LibroDiarioTab.tsx`: conteos con
  `toLocaleString("es-VE")` → `fmtNumero` (ICU no agrupaba 4 cifras en es-VE).
- `contabilidad/actions.ts`: el mensaje «El asiento no balancea (debe … ≠
  haber …)» que ve la persona pasa de `toFixed(2)` a `fmtAmount`.

Criterio de los cambios: `$${fmt(x)}` y `$` + `{fmt(x)}` en JSX pasan a
`fmtUsd(x)`, así el negativo sale `-$80,50` (antes `$-80.50`) y una cifra no
válida «—» en vez de `$NaN`. Los KPI enteros (`$${fmtMoney(x)}`) pasan a
`fmtMonto(x, { max: 0 })`: `$1.234.568`.

### Ronda 2 (pedido del Director tras la revisión de `f5dedbe1f`)

- Contabilidad: los ~25 sitios con `$` a mano delante de `fmtAmount`/
  `fmtSigned` pasan a `fmtUsd` (`ActivosFijosTab`, `AssetDrawer`,
  `ConciliacionTab`, `EntryDrawer`, `LibroDiarioTab`, `LibroMayorTab`,
  `LineMatchDrawer`, `ReportesTab`, `StatementDrawer`).
- `format.ts`: nuevo `fmtUsdSigned` → `($1.234,50)` con el símbolo dentro del
  paréntesis; inválido «—», nunca `$—`. `fmtMoney` quedó sin uso y se quitó
  con su prueba.
- `ConciliacionTab`: los signos `−` (U+2212) que van delante del monto pasan a
  guion ASCII, como el formateador (`-$1.234,50`).
- `ReportesTab` · `Row` del estado de resultados: antes pintaba
  `$${fmtAmount(Math.abs(value))}` también en las filas sin `negative`, así
  que una pérdida (utilidad bruta o neta negativa) se veía positiva. Ahora
  las filas que restan salen `-$…` y las demás conservan su signo. Cambio
  visible a revisar: una pérdida ahora se ve `-$634,50`.
- Pruebas: `format.test.ts` (paréntesis con `$`, «—») y
  `cifras-signos.test.tsx` (estado de resultados con `-$` y pérdida con
  signo; libro mayor con `($1.234,50)`).

## toFixed / en-US que quedan a propósito

- `cobranzas/actions.ts:366` · `total_usd: Number(r.balance).toFixed(2)`: es
  variable del correo `invoice_overdue` (salida del sistema). Fase 5.
- Nada más en los cuatro módulos (`grep "en-US|toFixed(|toLocaleString|Intl.NumberFormat"`
  sin pruebas).

Anotados para la fase 5, sin tocar: `cobranzas/_components/RecordatoriosDrawer.tsx`
arma textos de recordatorio/WhatsApp con montos (`fmtAmount` ya es el helper;
el texto que sale lo decide la fase 5).

## Decisiones de criterio del Worker (para revisar)

- `CobranzaDrawer` · placeholder del monto de la promesa (`NumericInput`):
  por decisión del Director (2026-12-01) va sin miles, en la forma que el
  campo acepta: `1234,50` (`pistaMonto`, sale de `fmtAmount` y solo quita los
  puntos de miles). Con miles invitaba al rechazo «sin puntos de miles». Es el
  único placeholder de monto tocado en este grupo. Prueba:
  `CobranzaDrawer.pista.test.ts` (forma y que `parseDinero` la acepta igual).
- `StudioInvoicePaymentReports` · el mensaje del diálogo de confirmación
  escribe `USD 1.234,50` con `fmtAmount` (ya llevaba la moneda delante).
- Las pantallas que escriben `{currency} $monto` (reportes de pago) conservan
  ese estilo: `USD $150,50`.

## VALIDACIÓN

- `pnpm vitest run` de `facturacion`, `cobranzas`, `contabilidad`,
  `tesoreria` y los contratos que citan esas rutas
  (`avisos-finanzas-contract`, `fechas-caracas-formularios`,
  `pantallas-muestran-la-denegacion`, `claridad-t5c-contract`,
  `color-accion-fase2-g4-contract`, `fechas-contract`,
  `frontend-state-contract`, `payment-report-ui`, `rbac*`): PASÓ, 35 archivos,
  1025 pruebas.
- `pnpm exec eslint` sobre los archivos tocados: PASÓ.
- `pnpm exec tsc --noEmit`: PASÓ.
- `pnpm verify`: NO EJECUTADO por orden del Director (cuatro Workers en la
  misma PC; el portón es el CI).

Pruebas:

- Expectativas de salida `1,234.50` → `1.234,50`, sin debilitar (las negativas
  también se convirtieron para que sigan mirando algo):
  `PendingReportsNotice.test.tsx`, `TesoreriaClient.cxp-saldada.test.tsx`,
  `contabilidad/__tests__/por-contabilizar.test.tsx`, `reportes-tab.test.tsx`,
  `cierre-excepcion-pantalla.test.tsx`.
- Nuevas: `facturacion/_components/FacturacionClient.cifras.test.tsx` (KPI
  enteros, total y saldo de la fila, sobrepago `-$80,50`) y
  `contabilidad/__tests__/format.test.ts` (miles, decimal exacto en texto,
  paréntesis, «—»).

## PENDIENTES DE ESTA TAREA

- Revisión independiente (la lanza el Director) y CI verde en la cabeza exacta.
- Merge de `main` cuando #845 se fusione.
- Contrato de salida de la fase 4: lo hace el Director al final (no se creó).

## FUERA DE ALCANCE DETECTADO

- Ninguno nuevo en estos módulos.

## Impacto documental

No aplica a documentos canónicos: la spec (§5, §15) ya describe el cambio; la
allowlist exacta de la fase 4 y su contrato los fija el Director al cerrar la
fase.

## HANDOFF AL DIRECTOR

Rama lista para revisión con PR a `main` que depende de #845. Este grupo no
cambia salidas de la fase 5 salvo el mensaje de error del asiento y el texto
del diálogo de reportes de pago, que son pantalla.
