# Recorrido local de Contabilidad a Gastos

## OBJETIVO ORIGINAL

Verificar en Chromium el recorrido desde Contabilidad por «Por contabilizar» hasta el gasto de destino y la descarga CSV. Rama `contabilidad-gastos-revision`, producto probado `982efd8104aad558979a735038e54dae64272a63` y fuente del esquema `884b55288534cfc45f7fbaeafab848bc19821bff`.

## COMPLETADO

- PostgreSQL 17.12 reconstruyó el esquema versionado con 540 migraciones y 18 exclusiones canónicas de solo ledger. El fixture tiene dos tenants ficticios, una identidad con rol `accounting` en cada uno, gastos de ambos alcances y asientos de control.
- PostgREST 14.17 devolvió por HTTP los seis gastos y dos asientos de A, y el único gasto de B con cero asientos. Ambas lecturas fueron sobre las relaciones completas desde el rol `authenticated`, con filtrado por las políticas de PostgreSQL. Un JWT con firma incorrecta obtuvo HTTP `401`.
- Chromium 159.0.8154.6 abrió la ruta normal de Contabilidad con Next dev, usó la pestaña «Por contabilizar» y descargó dos CSV. A vio cuatro pendientes y B uno. Las filas de cada CSV coincidieron por código, fecha, moneda y motivo con lo observado en la pantalla de su tenant.

| Alcance y gasto ficticio | Marca UTC del gasto | Destino que abrió el clic | Fila con el mismo prefijo excluida por mes |
|---|---|---|---|
| `external` · `EXP-2026-4101` | `2026-12-01T03:59:59.999999Z` | `month=2026-11&scope=external` | `EXP-2026-41010` |
| `shipment` · `EXP-2026-4201` | `2026-12-01T04:00:00.000000Z` | `month=2026-12&scope=shipment` | `EXP-2026-42010` |

El doble de Auth respondió solo a `GET /auth/v1/user` para las sesiones ficticias instaladas en Chromium. La firma JWT, las peticiones REST, las consultas y las políticas RLS se ejecutaron en PostgREST y PostgreSQL nativos. La reconstrucción usó los stubs canónicos de plataforma.

## PROCEDIMIENTO REPRODUCIBLE

El runner vive en [`scripts/qa/contabilidad-gastos/`](../../scripts/qa/contabilidad-gastos/). Requiere Python, una distribución nativa de PostgreSQL 17 para Windows con `pgcrypto` y `uuid-ossp`, PostgREST 14.17, dependencias de este worktree y Chromium instalado para Playwright. Ejecutar desde la raíz de un worktree sin archivos de entorno adicionales, con el turno local de navegador disponible. Las variables apuntan a la raíz de la distribución de PostgreSQL y al ejecutable de PostgREST, respectivamente.

```powershell
python -u scripts/qa/contabilidad-gastos/run.py --pg-root $pgRoot --postgrest-bin $postgrestBin --studio dev
```

El runner crea el clúster y los puertos en loopback, genera credenciales desechables y fija rollback al terminar cada transacción REST. Chromium bloquea orígenes ajenos al laboratorio. Los resultados quedan bajo `outputs/gastos-contabilidad-local/` y los procesos y el clúster se retiran al finalizar.

## VALIDACIÓN

- La evidencia local de ese corte quedó en `outputs/gastos-contabilidad-local/corrida-i5chvk03/`, con `resultado.json`, `por-contabilizar-a.png`, `A.csv` y `B.csv`. El JSON tiene SHA-256 `24ce7c3cf059022fc9f2f3317e3a9f2b765db666a4f4c0e534f7092b014d9f59`. El procedimiento genera estos archivos ignorados por Git en una nueva carpeta de corrida.
- Se comprobó el cierre del stack y la ausencia de su clúster temporal. El diff se limita al arnés, la semilla y este handoff.
- Los reintentos corrigieron la lectura de salida de Windows, el requisito de extensiones nativas, el perfil exigido por la FK, el valor actual del enum de embarques y la espera de hidratación antes del clic. La última corrida terminó con código de salida 0.

## COMMITS

Commit local del procedimiento, la semilla y las aserciones de navegador. El producto probado queda identificado en el resultado JSON.

## PR / BRANCH

`contabilidad-gastos-revision`, entrega local.

## PENDIENTES DE ESTA TAREA

El recorrido solicitado quedó comprobado con la autenticación ficticia descrita. Inicio de sesión y renovación contra Supabase Auth quedan fuera de esta evidencia.

## FUERA DE ALCANCE DETECTADO

El fixture no siembra las cuentas de control de clientes y proveedores. En la captura, ambas muestran «Cuenta no encontrada»; la aceptación se centra en los gastos, sus enlaces y el CSV.

## HANDOFF AL DIRECTOR

Usar el resultado JSON y los dos CSV como evidencia del recorrido local. El procedimiento reconstruye la base desde la referencia indicada y vuelve a ejecutar la prueba con identidades ficticias.

## Adenda de integridad de gastos

