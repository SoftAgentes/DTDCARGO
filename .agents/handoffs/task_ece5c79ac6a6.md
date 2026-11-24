# OBJETIVO ORIGINAL

SDD-0687: primera adopción local de USD en pantalla en español. Elección literal
de Sam del 2026-11-24: «$1.234,50 · Más compacto (recomendado)».
Owner/sesión: 601cd3b5-7a19-40bb-9a00-866d7f4f4665.
Task task_ece5c79ac6a6; dispatch ctx_1119c4c886bd.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-dolares-pantalla.
Rama hija SoftAgentes/rebrand-0687-dolares-pantalla.
Base fc36b40c58c2094f47f3d22f6b11c84ee67c6c23.

# COMPLETADO

fmtUsdPantalla compartido en cifras.ts, reexportado desde money.ts. Dos llamadas
de filas de Facturación, seis de Cobranzas y una de vista Recordatorios.
Los helpers globales anteriores conservan sus salidas. El helper local existente
de Facturación permanece para otras monedas e inválidos; no se crea otro por vista.
RecordatoriosDrawer solo presenta resultados; el envío usa actions.ts, intacto.

Antes/después real para 1234.5: Facturación y subtotales de Cobranzas
$1,234.50 → $1.234,50; recibido USD $1,234.50 USD → $1.234,50;
Recordatorios 1,234.50 USD → $1.234,50. Negativo nuevo -$1.234,50.
CNY de Facturación conserva $1,234.50; NaN local conserva $NaN.

# VALIDACIÓN

PASÓ guard, claim y git diff --check. PASÓ diez fixtures del módulo real
transpilado sin dependencias en Node v24.22.1 ICU 78.3 y navegador Orca
Chromium 150.0.7871.250 / Electron 43.8.10, página
93f34449-f84c-485c-9886-872d77e0e7d9. Casos: 1234.5, 1000, -1234.5,
0, -0, 0.01, -0.01, 1234567890.12, NaN, Infinity. Igualdad literal mide
símbolo pegado, agrupación de cuatro dígitos, signo y dos decimales.
NaN/infinito conservan fallback a cero del helper histórico; decisión pendiente.
Facturación conserva inválidos originales por llamada.

NO EJECUTADO: Vitest, typecheck, lint, build, verify y gates. node_modules
ausente; encargo prohíbe instalación y corrida completa hasta aviso. Regresión
en money.test.ts y prueba real de FacturacionClient preparadas para CI,
pendientes de ejecutar. No se levantó Next ni se observaron páginas autenticadas.
La prueba de navegador midió el helper real con fixtures, no composición React.
El script local de medición no forma parte de la entrega.

# ALLOWLIST EXACTA

- lib/shared/cifras.ts
- lib/money.ts
- lib/money.test.ts
- app/studio/(app)/facturacion/_components/FacturacionClient.tsx
- app/studio/(app)/facturacion/_components/FacturacionClient.cifras.test.tsx
- app/studio/(app)/cobranzas/_components/CobranzasClient.tsx
- app/studio/(app)/cobranzas/_components/RecordatoriosDrawer.tsx
- docs/specs/0687-rebrand-cifras-formato-ve/spec.md
- .agents/handoffs/task_ece5c79ac6a6.md

# INVENTARIO

Directos originales: 40 archivos productivos y dos tests (money.test.ts y
referidos Portal). Lista por git grep abajo; FacturacionClient es importador nuevo.
Se investigaron directos antes de editar; el análisis indirecto se completó
durante la adopción, sin alterar salidas de los helpers históricos.

Indirectos/reexportaciones: renditions/printable.ts reexporta fmtAmount y arma
secciones/texto imprimible; lo consumen rendiciones/[code]/page.tsx,
EmitDrawer, RendicionesClient y VoidDrawer. equivalente-bs.ts usa fmtAmount
en textoEquivalenteBs para ≈ Bs. quote-types.ts usa fmtAmount en
buildQuoteBreakdown, compartido por PDF estimado y buildQuoteWhatsappText,
consumido por QuoteDetailClient. accounting/ingreso-periodo.ts incrusta fmtUsd
en alertas; direccion/queries.ts genera texto. LedgerTab envuelve fmtUsdBase.
No se propaga el formato nuevo por esas cadenas. Cambiar globalmente habría
afectado Bs, impresos, PDF y WhatsApp; por eso la nueva presentación es optativa.

# PENDIENTES DE ESTA TAREA

Turno del Director para dependencias, regresiones de consumidor, tipos y cierre
canónico. Aceptación visual de pantallas reales con fixtures. SDD approved parcial.
Los KPI de Facturación y Cobranzas usan fmtMoney entero sin K/M: son redondeados,
no compactos. Quedan fuera de este primer grupo de filas/subtotales para no
cambiar precisión incidentalmente; requieren adopción explícita posterior.

Pendientes de adopción: detalle y drawer Facturación, recibos y rendición
imprimible, Portal, móvil, cotizadores públicos/Studio, contabilidad, nómina,
reportes y demás importadores. Idioma chino no resuelto: este slice limita
componentes de interfaz española, sin tocar i18n/format.ts ni superficies cn.
PDF, exportaciones, fiscal, envíos, KPI compactos y NaN conservan gates.
Parser, cálculos, JSON, máquina, persistencia y DB sin cambios.

# GOBERNANZA / IMPACTO DOCUMENTAL

Cumplimiento: NUM-01 separadores y canónico preservado; estado y decisión 1
SDD actualizados. No aplica: captura de datos, permisos, migraciones, cambios
de componentes o jerarquía. Excepción explícita: verify diferido por carga PC.
No conformidad pendiente de cierre: validación React/tipos/gates sin ejecutar.

