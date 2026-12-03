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
PASÓ typecheck tras corregir dos anotaciones de moneda en fixtures. pnpm verify en curso: harness 396 pasan/5 SKIP, lint 0 errores/57 avisos, rsc-boundary, typecheck y 4 edge-functions PASÓ; resto pendiente.
ui-check estático conforme: tokens y componentes existentes, sin colores ni controles nuevos, textos explican equivalencia y conservación. No se observó GUI ni se acredita smoke visual.
Gobernanza: cumplimiento de ERR/LOD (fallo/carga/cero separados), MP/AUD (acciones intactas), fronteras y privacidad (fixtures sintéticos); excepción de alcance coordinada: no editar spec compartida. No aplica DB/release: sin SQL, migraciones ni producción.
## COMMITS
eb0fdf015: componentes disjuntos, contexto de Facturación y pruebas.
## PR / BRANCH
SoftAgentes/0687-cobros-3-revision; PR borrador https://github.com/SoftAgentes/DTDCARGO/pull/879.
## PENDIENTES DE ESTA TAREA
Tras merge confirmado de PR 2: fetch y merge origin/main en esta rama, conectar fxRate del aviso en CobranzaDrawer y repetir validación afectada. Completar gate y smoke visual si disponible; PR en borrador mientras falte dependencia/validación.
## FUERA DE ALCANCE DETECTADO
Ninguno demostrado en producto. Aviso de compatibilidad futura de Vite en Vitest; no cambia resultados.
## HANDOFF AL DIRECTOR
No integrar hasta revisar esta PR después de PR 2. Sin autorización de merge o publicación en esta sesión.

## Corte de validación 2026-12-03 después del gate
- pnpm verify: FALLÓ, exit 1; 14/17 pasos medidos. Fallos: test y e2e. SKIP: migrations-applied, sql-tests, schema-rebuild. Build de producción PASÓ. No es cierre verde ni cobertura completa.
- Suite global primer intento: 23653 pasan, 3 fallan, 47 omitidas. Reintento automático conserva fallos Kommo y contrato KPI; oficina-paso3b pasó en el segundo intento.
- Contrato KPI: causado por CRLF local en page.tsx. Normalizado a LF sin cambio de contenido Git; repetición focal PASÓ 13/13. No se debilitó el test ni se editó fuera de allowlist.
- Kommo: crm-carga-kommo.migration.test.ts:305 espera salida 2 del lanzador bash y recibe status null. FUERA DE ALCANCE DETECTADO; no reparado.
- Oficina: oficina-paso3b.test.ts:451 recibió enviado en vez de cliente_escribio en primer intento; no reprodujo en reintento automático. FUERA DE ALCANCE DETECTADO; no reparado.
- E2E: falló; test-results/.last-run.json confirma estado failed. La salida devuelta excedió el límite del canal y quedó truncada; no se atribuye causa específica sin evidencia completa. No se repite toda la suite para ocultar el rojo.
- PR 2 #878 continúa abierta al último chequeo; conexión de CobranzaDrawer todavía pendiente.
- Cerebro: pull --ff-only pasó; lectura focal de Next/React. Sin conocimiento nuevo general para proponer al buzón en este corte.

## Integración de dependencia PR 2 y cierre focal
Coordinador confirmó #878 integrada en 9b5f3e445a9fbbb2746503bad5a8362d47c77f13. Fetch comprobado y merge origin/main en esta rama sin conflictos; no merge a main desde esta sesión.
Única modificación propia de CobranzaDrawer tras PR 2: pasar fxRate={inv.fx_rate} a PendingReportsNotice. AvisoCobroEnDolares y el contrato de PR 2 conservados.
PASÓ 437/437 pruebas en 13 archivos: los tres componentes de PR 3, Drawer moneda/pista, claridad-t5c, avisos-finanzas, KPI tinta y regresión identificación/reportes (commands/actions/ui/notificación). Corrida con maxWorkers=2 y Git Bash temporal en PATH. Evidencia local: %TEMP%/879-focal-final.log.
PASÓ lint focal: %TEMP%/879-lint-final.log. PASÓ typecheck final sin diagnósticos: %TEMP%/879-types-final.log.
Todos los archivos propios normalizados a LF; revisión contra origin/main limitada a 9 rutas de allowlist. Sin cambios ajenos ni spec compartida.
No se repite verify/build pesado por coordinación con F18; se conserva el resultado fallido previo y sus límites. Los pasos DB/release no ejecutados no se convierten en aprobación.
ui-check focal: conexión de prop sin cambios visuales nuevos; se conserva el review estático previo. Smoke de navegador NO EJECUTADO.
Pendientes anteriores de conexión de Drawer quedan resueltos; resta CI de cabeza exacta y revisión del Director. Sin merge/publicación.

Cierre de implementación: merge de dependencia 3c853962b y conexión c9d802286 publicados; 437/437 foco, tipos y lint final PASÓ. Git diff --check y alcance contra main PASÓ. CI de la cabeza final se dispara al pasar #879 a ready; resultado todavía pendiente en este documento. Owner libera claim al terminar escritura. No quedan conexiones de producto pendientes; revisión/CI/merge/deploy se distinguen de implementación completa.

## Corrección focal de QA visual en #879

- Dispatch `ctx_0a0b59e11233`, sesión escritora `e285dd26-2ac5-4493-a1fc-112da020c8ba`, worktree `0687-879-visual-ajuste`. Cabeza de partida `6215ad99d719f9616a0a5533c43b3fca86b8222a`, base `9b5f3e445a9fbbb2746503bad5a8362d47c77f13`.
- Antes, el aviso renderizaba «reportados.Ir a la factura F-TEST». Después renderiza «reportados. Ir a la factura F-TEST». El cambio de producto añade un espacio JSX explícito antes de `Link` y conserva el contenido, destino, estilos, cálculo y acciones.
- Alcance de escritura limitado a `app/studio/(app)/cobranzas/_components/PendingReportsNotice.tsx`, su `PendingReportsNotice.test.tsx` y este handoff. La aserción nueva lee `textContent` y falló por el espacio ausente antes del arreglo. Tras el arreglo pasaron las 16 pruebas y ESLint focal.
- Chromium confirmó texto y destino `/studio/facturacion/F-TEST` en 390×844 (VES) y 1440×900 (CNY), sin desbordamiento horizontal ni errores de página. Se reusó el banco de QA con datos sintéticos y acciones simuladas. Evidencia local en `%TEMP%/dtd-879-separador-a586cca7/` (dos capturas y `resultado.json`).
- El estilo previo del enlace señalado por QA frente a BD-076 queda fuera del alcance del separador. `pnpm verify` completo no ejecutado en este corte. La validación de CI de GitHub corresponde al nuevo SHA de la PR. Sin autorización de merge ni publicación a producción.
