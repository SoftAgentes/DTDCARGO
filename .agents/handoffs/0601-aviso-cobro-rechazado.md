# SDD-0601 · aviso del cobro no registrado

Owner: `worker-aviso-cobro` · Rama: `codex/0601-aviso-cobro-rechazado`, ya en `main` · Registro: `codex/0601-registro-aviso-en-pantalla` · Worktree: `DTD-worktrees/0601-aviso-cobro-rechazado` · Base: `3f3749cc3` · Fecha: 2026-11-04

## OBJETIVO ORIGINAL

Sam, literal, transmitido por el Director General: «Mejorarlo antes de usar el ERP», sobre «No se pudo registrar el cobro.». Encargo: SDD y rama nuevas, que el aviso diga por qué y a quién acudir, y traer la frase exacta para pedirle OK antes de publicarla. Número tomado con el inventario.

## COMPLETADO

- **Reserva:** `sdd:next --reserve aviso-cobro-rechazado --expect 0601`. Las dos refs eran locales y no se publicaron. Las borré el 2026-11-04, con la spec ya en `main`.
- **Integración:** el Director General fusionó la [PR #368](https://github.com/SoftAgentes/DTDCARGO/pull/368); `main` quedó en `72d607094`.
- **Medición en prueba:** el motivo real llega con HTTP 400 y código `23514`, y la factura no cambia. Detalle en la spec.
- **Código:** `avisoDeCobroNoRegistrado` en `lib/studio/collections-actions.ts`, con tres avisos. Los textos están en la spec.
- **OK de Sam a los textos:** literal, «Apruebo las tres», en el chat de Director General, 2026-11-03 ~18:05Z, viendo las tres frases exactas y la excepción a ERR-01. También vio el aviso de que hoy no existe pantalla para reparar esa factura. Lo transmitió el Director General y se registra a su nombre.
- **Decisiones del Director General:** la excepción a ERR-01 queda aceptada para este aviso, declarada en la spec con su alcance. La falta de clave de idempotencia y la pantalla de reparación van abajo, en «FUERA DE ALCANCE DETECTADO».
- **Pruebas:** bloque «aviso del cobro no registrado · SDD-0601» en `collections-identify.test.ts`. El caso «error interno cualquiera» de la prueba de carrera cambia al texto nuevo, porque el cambio es justo ese; no se debilita: sigue comprobando que no se muestre el texto de la base.

## VALIDACIÓN

| Comprobación | Estado |
|---|---|
| Pruebas nuevas contra el código viejo | FALLÓ, 9 de 13, que era lo esperado. Las 4 que pasan afirman el texto de la 0497 y que un rechazo con mensaje propio no cambia |
| `collections-identify.test.ts` entero, con un worker | PASÓ, 34 de 34 |
| `scripts/__tests__/spec-migration-refs.test.ts` | PASÓ, 5 de 5 |
| ESLint de los dos `.ts` | PASÓ |
| `docs:check`, `sdd:check`, `governance:check`, `components:check` | PASÓ |
| Rechazo real en prueba, con el JWT de `accounting` | PASÓ: HTTP 400, `23514`, «La venta original requiere revisión.», factura igual y recibos de 2 a 2 |
| Sin respuesta | Leído en `postgrest-js` 2.106.1, `status: 0` y `code: ""`. No lo provoqué en prueba |
| `tsc` completo sobre `bc69344b6` | PASÓ, exit 0 |
| `pnpm verify` sobre `bc69344b6` | **FALLÓ, exit 1**, solo por el paso `test`. 16 de 17 pasos corrieron. Detalle abajo |
| CI «Calidad local sin secretos» sobre `bc69344b6` | PASÓ. Es el único check de la cabeza |
| CI sobre `5b448cfbd`, la cabeza fusionada | PASÓ, según el Director General. `tsc` y `verify` no se repitieron sobre esa cabeza: entre las dos cambian el handoff y entran 24 commits de `main` |
| El aviso de asiento de venta en pantalla | PASÓ el texto, en 9 mediciones. **A la vista en 7 y fuera de la vista en 2.** Tabla en la spec |
| «Otro rechazo» y «Sin confirmar» en pantalla | NO EJECUTADO, por decisión del Director General. Cubiertos por sus pruebas unitarias |
| `/entrar` por pantalla, hasta el portal | **FALLÓ** al llegar al portal. Detalle abajo |
| Mutantes | NO EJECUTADO |

**Detalle de `verify`,** 2026-11-04, 01:01Z a 01:58Z, con Docker `running` en 51 de 51 muestras:

- **`test`:** FALLÓ en sus dos intentos, por tiempo, con una prueba distinta cada vez, que venció los 600 s: «prueba-migraciones-produccion.sh sale con 0 FALLÓ» (`infra/ops/tests/migraciones.test.mjs`) en el primero y «las pruebas con dobles salen con 0 FALLÓ» (`scripts/__tests__/entorno-prueba-scripts.test.mjs`) en el segundo. Cada intento dio 13.561 pasadas, 1 fallida y 1 omitida. La memoria bajó hasta 1,7 GB libres. No es verde: la prueba de cada archivo sí pasó en el otro intento y aislada.
- **Esos dos archivos aislados,** mismo SHA, con un worker: PASÓ, 30 de 30 en 93,65 s y 2 de 2 en 112,25 s.
- **`migrations-applied`:** NO DISPONIBLE. Dio SKIP porque el worktree no tiene `.env.local`, y no copio secretos. `verify` lo marca como crítico sin medir.
- **`sql-tests`:** PASÓ, 251 contratos. **`schema-rebuild`:** PASÓ, 475 migraciones aplicadas y 18 solo de ledger.
- **`e2e`:** PASÓ, 227 pasadas, 2 flaky y 20 omitidas. Los flaky son `e2e/auth.spec.ts:81` y `e2e/company-photo-carousel.spec.ts:93`, ajenos a cobranzas.
- **`build`, `lint`, `typecheck`, `harness` y el resto:** PASÓ.

**Detalle de `/entrar`,** 2026-11-04, imagen de `56cb9f6d5`, cuenta sintética del portal y un solo Chromium:

- La pantalla dice «Si tienes acceso, revisa tu correo», y llega a `/correo/` un enlace nuevo, con PKCE: PASÓ.
- Abierto con clic en la vista de `/correo/`, en el mismo contexto, llega a `/portal/callback`: PASÓ.
- `/portal/callback` manda a `https://0.0.0.0:3000/portal`, y la pestaña termina en `chrome-error://chromewebdata/`: **FALLÓ**. La persona no llega al portal.
- Yendo a mano a `/portal`, con la sesión que dejó el enlace, abre con HTTP 200. Eso prueba el canje del código, no el camino de la persona.

Los registros y las capturas quedaron fuera de Git, en las notas de la sesión. La primera corrida de `/entrar` falló por un texto mal escrito en mi guion, y esa no cuenta como resultado del producto.

## COMMITS

Se leen en la rama.

## PR / BRANCH

`codex/0601-aviso-cobro-rechazado` se publicó y entró con la #368. `codex/0601-registro-aviso-en-pantalla` sale de `main` y lleva solo este registro, sin publicar. Orden del Director General, literal: «Prepara el commit en una rama nueva desde `origin/main`, con el resultado, sin publicar.»

## PENDIENTES DE ESTA TAREA

- Publicar este registro y abrir su PR: cuando avise el Director General. Una PR de documentos gasta cola de la tanda A.
- El claim `worker-aviso-cobro` queda liberado. Antes de tocar la rama: `claim --owner worker-aviso-cobro` y `guard`. El worktree se conserva, por orden del Director General.

## FUERA DE ALCANCE DETECTADO

- **El aviso fuera de la vista a 360x640:** decisión del Director General, con sus palabras en la spec. Él se lo lleva a Sam, con la recomendación de corregirlo después de la tanda A. No lo toqué.
- **`/portal/callback` manda a `https://0.0.0.0:3000`:** arma el destino con `new URL(request.url).origin`, en `app/portal/(auth)/callback/route.ts`, y el contenedor tiene `HOSTNAME=0.0.0.0`. No es de esta tarea. El Director General, literal: «Lo medí en producción y da lo mismo: `https://0.0.0.0:3000/entrar?...`, así que se lo paso a otra sesión con el resto de los sitios afectados.» No lo toqué.

- **Clave de idempotencia en `register_collection_receipt`:** no conformidad heredada con ERR-01, por decisión del Director General. Es migración aparte; el aviso solo lo mitiga, pidiendo revisar antes de reintentar.
- **Pantalla para reparar una venta inválida:** no encontré ninguna, así que el administrador que reciba el aviso podría no poder arreglarla sin ayuda técnica. Sam lo vio al aprobar.
- El resto está en la sección «Fuera de alcance» de la spec.

## IMPACTO DOCUMENTAL Y CONOCIMIENTO

Spec 0601 e índice de specs. Graphify, Archify y Obsidian: NO EJECUTADOS, los publica el Director desde main.

## HANDOFF AL DIRECTOR

Los textos para el OK y el estado van en el mensaje de cierre.
