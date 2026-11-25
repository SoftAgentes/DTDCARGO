# Cobertura DOM contable · SDD-0687

Owner `orca-148793cd-contabilidad-dom`, sesión Orca
`148793cd-7371-45f7-af4f-9bc095a5f584`, rama propia
`SoftAgentes/rebrand-0687-contabilidad-cobertura`, hijo nuevo de
`918cc096f8bf52ceaac00ea49f42edf5e042cee6`. Formatter aprobado intacto.

## Objetivo y allowlist previa

Completar lectura DOM real de ActivosFijosTab, AssetDrawer, ConciliacionTab,
StatementDrawer, EntryDrawer, LibroDiarioTab y PlanCuentasTab. Fixtures ficticios
y patrones existentes, regiones concretas, controles nativos, canónicos y
guardas. Sin cambiar producto/reglas, DB, servicios reales o navegador.

Allowlist exacta: `app/studio/(app)/contabilidad/__tests__/lectura-consumidores-ve.test.tsx`,
`docs/specs/0687-rebrand-cifras-formato-ve/spec.md` y este handoff.
Se reaprovechan las formas de fixtures de activos-fijos-mes,
conciliacion-abrir, cierre-excepcion-cajon-asiento, libro-diario-aviso y
plan-cuentas-abrir; se importan todos los consumidores reales, sin sustituir
componentes, helpers o cálculos. Solo acciones/router/toast se doblan.

## Coordinación y límites

Preparación estática mientras ctx_2ca885fa219c mantiene focal; un worker
después de su cierre físico. Sin instalación ni verify general.
Guard/claim previos. Pull ff-only de dtd-cerebro rechazado por divergencia
preexistente, sin alterarlo. No hay autorización de publicación.

## Cobertura por superficie y denominadores

Siete consumidores reales importados, siete casos nuevos ejecutados (7/7).
Denominadores de abajo son posiciones de lectura distintas, no cantidad de
renders ni cobertura total de negocio. Se comprueba el literal dentro de su
KPI/fila/resumen; no se acepta un importe coincidente de otra tarjeta.

| Superficie | Posiciones comprobadas | Guardas, canónicos y controles |
| --- | --- | --- |
| ActivosFijosTab | 8/8: cuatro KPI y cuatro celdas de la cédula | Costo 12.323,50; cuota/acumulada 1.232,35; neto 11.091,15; cuenta independiente 12323.5 − 1232.35; DTO idéntico; sin activos no presenta KPI como ceros |
| AssetDrawer | 3/3: cuota, acumulada y neto | Inicial sin vista previa, residual > costo la retira y deshabilita; Registrar activo real con acción doblada recibe cost=12323.5, residual=0, meses=10; no envía formato agrupado |
| ConciliacionTab | 7/7: cinco celdas de tira + dos filas de movimiento | Crédito +$12.323,50 y débito −$100,00 en sus filas con exclusión del signo contrario; cero y diferencia absoluta; DTO idéntico; caso negativo adicional caracteriza hallazgo, no cumplimiento |
| StatementDrawer | 5/5: inicial, créditos, débitos, esperado y diferencia | Ceros iniciales y botón deshabilitado; agregar movimiento real; final esperado 13.223,50 y magnitud de diferencia; Cargar extracto real entrega JSON de dos números (12323.5 y 100), saldos 1000/0 y fechas ISO intactos |
| EntryDrawer | 3/3: debe, haber, diferencia | Cero; falta de balance bloquea; diferencia con mayor debe o mayor haber conserva magnitud absoluta; equilibrio habilita; Crear y asentar entrega JSON con números exactos y dos líneas; nunca backend |
| LibroDiarioTab | 2/2: fila con importe y fila cero | 12.323,50 y 0,00 por fila, DTO idéntico y suma independiente debe−haber=0; formulario CSV GET/action intactos, sin descargar ruta real |
| PlanCuentasTab | 9/9: tres columnas en fila positiva/negativa, fila cero y fila ausente | 12.323,50, 24.647,00 y (12.323,50); cero muestra rayas en debe/haber y 0,00 en saldo; ausencia muestra tres rayas, excluye cero; DTO idéntico |

