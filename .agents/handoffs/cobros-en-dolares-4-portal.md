# SDD-0687 §25 — Portal, PR 4 parcial

## Correcciones de la ruta activa tras la revisión de #880

**OBJETIVO ORIGINAL.** Resolver el punto 4 de `%TEMP%/0687-pr880-review-base877-ctx_44544341581d.md` para el mensaje del residual y la salida tras invalidación de la preparación. Tarea `task_b390e18fbf3a`, dispatch `ctx_cbe438f52996`, owner `88040a0a-0217-4a85-80ec-fd18929f31ed`.

**COMPLETADO.** La acción de preparar muestra el mensaje de §25 para el abono que dejaría un residual redondeado a cero y pide el saldo completo. El cálculo es el del helper vigente. En el primer envío preparado, un sobre autenticado que el servidor rechaza antes de Storage/RPC por vencimiento o cambio de snapshot lleva al detalle de la factura con la acción «Volver a la factura para preparar de nuevo». El formulario conserva datos y archivo hasta salir.

**VALIDACIÓN.** PASÓ Vitest focal, 435/435 en 10 archivos, con dependencias reutilizadas del banco previo. La prueba nueva integra formulario y actions reales con dobles. Cubre residual y corrección, rechazo por expiración y cambio de tasa, y reintento idéntico tras respuesta perdida o error genérico, con el sobre, ambos IDs, archivo y campos originales. Las suites existentes también prueban replay con saldo agotado, sobre vencido y sin nueva subida. PASARON ESLint focal, governance:check, docs:check, components:check y diff --check.

PASÓ banco Next local adaptado del anterior, `%TEMP%/0687-pr880-mensajes-ctx_cbe438f52996/browser.json`. Con navegador Orca, la prueba observó el mensaje de saldo completo, corrigió el monto y verificó el enlace al detalle tras cambiar la tasa del doble. Tres POST multipart con acción Next y Flight HTTP 200, cero filas, comprobantes, RPC y fallos del doble. Pestaña, proceso y listener del banco cerrados. NO EJECUTADOS suite global, build ni verify completo en este encargo focal.

**COMMITS.** El commit que contiene este documento reúne las cuatro rutas autorizadas.

