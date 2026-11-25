# OBJETIVO ORIGINAL

Separar el cotejo histórico opcional de la prueba descubierta automáticamente, sin depender del perfil de Windows, variables F9, capturas externas ni ancestros Git. Alcance solo QA/docs. Preparar ahora y ejecutar focales después de Bitácora ctx_4d665503f1c6 sujeto a reserva de verify.

# COMPLETADO

Hijo calendario-qa-portable-0688 desde 0f5f3a6176b787ee0d474db889fbe6c217fc5f6d, rama SoftAgentes/calendario-qa-portable-0688, sesión 40041309-8777-46b0-864c-0e6aa41f737f, owner codex-f9-portable-40041309.

El banco histórico de task_c702259d2053 se conserva como scripts/qa/calendario-radios-historico.mjs, con su atribución y cuatro controles aceptados; exige --evidencia con ruta explícita y queda fuera del descubrimiento scripts/tests/*.node.mjs. Recibos/capturas/hashes originales externos permanecen intactos; no se repite el replay histórico costoso.

La entrada automática scripts/tests/calendario-radios-esm.node.mjs construye datos DOM y PNG RGBA mínimos con fs/zlib, sin capturas ajenas. Invoca los ejecutables reales. Seis controles: generación sintética sin Git, paridad de 12 pares, negativo DOM, negativo de un píxel PNG, radios erróneos en ambas versiones y limpieza ante fallo deliberado. No skips. No crea temporales durante la importación del archivo; cada banco tiene finally con borrado limitado a su directorio propio, y verifica su eliminación.

El generador real añade --synthetic-base: transforma únicamente los siete tokens de radio de las fuentes actuales a literales de una base hipotética y declara synthetic-literal-radii/current-working-tree. No ejecuta git en ese modo. El modo histórico mantiene su comportamiento y atribución originales. La comparación real conserva sus algoritmos y formatos. No cambia producto ni configuración/exclusiones de lint.

# VALIDACIÓN

PASÓ tras cesión física de Bitácora msg_b99092ee016e: entrada seleccionada por discoverHarnessTests() real, descubierta exactamente una vez. Dos procesos separados con entorno sin LOCALAPPDATA/F9 y con LOCALAPPDATA vacío respectivamente: cada uno 6/6, exit 0 sin skips. El test elimina F9 del entorno de sus CLI y limita PATH al directorio de Node, sin git disponible. No se inició navegador, servidor ni replay histórico.

TEMP/TMP dedicados quedaron vacíos tras ambos procesos y se eliminó el directorio del controlador. Caso de fallo deliberado también verificó limpieza. Solo dependencias normales instaladas del repo; en este hijo se vinculó node_modules por junction a las dependencias existentes del árbol canónico, sin modificar Git ni hacer instalación. El banco no contiene rutas personales ni exige F9 para encontrar dependencias.

ESLint 9.39.5 con config real del hijo sobre tres entradas reales QA: cero errores/warnings, sourceType module y plugin react-hooks resuelto, sin exclusiones/overrides. Producto, comparador, configuración global, baseline y recibos previos sin diff respecto a 0f5f3a617.

Recibo versionado nuevo con rutas relativas: docs/specs/0688-rebrand-simetria-pantallas/calendario-qa-portable-recibo.json. Logs y recibos externos originales con hashes: directorio 0688-calendario-portable-0f5f3a617 bajo la raíz local de evidencia usada por Dirección. No se reescribe ningún histórico.

# COMMITS

Commit de cierre de esta rama; SHA exacto en worker_done.

# PR / BRANCH

SoftAgentes/calendario-qa-portable-0688. Sin push, merge ni publicación.

# PENDIENTES DE ESTA TAREA

Revisión e integración por Dirección. Focales cerrados físicamente, sin Node propios restantes; cesión efectiva a verify ctx_c16a09948c84 por msg_8f80bc7a00b0, con copia a Dirección msg_b800773dee3d. No se ejecutan más cargas después del relevo.

# FUERA DE ALCANCE DETECTADO

Aceptación visual y de ESM conservada; composición completa del gate F9 se revisa aparte. No verify general ni cambios de fuente visual.

# HANDOFF AL DIRECTOR

Allowlist exacta:

- scripts/tests/calendario-radios-esm.node.mjs (banco portable descubierto)
- scripts/qa/calendario-radios-historico.mjs (cotejo previo opt-in)
- scripts/qa/calendario-radios-fixture.mjs (modo sintético adicional)
- docs/specs/0688-rebrand-simetria-pantallas/higiene-f9.md
- docs/specs/0688-rebrand-simetria-pantallas/spec.md (apéndice de tarea)
- docs/specs/0688-rebrand-simetria-pantallas/calendario-qa-portable-recibo.json (nuevo)
- .agents/handoffs/task_ef82bc19cdc6.md

El comparador, fuente visual, inventarios, recibos versionados previos y configuración global quedan intactos.