# COMMITS / PR / BRANCH

Entrega local selectiva. SHA final en git log de la rama. Sin push, PR, merge
ni producción.

# FUERA DE ALCANCE DETECTADO

Formatos/signos previos de otras monedas y documentos fiscales se conservan.

# HANDOFF AL DIRECTOR

Revisar grupo y ejecutar pendientes con turno autorizado antes de integrar.
Prueba del helper en navegador no equivale a prueba de página real.

## Importadores directos medidos
app/m/emp/_components/EmpClient.tsx:18:import { fmtUsd } from "@/lib/money";
app/m/emp/_components/PerfilTab.tsx:16:import { fmtUsd } from "@/lib/money";
app/m/emp/_components/ReciboTab.tsx:17:import { fmtUsd } from "@/lib/money";
app/portal/(app)/referidos/__tests__/page.test.tsx:13:import { fmtUsd } from "@/lib/money";
app/portal/(app)/referidos/page.tsx:16:import { fmtUsd } from "@/lib/money";
app/studio/(app)/clientes/_components/AliadoTarifaPanel.tsx:12:import { fmtUsd } from "@/lib/money";
app/studio/(app)/cn/_components/RateSnapshotDrawer.tsx:24:import { fmtUsd } from "@/lib/money";
app/studio/(app)/cn/_components/ReceiptRateCell.tsx:14:import { fmtUsd } from "@/lib/money";
app/studio/(app)/cobranzas/_components/CobranzasClient.tsx:50:import { fmtAmount, fmtUsdPantalla } from "@/lib/money";
app/studio/(app)/cobranzas/_components/RecordatoriosDrawer.tsx:25:import { fmtAmount, fmtUsdPantalla } from "@/lib/money";
app/studio/(app)/contabilidad/_components/IngresoDelPeriodoCard.tsx:22:import { fmtUsd } from "@/lib/money";
app/studio/(app)/costing/_components/CostEditorDrawer.tsx:28:import { fmtUsd } from "@/lib/money";
app/studio/(app)/costing/_components/TemplateDrawer.tsx:39:import { fmtUsd } from "@/lib/money";
app/studio/(app)/crm/_components/DireccionTab.tsx:27:import { fmtUsd } from "@/lib/money";
app/studio/(app)/crm/_components/KommoBoardView.tsx:39:import { fmtUsd } from "@/lib/money";
app/studio/(app)/crm/_components/KommoClient.tsx:48:import { fmtUsd } from "@/lib/money";
app/studio/(app)/direccion/_components/CommercialCard.tsx:16:import { fmtUsd } from "@/lib/money";
app/studio/(app)/direccion/_components/FinanceHealthCard.tsx:15:import { fmtUsd } from "@/lib/money";
app/studio/(app)/direccion/_components/ForecastCard.tsx:16:import { fmtUsd } from "@/lib/money";
app/studio/(app)/direccion/page.tsx:22:import { fmtUsd } from "@/lib/money";
app/studio/(app)/embarques/_components/EmbarquesClient.tsx:95:import { fmtUsd } from "@/lib/money";
app/studio/(app)/embarques/_components/FacturarContenedor.tsx:31:import { fmtUsd } from "@/lib/money";
app/studio/(app)/facturacion/[code]/page.tsx:44:import { fmtUsd } from "@/lib/money";
app/studio/(app)/facturacion/_components/FacturacionClient.tsx:12:import { fmtUsdPantalla } from "@/lib/money";
app/studio/(app)/fidelizacion/_components/FidelizacionClient.tsx:45:import { fmtUsd } from "@/lib/money";
app/studio/(app)/fidelizacion/_components/ReferralDrawer.tsx:31:import { fmtUsd } from "@/lib/money";
app/studio/(app)/fidelizacion/_components/RegisterReferralDrawer.tsx:23:import { fmtUsd } from "@/lib/money";
app/studio/(app)/financiero-china/_components/LedgerTab.tsx:27:import { fmtUsd as fmtUsdBase } from "@/lib/money";
app/studio/(app)/nomina/_components/CuotaPrestamoDrawer.tsx:21:import { fmtUsd } from "@/lib/money";
app/studio/(app)/nomina/_components/FiniquitoDetalle.tsx:31:import { fmtUsd } from "@/lib/money";
app/studio/(app)/nomina/_components/LiquidacionTab.tsx:19:import { fmtUsd } from "@/lib/money";
app/studio/(app)/nomina/_components/NominaClient.tsx:80:import { fmtUsd } from "@/lib/money";
app/studio/(app)/nomina/_components/RecibosTab.tsx:33:import { fmtUsd } from "@/lib/money";
app/studio/(app)/reportes/_components/BuilderView.tsx:36:import { fmtUsd } from "@/lib/money";
app/studio/(app)/reportes/_components/ReportesClient.tsx:61:import { fmtUsd, fmtUsdCompact } from "@/lib/money";
app/studio/(app)/reportes/embarques-sin-facturar/page.tsx:20:import { fmtUsd } from "@/lib/money";
app/studio/(app)/tarifas/_components/TarifasClient.tsx:29:import { fmtUsd } from "@/lib/money";
lib/shared/equivalente-bs.ts:20:import { fmtAmount } from "@/lib/money";
lib/studio/accounting/ingreso-periodo.ts:48:import { fmtUsd } from "@/lib/money";
lib/studio/direccion/queries.ts:30:import { fmtUsd } from "@/lib/money";
lib/studio/quote-types.ts:8:import { fmtAmount } from "@/lib/money";
lib/studio/renditions/printable.ts:21:import { fmtAmount } from "@/lib/money";
