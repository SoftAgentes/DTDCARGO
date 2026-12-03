# SDD-0687 §25 — Portal, PR 4 parcial

## OBJETIVO ORIGINAL

Portal «Reportar pago» en USD con conversión servidor por tasa de factura, sin romper recuperación ni contratos existentes. Base asignada `3a51d1697a48c8413fbc767fe3683c9ea3939d97`. Owner/sesión `939f8e7a-6de9-4269-98b7-948bc9d67614`; tarea `task_0ccb62eeaceb`, dispatch `ctx_1c685c163147`. Ruta de trabajo: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-cobros-4-portal`; rama `SoftAgentes/0687-cobros-4-portal`. Guard y claim comprobados. Sam autorizó rama/PR, sin merge, producción, SQL ni permisos. Integración después de PR 2 y 3, revisión previa.

## COMPLETADO

- Relectura del contexto original de factura bajo filtros existentes tenant, cliente, código y no borrada. Helper oficial calcula disponibilidad; sin saldo rechaza altas antes de Storage/RPC. Exceso en moneda original devuelve error de campo. La pantalla redirige al detalle con saldo cero o negativo.
- Recuperación existente conserva su orden: lookup exacto de reporte antes del gate de saldo/cupo; no convierte ni altera monto histórico. Prueba conjunta recupera con saldo agotado, cupo cinco y fecha ahora futura, sin nueva subida ni aviso.
- Un formulario corregido tras rechazo conocido obtiene nuevos request_id/report_id, conservando archivo. Reintento sin cambios mantiene IDs; uncertain usa exclusivamente FormData previo, sin reintento automático ni éxito inventado.
- **La entrada permanece en moneda original. No se habilitó conversión USD.** Coordinador confirmó terminar separables y dejar borrador, mensaje `msg_295a56dd215f` del 2026-12-03. No se marca §25 done.

## VALIDACIÓN

- PASÓ: instalación con lockfile congelado, sin copiar env; 307 pruebas focales iniciales (acciones, UI, comandos). Luego comandos ampliados: 256/256; página nueva: 2/2. Las pruebas usan datos sintéticos y dobles de sesión/Storage; no prueban SQL desplegado.
- PASÓ: governance:check, docs:check, sdd:check (colisiones históricas reconocidas), components:check y diff --check.
- PASÓ: `pnpm typecheck` (exit 0); corrida focal final de las cuatro suites: **312/312**.
- `node scripts/verify.mjs`: **INCOMPLETO**. Pasaron harness (396, con 5 SKIPs), lint global, frontera RSC, tipos y compilación de cuatro edge functions. Suite global detectó fallo ajeno en `lib/studio/__tests__/crm-carga-kommo.migration.test.ts:305`: `spawnSync("bash")` retorna status null porque Bash no está en PATH. Reproducción focal: FALLÓ; misma prueba con `C:/Program Files/Git/bin` añadido al PATH solo de esa corrida: PASÓ (1, otras 30 omitidas por filtro). Sin cambio de código/configuración. Se detuvo exclusivamente el árbol del verify propio, PID 37096, tras comprobar su padre 20292 con comando y log de esta tarea. No se completó suite global ni se repitió el gate entero; SQL/schema/e2e/build NO EJECUTADOS. Log local: `%TEMP%/task_0ccb62eeaceb-verify.log`. No equivale a cierre canónico verde.
- ui-check leído: sin diseño visual nuevo; se conserva estructura, tokens, labels, foco, pending y mensaje de revisión por asesor. Cambia conducta de identidad y disponibilidad. Smoke visual/zoom/móvil NO EJECUTADO, sin sesión sintética preparada.
- Gobernanza: cumplimiento FRM-01/ERR-01 en conservación y errores persistentes; no aplica migración, captura nueva de datos, cambio de permisos o componente nuevo. Aceptación completa USD: pendiente por contrato.

## LÍMITE COMPROBADO Y COMPATIBILIDAD

`actions.ts` recupera solo `id, proof_path` del reporte. El comando create recibe monto en moneda de factura, no USD/tasa/contexto original. `supabase/migrations/0421_payment_report_commands.sql:221-228` incluye amount en input/hash; `:255-261` rechaza mismo request con otro hash antes de devolver replay. El transporte `lib/portal/payment-report-commands.ts` exige replay verdadero para recovery-candidate y no eleva permisos. El comprobante se verifica por el flujo existente, no se reemplaza.

Prueba negativa con helper real: USD 27,40 sobre VES 1.000,00/tasa 36,5 liquida por 1.000,00; a tasa 36 produce 986,40, y con pago adicional de 0,01 produce 999,99. Recalcular cambia payload e invalida replay. Las pruebas de comandos simulan el rechazo exacto 23505/PAYMENT_REQUEST_CONFLICT y exigen ausencia de éxito/reintento automático; no son ejecución del motor SQL. Usar directamente amount del reporte obviando el USD recibido ocultaría cambios de payload; si no quedó reporte tras respuesta perdida, tampoco existe monto almacenado para recuperar. No se implementa esa sustitución.

Este es un límite del contrato actual, **no una demostración de que todo diseño sin migración sea imposible**. El diseño siguiente requiere aprobación específica antes de implementarse. Casos USD/USDT 1:1 y facturas sin tasa siguen operativos por la vía original; no se introduce una bandera cliente que autorice recuperación.

## DISEÑO PROPUESTO: PREVALIDACIÓN AUTENTICADA (SIN IMPLEMENTAR)

1. Acción prepare autenticada con cliente de sesión y principal/tenant actuales. Recibe IDs únicos de intento y payload completo (USD o alternativa original, método, fecha, nota, archivo). Lee factura bajo filtros existentes y helper oficial; valida fecha Caracas, comprobante y saldo. Calcula una sola vez monto original y hash criptográfico de bytes de archivo. No ejecuta create ni confirma reporte.
2. Devuelve al cliente un sobre verificable que liga versión del protocolo, actor/tenant/cliente/factura, request/report IDs, moneda de entrada y original, USD escrito, total/paid/tasa leídos, monto original exacto, método/fecha/nota normalizados, digest y tipo del comprobante, vencimiento y clave identificada. Firmar evita confiar en valores editables del navegador. El cliente conserva sobre y archivo **antes** de habilitar envío. No guardar PII/archivo en localStorage por defecto.
3. Acción submit verifica firma, versión, pertenencia a sesión/tenant y payload completo, incluido digest real del archivo. Nuevas altas revalidan disponibilidad/estado: si cambió contexto, devuelve conflicto sin reconvertir silenciosamente ni ejecutar el comando. Recovery usa monto original firmado y mismos IDs; la RPC de sesión vuelve a autorizar y validar hash. No exigir saldo disponible/cupo nuevo a replay existente. La distinción entre nueva alta y recovery se mantiene en servidor; el cliente no la habilita.
4. Respuesta perdida de prepare: no se ejecutó create, se puede solicitar prepare otra vez; no enviar sin haber recibido y conservado sobre. Respuesta perdida de submit: conservar sobre, FormData y archivo; solo botón explícito repite esos bytes/IDs/monto. Si replay no está demostrado, no mostrar confirmación. Cambio de importe/archivo/contexto requiere resolver el intento anterior antes de otro, sin reutilizar IDs. Vencimiento del sobre debe bloquear altas nuevas, pero no inutilizar recuperación autorizada de un intento enviado; diseñar esa separación antes de programar.
5. Comprobante: conservar flujo y ruta determinista existente, digest antes de create y validación de archivo subido; no permitir que prepare suba/evolucione el objeto bajo misma identidad con otros bytes. No borrar evidencia por rechazo ni revelar rutas privadas al UI.

**Configuración:** un sobre HMAC o cifrado autenticado necesita secreto estable dedicado del servidor, rotación con claves anteriores para recuperación y coordinación entre instancias. No usar secreto efímero de proceso ni asumir que una variable existente sirve. Next Server Actions con argumentos bound podrían aportar cifrado administrado por Next, pero requieren demostrar estabilidad entre builds/instancias, autenticación, expiración y recuperación de respuesta perdida; no se afirman solución validada. Ninguna configuración secreta se modificó.

**Comparación con persistencia:** tabla de intentos guarda snapshot, digest, identidad, estados prepared/sent/resolved y vigencia; permite recuperar por sesión tras recarga o pérdida del sobre y proporciona unicidad/atomicidad del protocolo. Requiere migración, políticas/permiso y transiciones transaccionales revisadas, excluidas aquí. Guardar JSON adicional en reporte no resuelve el intervalo anterior a create. Un sobre firmado evita nueva tabla pero depende de conservarlo en cliente y de retener claves; no elimina la carrera entre preflight y RPC. La RPC actual no recibe expected balance/tasa ni token de preparación, por lo que no garantiza detección atómica de cambio entre lectura y escritura. No prometer esa garantía sin ampliar contrato SQL.

## COMMITS

Ver historial de esta rama; commit selectivo de las ocho rutas asignadas.

## PR / BRANCH

Borrador [PR #880](https://github.com/SoftAgentes/DTDCARGO/pull/880), sin habilitar USD. Rama `SoftAgentes/0687-cobros-4-portal`; no integrar como cumplimiento completo de §25. CI observado en cabeza de implementación `3c3985ba5429cbbc028a51f4bbe7736058098383`: Carril SUCCESS, Calidad local sin secretos SKIPPED por draft, ejecución 47046970355. SHA final documental se comunica al Director en worker_done.

## PENDIENTES DE ESTA TAREA

- Aprobar mecanismo de snapshot/prevalidación, su configuración o migración y matriz de recuperación antes de habilitar conversión.
- Implementar USD/fallback/residual con snapshot aprobado; probar manipulación de firma/actor/tenant/archivo/monto, cambio de saldo/tasa antes y después del envío, expiración/rotación, respuesta perdida y recarga.
- CI de cabeza exacta cuando deje de ser borrador; revisión independiente y orden PR 2 → PR 3 → PR 4; smoke sintético y aceptación completa.

## FUERA DE ALCANCE DETECTADO

La ventana no atómica lectura de saldo → create ya existía; reportar no cobra ni reduce saldo, y confirmar conserva validación SQL. Ninguna migración, datos reales, permisos, RPC, spec compartida, merge o publicación modificados.

Entorno local sin Bash en PATH rompe la prueba global del lanzador Kommo; requiere PATH con Git Bash para futura corrida canónica, sin modificar el test. Nota metodológica no sensible enviada al buzón de memoria compartida, commit `f503afd`, push confirmado; no se copió contenido privado al producto.

## HANDOFF AL DIRECTOR

Impacto documental: este handoff registra evidencia y diseño propuesto; spec compartida intacta. Revisar separables por mérito propio; el borrador conserva formulario original operativo. No presentar preparación, pruebas con dobles o draft como aceptación de conversión, integración ni publicación.
