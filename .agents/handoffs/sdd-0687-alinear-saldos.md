# SDD-0687 — Alinear saldos de lectura

## Ajuste de QA de #877

Task `task_d60ea3b0f94e`, sesión `985e0907-0238-4329-bbe4-6ab901f6ce61`.
Worktree `0687-877-qa-ajuste`, rama `SoftAgentes/0687-877-qa-ajuste`.
Candidato `ab51321339b0461c6013a27e231e951e573df62a`, base `3a51d1697a48c8413fbc767fe3683c9ea3939d97`.
SDD-0687 §25. Alcance: copy del estado vacío de Portal y PDF compartido, pruebas focales y este handoff. Commit local autorizado. El Director incorpora la base de #879 y publica la corrección para una sola corrida de CI.

### OBJETIVO ORIGINAL

Corregir los dos hallazgos de QA cuando todas las facturas emitidas quedan excluidas por falta de tasa.

### COMPLETADO

El Portal conserva la explicación general debajo de los indicadores y una nota por factura en el estado vacío. Portal y PDF dicen «Hay facturas emitidas sin movimientos en USD.» en ese escenario. La cuenta sin facturas conserva su mensaje habitual.

### VALIDACIÓN

- PASÓ la reproducción en el candidato mediante el banco sintético previo. El Portal mostró los dos avisos generales y ambos PDF negaron la existencia de facturas emitidas mientras mostraban su saldo en bolívares. Las dos regresiones focales fallaron antes de la corrección.
- PASARON 42 pruebas en tres archivos con `pnpm exec vitest run StatementLedgerTable.test.tsx estado-de-cuenta-pdf.test.ts statement-ledger.test.ts --pool=threads --maxWorkers=1`, ESLint focal, `governance:check`, `components:check`, `docs:check` y `git diff --check`.
- PASÓ el banco sintético con Portal y los dos handlers PDF. El caso sin tasa mostró una explicación general y una nota individual en cada salida. Se inspeccionaron Portal en Orca a 390 y 1440 px CSS y las páginas renderizadas de ambos PDF. Los cinco escenarios de control conservaron HTML exacto y los diez PDF conservaron texto, coordenadas y píxeles. Los movimientos, totales y demás campos del ledger comparados también coincidieron con la base en los seis escenarios.
- Evidencia local en `TEMP/dtd-877-ctx_4de820980380`. El arnés sustituye identidad y lecturas por fixtures. NO EJECUTADO build/verify global por alcance del despacho.

### COMMITS

El commit que contiene este ajuste del handoff añade la corrección de copy y sus pruebas.

### PR / BRANCH

PR #877. Rama local `SoftAgentes/0687-877-qa-ajuste` sobre el candidato indicado.

### PENDIENTES DE ESTA TAREA

El Director incorpora la base de #879, sube una sola vez y verifica el CI de la cabeza resultante.

### FUERA DE ALCANCE DETECTADO

En el caso mixto se mantienen los dos avisos generales que ya existían en la base.

### HANDOFF AL DIRECTOR

Tomar el commit local comunicado en el cierre Orca. El cambio está acotado a la presentación del estado vacío. La spec compartida permanece en su versión vigente y el claim se libera al terminar.

## Entrega original de #877

Owner: codex-5ea1fa66. Sesión: 5ea1fa66-7a5c-4272-9e97-8289ccfaa99c.
Worktree: C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-saldo-lista-estado.
Rama: SoftAgentes/0687-saldo-lista-estado. Base: 3a51d1697a48c8413fbc767fe3683c9ea3939d97.
Spec: docs/specs/0687-rebrand-cifras-formato-ve/spec.md §25 (sin editar).

## OBJETIVO ORIGINAL
Restar en moneda original antes de convertir el saldo por factura de lista y estado de cuenta, usando el helper de cobro; conservar totales, exportaciones y asientos históricos.

## Aceptación y permisos
Caso de un centavo, VES/CNY sin tasa y residual, USD/USDT, anuladas, sobrepagos y regresión de totales. Alcance de producto: archivos asignados y portal-types.ts autorizado por coordinador en msg_b30ed58f9d19. Campos opcionales de lectura mantienen compatibilidad. Autorizados implementación, commits, push de rama y PR a main; sin merge, despliegue, DB ni datos reales. Sin dependencia de PR 2.

