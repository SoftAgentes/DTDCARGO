# SDD-0687 — Alinear saldos de lectura

Owner: codex-5ea1fa66. Sesión: 5ea1fa66-7a5c-4272-9e97-8289ccfaa99c.
Worktree: C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-saldo-lista-estado.
Rama: SoftAgentes/0687-saldo-lista-estado. Base: 3a51d1697a48c8413fbc767fe3683c9ea3939d97.
Spec: docs/specs/0687-rebrand-cifras-formato-ve/spec.md §25 (sin editar).

## OBJETIVO ORIGINAL
Restar en moneda original antes de convertir el saldo por factura de lista y estado de cuenta, usando el helper de cobro; conservar totales, exportaciones y asientos históricos.

## Aceptación y permisos
Caso de un centavo, VES/CNY sin tasa y residual, USD/USDT, anuladas, sobrepagos y regresión de totales. Alcance de producto: archivos asignados y portal-types.ts autorizado por coordinador en msg_b30ed58f9d19. Campos opcionales de lectura mantienen compatibilidad. Autorizados implementación, commits, push de rama y PR a main; sin merge, despliegue, DB ni datos reales. Sin dependencia de PR 2.

## COMPLETADO
Saldo neto antes de convertir mediante saldoParaCobroEnDolares en un campo opcional de PortalInvoiceRow. Estados convertido, sin-tasa, residual y no-disponible; proyección idempotente. Lista móvil/escritorio y filtro de pendientes conservan el residual. Portal, Studio y PDF muestran saldos por factura y explican diferencias, sin modificar movimientos ni total/paid. No se modificó saldo-de-cuenta ni exportaciones.

Conciliación comprobada con datos sintéticos: VES total 1, pagado 0,50, tasa 36,50 produce saldo USD 0,01; cargo USD 0,03 y abono USD 0,01 producen neto del libro USD 0,02. Diferencia explícita USD -0,01. Agrupar los mismos movimientos no elimina esa diferencia: cambiar el neto contable exigiría decidir un asiento de ajuste o cambiar la conversión de cargo/abono, fuera de esta tarea. Se conserva el contrato histórico de KPIs y libro; por tanto no se equipara la suma de saldos netos por factura con el KPI histórico.

## VALIDACIÓN
- PASÓ: instalación con lockfile congelado; pnpm typecheck (exit 0).
- PASÓ: 108 pruebas focales en 6 archivos (saldo, ledger, InvoiceRow/tabla Portal, adaptador Studio y árbol del PDF).
- PASÓ: sdd:check, docs:check, governance:check, components:check; colisiones históricas reportadas por numbering sin colisión nueva.
- En ejecución: pnpm verify; harness 396 PASÓ y 5 SKIP; no es cierre completo. Log local en TEMP/0687-saldo-verify.log.
- Revisión de recursos previa: aproximadamente 11 GB libres de 32 GB; sin lanzar build paralelo.
- Presentación: pruebas de render de React/árbol PDF; inspección visual en navegador/PDF NO EJECUTADA. Sin rediseño ni cambios de estilos globales.
- Gobernanza: cumplimiento de ERR-01/VIS-01 mediante texto neutro explícito y reutilización de estilos existentes; no aplica formularios, escritura de PII, RLS ni auditoría de mutaciones.

## COMMITS
Pendiente.

## PR / BRANCH
SoftAgentes/0687-saldo-lista-estado → main.

## PENDIENTES DE ESTA TAREA
Implementación, pruebas y publicación de PR.

## FUERA DE ALCANCE DETECTADO
Ninguno confirmado.

## HANDOFF AL DIRECTOR
Claim adquirido. Impacto documental: evidencia y aceptación aquí; spec compartida permanece sin editar por asignación.