**PR / BRANCH.** [PR #880](https://github.com/SoftAgentes/DTDCARGO/pull/880), candidato local `SoftAgentes/0687-880-mensajes-preparacion` en worktree `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-880-mensajes-preparacion`, padre exacto `31465c4ce8ae062d1e6aa6aa9535996ecbc109e6`. Entrega local.

**PENDIENTES DE ESTA TAREA.** Revisión del candidato por el Director. El contrato de lectura solo acredita la ausencia de fila en ese momento. Tras cualquier envío previo, un rechazo posterior por vigencia o contexto conserva el mismo intento y no ofrece preparar de nuevo. Un error genérico tampoco acredita ausencia de reporte; resolver esa ambigüedad requeriría otro contrato.

**FUERA DE ALCANCE DETECTADO.** Las condiciones de activación del piloto y la separación entre relectura y RPC siguen sujetas al dictamen. Esta corrección aplica a la ruta activa de preparación.

**HANDOFF AL DIRECTOR.** Revisar el commit local sobre la base asignada. §25 es la regla vigente del residual y este handoff registra su aplicación y el límite de recuperación. FRM-01 y ERR-01 cubiertos en el cambio mediante conservación del borrador, error persistente y reintento exacto. Se libera el claim al cerrar el encargo.

## Contrato de la plantilla de infraestructura

Tarea `task_a88b8db503f1`, dispatch `ctx_3288b4052fe5`, sesión `3f998622-9d72-45ae-a828-6341e369870a`. Base exacta `d05a37434cc41477c88b72dc3a6425a400ff3c66`, CI manual `47055455924`. Rama de trabajo aislada `SoftAgentes/0687-880-fix-infra-env`, con entrega a la rama del PR #880.

Antes del ajuste, la corrida local de ambos contratos reprodujo el fallo de `scripts/__tests__/infra-env-example.test.ts:34`, con `PORTAL_PAYMENT_PREPARATION_ENABLED` y `PORTAL_PAYMENT_PREPARATION_KEY` como únicos faltantes. El resultado fue 1 prueba fallida y 3 aprobadas. La plantilla de infraestructura ahora incluye ambas asignaciones vacías y documenta el apagado por defecto y la clave dedicada de servidor.

Después del ajuste pasaron las 4 pruebas de `infra-env-example.test.ts` y `env-example-contract.test.ts`, además de `git diff --check`. El alcance fue la plantilla y este handoff. El Director tiene pendiente ejecutar CI manual sobre la nueva cabeza del borrador. La preparación sigue apagada por defecto y su activación queda pendiente de aprobación.

## Contrato documental de variables de entorno

Tarea `task_afd89d48c99d`, dispatch `ctx_4496ef218315`, mismo owner/rama y base `0de6059abc5633fb2b590d19e4c858dd959b84ab`. El Director reportó fallo del CI manual 47051572500 en el contrato de `.env.example` y amplió la allowlist únicamente a ese ejemplo, además del handoff ya autorizado.

Reproducción local antes del cambio: FALLÓ `scripts/__tests__/env-example-contract.test.ts`, con faltantes exactas `PORTAL_PAYMENT_PREPARATION_ENABLED` y `PORTAL_PAYMENT_PREPARATION_KEY`. Se documentaron ambas con asignaciones vacías: propósito, apagado por defecto, clave dedicada de servidor, formato, fallo cerrado si se habilita sin clave válida, límites de retención y prohibición de copiar secretos/archivos env. No se modificó el test, código, archivos de configuración efectiva, flags, entornos ni secretos.

PASÓ después: **329/329**, cuatro suites (contrato env, preparación, acciones y comandos), y diff --check. Las claves usadas por las pruebas son sintéticas; el ejemplo no contiene valores efectivos. No se repitieron tipos/build/verify global para este cambio documental. Pendiente: Director relanza CI manual en la nueva cabeza; #880 se mantiene draft/apagada, sin merge ni deploy.

## Ajuste P2 de revisión independiente

Tarea `task_27b942cbe161`, dispatch `ctx_708d5207d439`, mismo owner y rama, base revisada `ef5f488e935da45ef43b593ca9fb259436172a92`. Informe recibido: `%TEMP%/0687-pr880-independent-review.md`, CHANGES_REQUESTED por sobre cuyo monto original excedía el transporte. Alcance: ajustar preparación, verificador y pruebas en rutas ya autorizadas, sin cambiar topes, SQL, permisos, configuración ni activar el prototipo.

Se comparte `isPaymentPreparationAmount` entre firma y verificación: finito, positivo, máximo `9_999_999.99` y centavos exactos, igual al contrato monetario vigente de `validCreate` en `payment-report-commands.ts`. La acción comprueba el monto original convertido antes de firmar y devuelve error de campo sin sobre si no cumple; la función de firma también rechaza uso directo fuera del contrato. Transporte intacto.

PASÓ: **328/328** en preparación, acciones y comandos. Prueba prepare→submit sintética con tasa 1.000 y entrada USD 10.000: sobre máximo VES 9.999.999,99 llega intacto a la RPC simulada; primer centavo excedido, VES 10.000.000,00, devuelve error de campo sin sobre ni Storage/RPC, y tampoco permite submit sin preparación. Pruebas adicionales rechazan antes de firmar cero, negativo, fracción no exacta, exceso, NaN e infinito, y verifican firma válida en el máximo. Las acciones y transporte son reales con E/S simulada; no acredita SQL ni almacenamiento desplegado. PASÓ lint focal y diff --check; no se repitieron build, verify global ni tipos completos para este ajuste acotado.

Se mantiene #880 draft y apagada. Pendiente: revalidación independiente de la nueva cabeza y los gates/decisiones operativas ya documentados; este ajuste no autoriza activación ni publicación.

## Continuación: prototipo de preparación firmado (apagado)

Dispatch nuevo `ctx_d1b087c38f83`, tarea `task_e29198d633ae`, misma sesión/owner/rama. Base de continuación `86851f38e83f1ed94db54176daae1691f1fac097`. El coordinador autorizó implementar el prototipo en la misma PR #880 draft, con dos rutas adicionales exactas: `lib/portal/payment-report-preparation.ts` y su test. La activación, configuración secreta y límites operativos siguen pendientes de aprobación de Sam. Los apartados originales de abajo son evidencia del corte anterior; este addendum actualiza su estado de preparación, sin convertirlos en aceptación de despliegue.

### Implementación y evidencia

- Sobre JSON versionado, codificado base64url y autenticado con **HMAC-SHA-256** de Node, dominio fijo y comparación de MAC en tiempo constante. Algoritmo fijo, sin selección desde el token. Liga actor de sesión, tenant, cliente, factura/código, request/report IDs, moneda/tasa/total/pagado de factura, input normalizado, monto original exacto y SHA-256 de MIME+bytes del comprobante. No registra token, archivo ni metadatos privados en logs/URLs.
- `preparePaymentReportAction` usa el principal y cliente de sesión existentes, relectura con filtros originales y helper oficial. Exige que el contexto mostrado coincida con el recién leído para no reinterpretar USD como moneda original si desaparece la tasa. Prepara USD con saldo exacto; USD/USDT pasan 1:1; sin tasa y residual positivo mantienen entrada original. Valida saldo/estado/cupo antes de firmar; no sube archivo, escribe reporte ni ejecuta RPC.
- Página habilita la presentación nueva únicamente con flag explícito y clave válida. Formulario conserva contexto de entrada, archivo, IDs, payload y sobre en memoria; recibe preparación primero, bloquea cambios y exige un segundo botón explícito para enviar. Sin preparación recibida no ejecuta alta. Respuesta perdida de prepare informa que no hubo envío, no simula escritura incierta. Respuesta perdida de submit usa la recuperación existente, con el mismo sobre/FormData y sin reintento automático.
- Submit verifica firma, sesión/tenant/cliente/factura/IDs, payload y digest antes de Storage/RPC. Alta nueva exige configuración activa, preparación no expirada y snapshot actual idéntico; conserva gate de saldo y cupo. Recovery sólo omite expiración/contexto actual si el lookup exacto ya encuentra el reporte del principal; la RPC debe devolver replay comprobado, no basta el lookup. Nunca reconvierte: envía amountOriginal firmado incluso tras cambios de tasa/saldo. Legacy sin token conserva camino previo; con configuración activa no admite altas nuevas sin token. Un token presente que no se verifica nunca cae al camino legacy.
- Coherencia Next: módulo criptográfico `server-only`; cliente sólo importa el helper puro y Server Actions. `use server` sólo exporta funciones async y tipos. Se conserva el límite existente de 12 MB (`next.config.ts:310`), sobre comprobante máximo 10 MB: preparar y enviar son dos POST con el archivo, no un cambio de configuración. Sin lecturas de negocio reales ni configuración de entornos.

### Configuración propuesta, NO realizada

`PORTAL_PAYMENT_PREPARATION_ENABLED` ausente o distinto de `1`: presentación/alta legacy sin token. `PORTAL_PAYMENT_PREPARATION_KEY`: clave dedicada estable de 32 bytes, representada por 64 caracteres hex, sólo servidor. Flag activo sin clave válida falla cerrado para altas/preparación; no se degrada silenciosamente a reinterpretar USD. Ninguna variable se añadió a archivos env ni se cambió en VPS/CI/producción. Las claves presentes en pruebas son exclusivamente sintéticas.

TTL de preparación nueva: 15 minutos, comprobado en servidor. Mantener clave al apagar el flag permite recovery de reportes existentes, incluso vencidos; quitar/cambiar la única clave invalida sobres previos y falla cerrado. Prototipo de **una clave**, sin keyring/rotación: retención y futura rotación necesitan decisión y diseño antes de activar. No usar secreto efímero por proceso ni claves internas de Next. El cifrado de bound actions no se usa como contrato durable.

### Límites operativos pendientes de Sam

- Recargar/cerrar pierde archivo, sobre e identidad en memoria; se advierte al usuario. No hay localStorage, token en URL, cookie nueva ni mecanismo durable autorizado. Tras envío incierto hay que revisar reportes de la factura antes de comenzar otro; no se promete recuperación automática tras recarga.
- Relectura y RPC no son atómicas: un cambio concurrente después de la relectura no puede detectarse con garantía por este contrato SQL. El alta no cobra y confirmar conserva sus validaciones bajo locks. Aprobar ese límite o ampliar SQL en otro encargo; este prototipo no lo oculta.
- Antes del primer comando no existe registro durable del intento. Un cliente manipulado podría obtener sobres distintos con los mismos IDs antes de que exista reporte; el formulario no lo hace y la RPC serializa por request/hash y rechaza payload conflictivo una vez registrado. La firma autentica cada preparación, no aporta persistencia/unicidad de la fase prepared. Una tabla de intentos solucionaría esa fase y recarga, pero requiere migración/RLS fuera de alcance.
- Un sobre firmado no es cifrado: contiene sólo el contexto propio ya accesible al principal; tratarlo como evidencia privada en memoria, nunca copiarlo a logs, tickets o URLs. No es autorización de pago, recibo, reducción de saldo ni confirmación del asesor.
- Smoke Next real con sesión sintética y aceptación visual siguen pendientes; no activar ni quitar draft por tener pruebas unitarias aprobadas. Integración y publicación conservan sus gates separados.

### Validación de esta continuación

PASÓ: cinco suites focales **348/348** (preparación, acciones reales con dobles de sesión/Storage, formulario, comandos y página); tras ajustar el anuncio previo al envío, UI **27/27**. PASÓ `pnpm typecheck` (exit 0), frontera RSC (2160 módulos) y lint focal. Se corrigió un warning de refs durante render usando estado inicial para el contexto del formulario. Claves exclusivamente sintéticas y sin E/S externa en esos tests. Gobierno/documentos/diff: ver registro final de entrega. No se repitió suite global, build, SQL ni smoke Next real: encargo de pruebas leves, y el corte anterior ya conserva diagnóstico del gate incompleto. No se convierte SKIP del draft en CI verde.

Pruebas negativas: cambio de actor/tenant/cliente/factura/IDs, importe/método/fecha/nota/archivo, firma/cuerpo/digest/clave alterados, token malformado, clave ausente con flag activo, expiración en alta, contexto obsoleto antes de preparar o antes de enviar y saldo agotado. Recuperación tras respuesta incierta verifica sobre expirado, saldo agotado, tasa/cupo nuevos y flag apagado con clave retenida, mismos IDs/monto/archivo, una sola subida y sin repetir aviso. La respuesta perdida de prepare no ejecuta create; la recuperación no afirma «todavía no registrado» una vez enviado. Legacy sin configuración sigue pasando la matriz anterior.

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