Total: 37/37 posiciones contratadas en el banco nuevo, más caracterización de
un saldo negativo fuera de ese conteo. Las cifras esperadas son literales
independientes: no se calculan usando el helper de producto. Fecha local
fijada a 2026-11-01 con solo Date doblado; timers de espera reales.

## Hallazgo de producto: signo de saldo en Conciliación (P2 propuesto)

Reproducción DOM: DTO `closing_balance=-12323.5`, líneas vacías; en la celda
de detalle **Saldo final** se observa `$12.323,50`, sin signo negativo.
`BalanceCell` aplica Math.abs(value) también a saldos inicial/final, además
de las magnitudes con signo explícito. Un saldo negativo conserva el número
en el DTO y pierde el sentido en esa lectura. La prueba caracteriza exactamente
el resultado, no lo aprueba; no se cambió producto para ocultarlo o arreglarlo.

Es preexistente: blob de ConciliacionTab idéntico en c4616cade, 918cc096f y
este hijo: `9475ad3ac4f0e8910ecb0df0c610c2508a95bc89`. No es efecto del
formatter aprobado. La diferencia como magnitud absoluta se conserva según
el contrato de ese flujo; el hallazgo se refiere al **saldo**, no al descuadre.
Pendiente decisión/corrección de producto en otro corte y revisión independiente
de severidad. No se convierte un banco verde en aceptación funcional global.

## Validación, recibos y coordinación

- Primera corrida nueva: 6/7 aprobadas, exit 1; única falla de prueba por
  esperar atributo method=GET donde el formulario real declara get. Corregida
  al literal real, sin tocar producto ni relajar cifras.
- Final: 24/24 en seis archivos, exit 0, un worker, 17,73 s: siete nuevos más
  diecisiete existentes de los fixtures/controles reaprovechados. Suites:
  lectura-consumidores-ve, activos-fijos-mes, conciliacion-abrir,
  cierre-excepcion-cajon-asiento, libro-diario-aviso, plan-cuentas-abrir.
- Última ampliación antes del aviso de no repetir añadió aserciones de filas
  de movimientos, guarda vacía y diferencia inversa; luego no se inicia otro
  banco. No se cambiaron helpers/producto. Dos ajustes posteriores fueron
  exclusivamente de tipos DOM y firmas tipadas de spies; tsc y lint finales
  se ejecutaron sobre ellos.
- Tipos focales: PASÓ, exit 0, tsconfig externo que extiende el real, incluye
  el test y vitest.setup, conserva Next global.d.ts, noEmit y sin incremental.
  No usa casts para fixtures/DOM ni excluye errores del test.
- ESLint focal PASÓ, exit 0, sin warnings. Docs/governance/components PASARON,
  exit 0; diff --check PASÓ. No verify/build ni navegador.
- Fuente física existente: rebrand-qa-nomina-portal/node_modules; junction
  propio, sin instalación ni mutaciones a la fuente. Lock SHA256 coincide
  FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D;
  Vitest 5.1.0, TS 6.0.3, React/DOM 19.3.1, jsdom 29.1.1.
- Turno recibido msg_59f02cae5f21; RAM libre medida antes 9.407.612 KiB.
  Cierre físico y relevo al integrador ctx_d5652287a864 msg_e1b792b62d11;
  fuente avisada de fin del consumo msg_549273310f0e. Sin procesos propios
  de pruebas, tipos, navegador o servidor activos.
- Evidencia local: `LOCALAPPDATA/DTD-rebrand-evidencia/task_fd3b74ecaf00/`:
  initial.log, final.log, lint.log, types.log, tsconfig.focal.json,
  docs.log, governance.log, components.log, recibo.json.

## Pendientes / handoff al Director

Cobertura focal terminada; pendiente revisión e integración del SHA local,
y tratamiento separado del saldo sin signo descrito arriba. Formatter y
todos los consumidores de producto conservan sus blobs; no se cambiaron
canónicos, reglas, permisos ni CSV. Las pruebas no certifican cada camino
de escritura ni la composición completa y no sustituyen verify general.
Sin push, servicios reales o publicación. No cierra la SDD global.
