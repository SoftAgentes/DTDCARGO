# Verify congelado · 62787ff61 · resultado ROJO

SHA antes y después: `62787ff619a287f8609988749a48109651535087`, comprobados por Git y guardados en evidencia. Árbol limpio al terminar. Invocación efectiva única `node scripts/verify.mjs`, equivalente canónico documentado en líneas 33–37. `pnpm verify` previo abortó antes del gate al intentar preparación automática install sin TTY; su log separado no es una suite ejecutada ni se consintió instalar/limpiar las dependencias compartidas.

Exit 1: 16 de 17 pasos ejecutados; seis fallos y ledger sin medir. Log externo `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_12c382a96843/verify-62787ff61.log`. Versiones usadas: TypeScript 5.9.3, Vitest 4.1.12, Next 16.4.6, React 19.3.1, Playwright 1.65.1. Dependencias eran junction al checkout principal; sin cambio de lock ni HEAD durante toda la corrida. Los siguientes controles con dependencias propias no sustituyen este recibo.

| Paso | Resultado y límite |
|---|---|
| harness | PASÓ: 392/0/5, 397 totales |
| lint | FALLÓ exit2: configuración react-hooks ausente para cuatro CommonJS. Director reprodujo en dos entornos con mismo lock/config; no atribuir solo a versiones compartidas. Corrección ESM posterior en cola |
| frontera RSC | PASÓ: 2121 módulos |
| tipos | FALLÓ: TS2352 en scripts/fixtures/listados-encabezados.tsx:5:521; corrección posterior e1f266716 recibida, fuera de este SHA |
| Edge Functions | PASÓ: cuatro |
| test general | FALLÓ primera suite completa: 22597 pass, 18 fail, 45 skip; 8 archivos fail/1391 pass/6 skip; 1380,87 s |
| docs/numeración/constantes/componentes/gobernanza | PASARON; 697 specs, 29 políticas; choques históricos declarados |
| migrations-applied | OMITIDO: sin credenciales; no consulta real |
| símbolos migración | PASÓ: 0 rojo/amarillo declarado |
| SQL efímero | PASÓ: 320 contratos, rollback total |
| reconstrucción esquema | FALLÓ: 0552_registro_portal_por_link.sql tras 519 migraciones, columna au.last_sign_in_at ausente |
| E2E | FALLÓ primera suite completa: 240 pass/3 fail/1 flaky/20 skip, 11,7 min |
| build | FALLÓ por resolución hermética Next fuera del root a través de junction; no acredita fallo de compilación del producto |

Los reintentos generales automáticos no añaden cobertura completa: se detuvo SOLO Vitest 62264, padre verify39704, por msg_e9e97ddf4eef; y SOLO Playwright64816, mismo padre, por msg_3e29dc0b1dd1. Identidad/comando/ascendencia comprobadas antes de taskkill /T; verify39704 siguió hasta el resumen. Se conservaron primera-suite-y-reintento-parcial.log y primera-e2e-y-reintento-parcial.log, más JSON de identidad. Avisos transitorios de taskkill en descendientes Vitest quedaron sin PIDs vivos al comprobar; no se tocaron procesos ajenos. El reintento E2E parcial no convierte 240 aprobadas en cobertura adicional de toda la suite.

## Ocho archivos y 18 causas observadas

| Archivo | Fallos | Causa y clasificación provisional |
|---|---:|---|
| lib/studio/__tests__/crm-carga-kommo.migration.test.ts | 1 | Lanzador espera2/recibe127 antes de conexión. Compatible con entorno Bash; no aislado |
| lib/studio/__tests__/solo-superadmin-crea-admin.migration.test.ts | 1 | Timeout20s escaneando fuentes; no aserción de ruta incorrecta |
| app/studio/_components/__tests__/claridad-t5c-contract.test.ts | 2 | Cuenta fueraDeTab0/esperaba1; mutante tabIndex no cambia original. Contrato estructural desalineado, comportamiento por evaluar |
| app/studio/_components/__tests__/kpi-cifra-en-tinta-contract.test.tsx | 4 | Tres timeouts20s y un mutante valueColor que no cambia el original. No confundir timeout con infracción visual |
| app/studio/(app)/cobranzas/_components/CobranzasClient.abrir.test.tsx | 2 | textContent Abrir con espacio final y cabecera no termina en columna92px esperada; no prueba fallo de navegación |
| app/studio/(app)/cobranzas/_components/CobranzasClient.bs.test.tsx | 3 | Contenedor null de Testing Library en tasa vigente/antigua/ausente; no evidencia cálculo errado |
| app/studio/(app)/cobranzas/_components/CobranzasClient.sin-tasa.test.tsx | 2 | Expectativas antiguas $20.00/$0.00 no encontradas; formato debe contrastarse con decisión vigente |
| app/studio/(app)/tracking/__tests__/ocultar-nombres-cn.test.tsx | 3 | Mock rbac-guard sin export moduleEditGate, aborta antes de evaluar privacidad. No prueba fuga; corrección posterior en cola |

E2E: tres navegadores fallan ficha-chat.spec.ts:36 por regex que exige URL inmediatamente después de frame-ancestors. Recibido `frame-ancestors 'self' https://chat.dtdcargo.com`. La aserción falla ANTES de evaluar x-frame-options; no se afirma que exista ese encabezado. Test y next.config.ts idénticos a fc36b40c5 por Git. Informe y valores enviados al Director en msg_797fddc9ff85; sin variar sitio real.

## Continuación autorizada
msg_561cd8c01377 autoriza reunir secuencialmente cabezas revisadas, preparar dependencias propias frozen dentro del worktree preservando destino compartido, y controles orientados de tipo/lint/build. No nueva suite larga sobre base roja; coordinar ventanas esquema/E2E con autores. Cola y autorizaciones recibidas en correcciones-posteriores-recibidas.txt externo; solo se dará por integrado lo comprobado por Git. Reportes0582 conserva precisión pero separadores históricos: decisión nueva punto miles/coma decimal para todo idioma, pendiente corrección vigente. Sin push/main/publicación ni .env.
