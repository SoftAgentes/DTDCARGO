# SDD-0688 · Continuidad del foco en la confirmación de ciudades

Task `task_09ebfb9bd207`, base `3e6519a01f889a5986cabfefc2cfdcf8d0cadabd`. Adenda focal al diagnóstico documental `a7cb55ece90add6705c0a85f15c6a4af83ac3550`, leído mediante git show; producto y test comparados con `4fabbba3`, sin delta entre esas bases para ambos archivos.

Allowlist: `app/studio/(app)/admin/_components/calculator/CityDrawer.tsx`, su test existente `__tests__/CityDrawer.test.tsx`, esta adenda y `.agents/handoffs/task_09ebfb9bd207.md`. No cambia estilos, gap, componentes compartidos, catálogo ni scanner.

## Criterio y propuesta local

Aplican A11Y-01 (teclado, continuidad, anuncio y foco de error), ERR-01 (aviso persistente y reintento sin duplicación) y BTN-01 (botones nativos con Enter). Eliminar abre una decisión segura con foco en No; No restaura Eliminar sin llamar servicios; el error de eliminación utiliza `enfocarAviso` sobre el alert real. La finalización depende del estado pendiente para cubrir errores repetidos; la instancia cerrada ignora respuestas tardías. Guardado y creación conservan su mecanismo existente.

## Evidencia anterior consultada

JSON originales en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_a1b3c301ae73/`: `results.json`, `actions.json` y `focus-control.json`. El diagnóstico acredita BODY al abrir y después de No/error; el control explícito acredita Eliminar. Es evidencia histórica, no una ejecución del candidato.

## Validación local

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_09ebfb9bd207/`. `locks.json` y `manifest.json` comprueban coincidencia de lock Git, proveedor `rebrand-qa-gate-reparado` e instalación (SHA-256 `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`), versiones y fuentes. Sin instalación ni credenciales; enlaces locales de dependencias existentes. La creación inicial de enlaces simbólicos falló por privilegios; se usaron junctions de directorios, sin elevar permisos.

Rojo/base: `base.config.mjs` sustituye solo CityDrawer por el fuente de `3e6519a0`, sin tocar producto; el mismo archivo de prueba obtiene 7 fallos y 12 aprobados. Verde/candidato: `candidato-final.log`, 20/20. CiudadesPanel y DrawerShell reales; promesas controladas y acciones ficticias. Cubre No/Tab/Escape, error idéntico y reintento sin duplicación, cierre/reapertura antes de respuesta tardía tanto error como éxito, eliminación exitosa, guardado y creación con reintento. Alternar eliminar/guardar se prueba en ambos órdenes, con mensajes distintos y foco en el aviso de la última operación. Se simula offsetParent en jsdom, que no calcula layout; la primera corrida sin esa simulación falló en el Tab del trap y se conserva.

`browser-results.json` y `browser-actions.json`: Chromium de Orca, componentes y CSS reales en host ficticio, a 320 y 1280 × 900. Base: BODY al abrir, No y error; candidato: No al abrir, Eliminar al cancelar, alert en cada error idéntico y Tab posterior en Eliminar. Tab tras No llega a Cancelar. Escape desmonta sin otra acción. Cada intento invoca una sola eliminación ficticia; Enter adicional durante espera no duplica. `build.mjs` contiene los dobles y la sustitución base. El primer intento del banco falló por codificación del nombre de un botón; se conserva separado y no cuenta como aceptación.

Lint focal PASÓ; gobernanza canónica PASÓ (29 políticas), componentes PASÓ, docs PASÓ (697 specs), numbering PASÓ con colisiones históricas reconocidas. La validación del plugin derivado FALLÓ por registro desactualizado; no se regenera ni se promueve autoridad. Tipos PASÓ: `tsc --noEmit --incremental false`, exit 0. Primera corrida detectó opciones `exact` inválidas en las nuevas consultas de pruebas; se retiraron, conservando coincidencia exacta predeterminada del nombre. Resultado definitivo y cierre físico en el handoff/recibo externo.

F9: `f9.json` compara scanner real sobre base y candidato: las 12 firmas de CityDrawer son idénticas. Delta cero, sin altas, bajas ni créditos. Global conserva 86 firmas residuales (88 ocurrencias), cero créditos y dos obligaciones pendientes; no equivale a gate F9 global verde. Scanner, catálogo y baseline no cambian.

Turno recibido del verificador mediante `msg_5c8bba5d3cae`, comprobado contra su cierre externo. Banco terminado y tab cerrado con `closed:true`; servidor propio detenido. El recibo externo `cierre.json` registra ausencia de procesos/listeners y relevo a Rutas. No se ejecuta verify integral del candidato: el encargo pide comprobaciones proporcionales y el gate global de la base conserva fallos ajenos. No se acredita navegación autenticada de Administración, persistencia, lector de pantalla físico ni hardware móvil; no hay DB real, push, PR o despliegue. No se declara cierre global de SDD.
