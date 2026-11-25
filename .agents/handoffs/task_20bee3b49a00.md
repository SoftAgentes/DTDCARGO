# QA del arnés Bash de Kommo en Windows

## OBJETIVO ORIGINAL
Corregir exclusivamente la invocación del test de rechazo del lanzador, conservando controles y skips, sin conexiones ni publicación.

Owner: qa-kommo-2852273a; sesión Orca 2852273a-a233-4cfa-b079-736ddbea3798; tarea task_20bee3b49a00.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/qa-shell-kommo-win-60d2.
Rama: SoftAgentes/qa-shell-kommo-win-60d2. Base: 60d2a7a14925731f7df15b242b6d98fda4b8ceb1.
SDD: prueba existente SDD-0582; ajuste exclusivo de QA, sin comportamiento de producto.

## COMPLETADO
Ruta relativa del script y cwd ROOT explícito en el único spawn de rechazo. Reutiliza el patrón de lib/studio/discord/consulta/__tests__/respuesta.test.ts:59-60. Se elige sobre un selector Git Bash porque basta para el Bash de PATH confirmado, funciona sin depender de una instalación fija y preserva el selector existente. Los cinco casos, regex, exit 2, ausencia de INICIO y skip Windows del control PGOPTIONS quedan intactos.

## VALIDACIÓN
- PASÓ: 13 controles externos reproducibles en LOCALAPPDATA/DTD-rebrand-evidencia/verify-60d2-bash-windows/recibo-qa.cjs y recibo-qa.json. Entorno permitido reducido sin credenciales: PATH, SystemRoot, WINDIR, TEMP, TMP.
- Fixture inerte bajo directorio con espacios: base absoluta falla 127; candidato relativo conserva argumento con espacios y sale 23 con FICTICIO_OK; negativo independiente sale 27 con NEGATIVO_INDEPENDIENTE.
- Cinco pares base/candidato sobre correr.sh real: base absoluta falla 127; candidato relativo aborta 2 con stderr exacto y sin INICIO. Casos: entorno ausente; prod inválido; produccion sin sistema; sistema abc; copia con sistema. No se llega a comprobar servicio ni a psql; servicio /no/existe y tenant sintético.
- PASÓ: única corrida autorizada, node node_modules/vitest/vitest.mjs run lib/studio/__tests__/crm-carga-kommo.migration.test.ts -t lanzador --maxWorkers=1. Vitest 5.1.0, 3 passed / 28 skipped / 31 total, 2,42 s. Incluye dos controles estáticos y el rechazo dinámico con cinco casos. PGOPTIONS mantiene skip Windows; los contratos PGlite no corrieron.
- Dependencias: junction local a ../rebrand-0687-packing-proveedor-portal/node_modules autorizada por coordinador; lockfiles SHA256 idénticos FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D, Vitest 5.1.0 comprobado. Turno coordinado antes de ejecutar, sin trabajo SQL concurrente informado.
- pnpm verify completo: NO EJECUTADO; alcance QA focal autorizado, sin repetir PGlite ni build de producto.
- Aviso Vite sobre futura configuración native: informativo; corrida exit 0.

## COMMITS
Commit selectivo local de test y este handoff; SHA consultable en git log de la rama.

## PR / BRANCH
Sin push ni PR, merge o despliegue. Rama preservada para revisión del coordinador.

## PENDIENTES DE ESTA TAREA
Integración por el Director. Impacto documental: solo handoff; no cambia contrato, SQL, producto, motivos ni número de pruebas.

## FUERA DE ALCANCE DETECTADO
El timeout de 600 s de otra suite que ya usa Git Bash es independiente; no se investigó ni se atribuye a este defecto. Pull ff-only del cerebro rechazado por divergencia; no se alteró su historia.

## HANDOFF AL DIRECTOR
Revisar el diff de dos archivos y los recibos locales; no hace falta repetir la suite PGlite por este cambio de ruta. No se ejecutaron conexiones, psql real, contenedores, comandos operativos ni escrituras de negocio.
