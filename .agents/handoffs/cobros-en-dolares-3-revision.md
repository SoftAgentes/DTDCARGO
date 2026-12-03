# SDD-0687 §25 PR 3
Owner: ceda901c-6332-4356-8ba4-8a0ae11cdb2a; sesión Orca homónima.
Rama: SoftAgentes/0687-cobros-3-revision. Base: 3a51d1697a48c8413fbc767fe3683c9ea3939d97.
Objetivo y aceptación: equivalentes de pagos guardados VES/CNY con/sin tasa, USD/USDT; conservar filtros y acciones.
Alcance: allowlist del dispatch task_5742fb7124fa; sin spec compartida ni RPC.
Permisos: implementación, push y PR; sin merge, publicación ni datos reales.
Dependencias: PR 2 antes de conectar CobranzaDrawer; contexto de page pendiente de coordinación.
Impacto documental: este handoff; ninguna política nueva.
Estado: implementación disjunta; pruebas pendientes.

## OBJETIVO ORIGINAL
PR 3/4: identificar, revisar y aviso; equivalentes informativos con tasa de factura, sin monto nuevo ni imputación entre monedas.
## COMPLETADO
Tres componentes independientes y page conectados. Monto/moneda/IDs/fecha/cuenta/resultado incierto/replay sin cambios. La suma del aviso se convierte una sola vez. USD/USDT 1:1, VES/CNY sin tasa y residuo conservan original.
## VALIDACIÓN
PASÓ: 384/384 pruebas en 8 archivos (componentes, collections-identify, payment-report-commands/actions/ui y resolución-notify). PASÓ eslint focal; diff --check.
En curso: typecheck y pnpm verify. Harness de verify: 396 pasan, 5 SKIP; gate todavía no completo.
ui-check estático conforme: tokens y componentes existentes, sin colores ni controles nuevos, textos explican equivalencia y conservación. No se observó GUI ni se acredita smoke visual.
Gobernanza: cumplimiento de ERR/LOD (fallo/carga/cero separados), MP/AUD (acciones intactas), fronteras y privacidad (fixtures sintéticos); excepción de alcance coordinada: no editar spec compartida. No aplica DB/release: sin SQL, migraciones ni producción.
## COMMITS
Pendiente de registrar SHA.
## PR / BRANCH
SoftAgentes/0687-cobros-3-revision; PR pendiente.
## PENDIENTES DE ESTA TAREA
Tras merge confirmado de PR 2: fetch y merge origin/main en esta rama, conectar fxRate del aviso en CobranzaDrawer y repetir validación afectada. Completar gate y smoke visual si disponible; PR en borrador mientras falte dependencia/validación.
## FUERA DE ALCANCE DETECTADO
Ninguno demostrado en producto. Aviso de compatibilidad futura de Vite en Vitest; no cambia resultados.
## HANDOFF AL DIRECTOR
No integrar hasta revisar esta PR después de PR 2. Sin autorización de merge o publicación en esta sesión.
