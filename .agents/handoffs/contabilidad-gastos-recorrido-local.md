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

- [Resultado JSON](../../outputs/gastos-contabilidad-local/corrida-i5chvk03/resultado.json) · SHA-256 `24ce7c3cf059022fc9f2f3317e3a9f2b765db666a4f4c0e534f7092b014d9f59`.
- [Captura de Por contabilizar](../../outputs/gastos-contabilidad-local/corrida-i5chvk03/por-contabilizar-a.png) · [CSV del tenant A](../../outputs/gastos-contabilidad-local/corrida-i5chvk03/A.csv) · [CSV del tenant B](../../outputs/gastos-contabilidad-local/corrida-i5chvk03/B.csv).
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

Usar el resultado JSON y los dos CSV como evidencia del recorrido local. El procedimiento reconstruye la base desde la referencia indicada y vuelve a ejecutar la misma prueba con identidades ficticias.
