# SDD-0687 · Móvil empleado y Referidos · task_c021641efaa5

## OBJETIVO ORIGINAL
Presentación USD con punto de miles, coma decimal y dos centavos en EmpClient, PerfilTab, ReciboTab y Portal Referidos, sin modificar reglas ni lecturas reales.

## Contrato
Owner orca-148793cd-movil; sesión orca_session_id:148793cd-7371-45f7-af4f-9bc095a5f584. Rama SoftAgentes/rebrand-0687-movil-referidos, worktree hijo rebrand-0687-movil-referidos creado por Orca desde 62787ff619a287f8609988749a48109651535087; rama previa de tasas conservada. Guard y claim pasaron antes de editar. Sin subagentes, queries reales, push, verify general, build ni instalación; dependencias preexistentes enlazadas mediante junction local node_modules, sin secretos.

## COMPLETADO / inventario de fuentes
- EmpClient: un uso visible, net_usd del MyPayslip recibido por props. Fuente estática: employee-self-queries.getMyPayslip / RPC get_my_payslip; no se ejecutó.
- PerfilTab: un uso visible, salary_usd de MyEmployee, conserva guard de ausencia y Number previo. Fuente estática: getMyEmployee / selección acotada de nomina_employees; no se ejecutó.
- ReciboTab: un uso visible dentro del bucle, breakdown.amount si existe, si no base_salary_usd, overtime_pay_usd, night_pay_usd, statutory_deductions_usd y loan_deduction_usd; total net_usd. buildLines no se modifica. Conserva menos en deducciones; el total negativo ya no pierde signo por Math.abs de presentación. Los otros dos usos de fmtUsd están en buildWhatsAppText y quedan intactos: son salida de mensaje, no pantalla. Route PDF intacto.
- Referidos: seis usos fmtUsd de pantalla: referredReward/referrerReward en hero y explicación de primera compra (cuatro), tier.toNext (uno), referrals[].rewardUsd acreditado (uno). Valores del DTO getMyReferralProgram; normalización/rangos en portal-referral-queries y motor tierProgress, intactos. Cero acreditado conserva +; negativo no recibe un + contradictorio.
- Referidos: además dos ramas de formatAnnualUsd(billing.subtotalUsd), cadena canónica exacta del DTO anual. Se reutiliza el formateador exacto existente y se intercambian únicamente sus separadores ya formateados en JSX; no Number, parseo ni helper nuevo. Conserva signo U+2212 y todos los dígitos. Créditos siguen En construcción, sin inventar saldo disponible; créditos ganados/en camino del DTO no se muestran ni se agregan.

No hay selección de locale en estas cuatro superficies: el formato elegido es estable tanto con lang=es como zh-CN; no traduce copy ni mensajes. fmtUsdPantalla existente vía lib/money, sin tocar fmtUsd global ni helper anual compartido.

## VALIDACIÓN
Vitest focal: 8/8 PASÓ, un worker, 6,94 s; valores literales independientes, sin obtener esperado del helper. Primer intento 5/8 pasó y tres fallaron por doble getProfileCompleteness síncrono; corregido a Promise como contrato real, sin cambiar producto. Casos: inicio/perfil/recibo, deducción fallback/desglose, cero, neto negativo, monto grande, USD, recompensas, compra de ejemplo, progreso y cadena anual 1801439850948198624691.33 exacta. WhatsApp mantiene $12,311.25 y route PDF original; acciones no llamadas.
PASÓ: gobernanza (29 políticas), componentes (8 fuentes), docs:check (697 specs), sdd:check con excepciones históricas conocidas. ESLint focal --max-warnings=0: PASÓ, cero errores/avisos. Tras consolidar la presentación anual en una constante local, Vitest focal repitió 8/8 PASÓ (7,86 s). Verify/build/queries reales: NO EJECUTADO por límite del encargo.

Visual: render estático de los cuatro componentes reales con DTO, lecturas/acciones y toast simulados; no sesión ni servicios reales. CSS móvil del repositorio, CSS Portal compilado con Tailwind/PostCSS focal, fuentes woff2 locales embebidas; Chrome headless. 16 capturas base/candidato por Inicio, Perfil, Recibo y Referidos a 390x900 y 1280x900; sin overflow de página. Evidencia reproducible: LOCALAPPDATA/DTD-rebrand-evidencia/0687-movil-referidos/visual.cjs, visual.json, base-*.html, candidato-*.html y PNG con prefijo base/candidato. Inspección visual de recibo móvil antes/después, referidos móvil antes/después y escritorio candidato, perfil móvil/escritorio e inicio escritorio: importes legibles y sin recorte. Sin certificación de accesibilidad completa, interacción real ni dispositivo físico; los cambios de tab se prueban en DOM.

| Fuente/estado | Antes | Después |
|---|---|---|
| Sueldo/perfil, facturación/progreso y compra acreditada | $12,323.50 | $12.323,50 |
| Ingreso del recibo grande | $1,234,567.89 | $1.234.567,89 |
| Deducción del recibo | -$12.25 | -$12,25 |
| Neto negativo del recibo | $12.25 (ocultaba signo) | -$12,25 |
| Cero | $0.00 | $0,00 |
| Cadena anual exacta (prueba DOM) | $1,801,439,850,948,198,624,691.33 | $1.801.439.850.948.198.624.691,33 |

## Gobernanza / revisión React
NUM-01 v1.2: cumplimiento focal de separación presentación/dato y centavos; no modifica parser ni reglas nómina/beneficios. VIS-01/02: conserva tokens/voz/tipografía; CMP-01: componentes existentes. R2 por importes de lectura; no aplica mutaciones, permisos, API ni datos personales al diff. Revisión React aplicada: sin nuevos hooks, estados, efectos, requests ni cascadas; no cambia frontera servidor/cliente. No equivale a aceptación independiente.

## COMMITS / PR / BRANCH
Commit local de esta entrega, SHA exacto en recibo al Director; sin PR ni publicación autorizada.

## PENDIENTES DE ESTA TAREA
Ninguno de implementación focal; revisión independiente, CI e integración quedan al Director.

## FUERA DE ALCANCE DETECTADO
En el fixture móvil de Referidos, badge Próximamente del hero recortado a 390 px, presente tanto en base como candidato; no se modifica diseño ajeno al corte de cifras. El render no replica el shell autenticado completo.

Pull --ff-only de dtd-cerebro rechazado por ramas divergentes; no se resolvió ni modificó ese repositorio compartido. No se publicaron notas de aprendizaje para no intervenir su divergencia ni ampliar el alcance de solo commit local.

## HANDOFF AL DIRECTOR
Impacto documental: inventario/allowlist en SDD-0687 y este handoff. Spec global conserva estado y fases pendientes. Revisión independiente/CI/integración fuera de este encargo local.