## COMPLETADO
Saldo neto antes de convertir mediante saldoParaCobroEnDolares en un campo opcional de PortalInvoiceRow. Estados convertido, sin-tasa, residual y no-disponible; proyección idempotente. Lista móvil/escritorio y filtro de pendientes conservan el residual. Portal, Studio y PDF explican únicamente los saldos con diferencias de redondeo, residual, falta de tasa o dato inválido; no duplican al pie las facturas normales/parciales/pagadas conciliadas. Se atendió la revisión preliminar del Director sobre 7790b3fd. No se modificaron movimientos, total/paid, saldo-de-cuenta ni exportaciones.

Conciliación comprobada con datos sintéticos: VES total 1, pagado 0,50, tasa 36,50 produce saldo USD 0,01; cargo USD 0,03 y abono USD 0,01 producen neto del libro USD 0,02. Diferencia explícita USD -0,01. Agrupar los mismos movimientos no elimina esa diferencia: cambiar el neto contable exigiría decidir un asiento de ajuste o cambiar la conversión de cargo/abono, fuera de esta tarea. Se conserva el contrato histórico de KPIs y libro; por tanto no se equipara la suma de saldos netos por factura con el KPI histórico.

## VALIDACIÓN
- PASÓ: instalación con lockfile congelado; pnpm typecheck (exit 0).
- PASÓ: 109 pruebas focales en 6 archivos (saldo, ledger, InvoiceRow/tabla Portal, adaptador Studio y árbol del PDF), última corrida 02:01:08 Caracas con --maxWorkers 2 tras acotar notas; incluye comprobar que las facturas conciliadas no generan notas.
- PASÓ: ESLint focal de los 12 archivos de código/pruebas cambiados.
- PASÓ: sdd:check, docs:check, governance:check, components:check; colisiones históricas reportadas por numbering sin colisión nueva.
- INCOMPLETO: pnpm verify interrumpido durante la suite global por presión de memoria compartida (656 MB libres). Se terminó únicamente su árbol confirmado PID 32276; exit 1 por interrupción. Antes de interrumpir PASARON harness (396 y 5 SKIP), lint global (57 advertencias), rsc-boundary, tipos y 4 edge-functions. Suite global SIN VEREDICTO; pasos posteriores (incluido build) NO EJECUTADOS. Log local en TEMP/0687-saldo-verify.log. Se solicita CI manual sobre la rama para medir sin saturar el host; workflow_dispatch no sustituye el gate pull_request requerido para integrar.
- Revisión de recursos previa: aproximadamente 11 GB libres de 32 GB; sin lanzar build paralelo.
- Presentación: pruebas de render de React/árbol PDF; inspección visual en navegador/PDF NO EJECUTADA. Sin rediseño ni cambios de estilos globales.
- Gobernanza: cumplimiento de ERR-01/VIS-01 mediante texto neutro explícito y reutilización de estilos existentes; no aplica formularios, escritura de PII, RLS ni auditoría de mutaciones.

## COMMITS
4944152b2: implementación y cobertura inicial. 7790b3fd6: dato inválido y moneda de conciliación por factura. Commit que contiene la revisión de este documento: notas acotadas tras revisión preliminar y evidencia final.

## PR / BRANCH
https://github.com/SoftAgentes/DTDCARGO/pull/877 (borrador mientras termina validación). SoftAgentes/0687-saldo-lista-estado → main.

## PENDIENTES DE ESTA TAREA
CI global y gate pull_request al marcar ready; revisión independiente e integración del Director. El cierre local de producto queda incompleto explícitamente por recursos; no presentar la suite focal como verify completo.

## FUERA DE ALCANCE DETECTADO
Advertencias preexistentes de lint global: 57, sin errores. No se amplió el cambio para corregirlas.

## HANDOFF AL DIRECTOR
Estado: lista para revisión de producto, validación global incompleta por recursos. Claim se libera después del último commit/push; comprobar recibo de cierre. Director: revisar el delta final, esperar CI manual (no equivale a pull_request) y marcar ready para lanzar el gate requerido en la cabeza exacta antes de integrar. Sin merge ni deploy por este Worker. Impacto documental: evidencia y aceptación aquí; spec compartida permanece sin editar por asignación. Nota de conocimiento enviada al buzón privado (sin copiar su contenido al repo público), commit 5142be8 confirmado remoto.