Este corte aplica la [adenda propuesta de SDD-0557](../../docs/specs/0557-reportes-contables-una-cifra/spec.md#adenda-propuesta--gastos-diarios-en-por-contabilizar). El gasto activo con cabecera asentada permanece en pendientes si las líneas están vacías, son insuficientes o inválidas, están descuadradas o quedaron sin verificar. El hallazgo inverso de gasto anulado y el criterio de las otras familias conservan su comportamiento.

- **PASÓ** la suite focal, 226 casos en cinco archivos. Incluye cabecera sin líneas, una línea, descuadre, cuentas inválidas y lectura duplicada o truncada, además de alcance, mes de Caracas, CSV, conciliación y reversos. En catorce casos de concurrencia, el doble conserva las líneas antiguas y cambia las cabeceras o el gasto entre lecturas, o entrega un error de revalidación. El resultado del cruce y su CSV marcan el gasto sin verificar.
- **PASÓ** ESLint y tipos focales, la comprobación de sintaxis de ambos scripts, `pnpm docs:check` y `git diff --check`.
- La revisión de concurrencia conserva el gasto como «Líneas del asiento sin verificar» si, después de leer líneas y cuentas, no confirma su versión y la misma cabecera viva. La FK y el índice parcial de 0132 permiten releer ambos juntos por página, ID y tenant. La lectura de líneas y cuentas sigue paginada y se hace en solicitudes previas. La comparación detecta los cambios observados hasta la relectura de cada par, incluidos los cambios en la cuenta imputada, el monto funcional en USD y el método aunque `updated_at` permanezca igual.
- **PASÓ** el recorrido serial con Next dev y Chromium 159.0.8154.6 sobre el commit `a416f9ad39503587cc9387c5b8d3efe2efa1dd95`. A vio cinco pendientes y B uno. La fila ficticia `EXP-2026-4105` se observó en pantalla y en el CSV de A con «Asiento sin líneas». Su cabecera `A-2026-9003` se leyó por HTTP como asentada y sin líneas. El control sano `EXP-2026-4103` quedó fuera de ambos. Los dos enlaces y sus exclusiones por mes de Caracas se volvieron a comprobar.
- **PASÓ** HTTP y RLS con PostgreSQL 17.12 y PostgREST 14.17, sobre el esquema de la base indicada (540 migraciones reproducidas y 18 excepciones de solo ledger). A leyó siete gastos, tres cabeceras y cuatro líneas. B leyó su único gasto y cero cabeceras o líneas. El JWT con firma ajena obtuvo HTTP 401. El recorrido registró seis páginas de revalidación conjunta con HTTP 200. El doble se limita a `GET /auth/v1/user`. La secuencia de reposteo concurrente se probó con el doble de transporte de la suite focal.
- **PASÓ** el cierre del laboratorio. El runner salió con código 0 y se comprobó que no quedaran sus procesos, puertos en escucha ni clústeres temporales.
- La corrida produjo `resultado.json`, `chromium.json`, `por-contabilizar-a.png`, `A.csv` y `B.csv` en `outputs/gastos-contabilidad-local/corrida-eclno13v/`. El SHA-256 de `resultado.json` es `7d7b907ce54875d0703e8e3e22a704c5cf4f78468c335a8362b5cf03515fc2a8`. El SHA-256 de `A.csv` es `f70ca442b1420ee9a7fd7c025dce3ceb78b8aa50ad90404a426ad88a5bd0add0`. El procedimiento anterior reconstruye estos artefactos, ignorados por Git.
- **NO EJECUTADO** el `pnpm verify` canónico en ese turno. La entrega quedó en la rama local y la adenda siguió pendiente de aprobación.

## Ajuste del transporte del arnés

- **FALLÓ** el `pnpm verify` posterior sobre `c452e81b965379f22be02d44cf8cbe3e95b65cf3`. Pasaron 13 etapas, falló `env-example-contract` en los dos intentos de Vitest por las variables `GASTOS_LAB_*` del arnés y se omitieron tres etapas de base de datos. Los logs están en la carpeta local de evidencia `gastos-c452e81b9-20261212-203811`, fuera del worktree.
- Python envía los orígenes HTTP de loopback, el directorio, la cookie y las sesiones sintéticas por el stdin del proceso Node. El navegador valida el JSON y los orígenes antes de abrir Chromium. El runner oculta los valores de la entrada en la salida capturada del navegador. Next conserva la configuración efímera necesaria para hablar con el gateway local.
- **PASÓ** `env-example-contract` focal, ESLint del navegador, sintaxis de JavaScript y Python, `docs:check` y `git diff --check`. Una prueba ligera en Windows verificó lectura del pipe, protección del diagnóstico de error y rechazo de JSON inválido, de un origen externo y de ausencia de sesiones antes de abrir Chromium.
- **PASÓ** el recorrido autenticado sobre `c6fd920e178d5062d38c387b05ea7355ec3f94eb` con PostgreSQL 17.12, PostgREST 14.17, Next dev y Chromium 159.0.8154.6. Chromium abrió los dos alcances y descargó ambos CSV. A vio cinco pendientes, B vio uno y el gasto ficticio `EXP-2026-4105` conservó «Asiento sin líneas». PostgreSQL aplicó RLS y PostgREST rechazó el JWT con firma ajena. El doble cubrió solo `GET /auth/v1/user`.
- El proceso Node observado en Windows llevaba únicamente el ejecutable y el script en su línea de comandos. El log de la corrida pasó la búsqueda de nombres antiguos, JWT, campos de sesión y valores de origen o directorio usados en la entrada. La corrida terminó con código 0 y quedaron cero procesos, puertos del laboratorio y clústeres temporales.
- El recibo reproducible está en `outputs/gastos-contabilidad-local/corrida-w8tubjr7/resultado.json`, con SHA-256 `ca52bce27cab37e732f6a2a016b5d21b881000197a270024aae02617022eb58c`. Su carpeta también conserva los dos CSV y la captura. El log, la comprobación de argumentos y el cierre están en la carpeta local `stdin-c6fd920e1-20261212-212739`, fuera del worktree. El `pnpm verify` completo corresponde a la cabeza anterior.
