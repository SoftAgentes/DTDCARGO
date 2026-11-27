# Reflujo de Cliente · SDD-0688

## OBJETIVO ORIGINAL
Leer el nombre completo y operar la ficha a 320 px sin desplazamiento horizontal causado por Cliente. Base exacta `06ea9ff8ffa97b1c2ca349c389f35a67fa860ac4`, título aprobado conservado.

Owner `codex-2a55983d`, sesión `2a55983d-436d-4a8d-88b7-76130dcda5aa`; worktree `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/f9-cotizador-campo-cliente-0688`; rama `SoftAgentes/f9-cotizador-campo-cliente-0688`. Guard y claim previos. Permiso: ajuste local, banco offline con proveedor del mismo lock, commit local; integración y publicación corresponden a Dirección.

## COMPLETADO
`Field` recibe una opción local `wrap`, usada exclusivamente por Cliente; su valor consume `overflowWrap: anywhere`. Conserva contrato string, dato, selección, tipografía, título, cuadrícula y demás consumidores. Allowlist: página de detalle, spec 0688 y este handoff.

## VALIDACIÓN
Expediente externo `C:/Users/AKX generator/AppData/Local/DTD-rebrand-evidencia/task_b53d388fe27e`: build.mjs, css.mjs, entry.tsx, medir.mjs, base.html, banco.html, inputs.json, mediciones.json, f9.json y capturas. Página y layouts reales compilados con esbuild, CSS PostCSS y fuentes locales; auth, consultas y acciones ficticias; CSP sin conexiones y red bloqueada. Mismo lock verificado por hash. Preflight sin procesos verify/Vitest/build detectados, memoria libre aproximadamente 6 GB. Banco cerrado, perfil y extensión eliminados por finally; sin servidor abierto.

- PASÓ: 60 montajes Chromium, base/candidato, nombres normal, largo con espacios y 100 caracteres sin espacios; 320/390/640/1280, draft/rejected. En 320 también zoom nativo 200 % mediante chrome.tabs.setZoom y comprobación de innerWidth=320 (viewport físico 640). No es emulación por transform.
- PASÓ: selección exacta en 60/60, texto de las 12 celdas idéntico por pareja, coordenadas de rangos guardadas, sin solapes de valores, filas alineadas. En candidato 0 rangos fuera de cuadrícula y 0 documentos desbordados; base tiene 8 de cada uno. Las coordenadas y estilos de vecinos con nombre normal son idénticos. Con nombre largo cambian anchos/alturas por reflujo esperado, sin alterar textos, importes, unidades o fechas.
- Testigo causal 320 sin zoom, ambos estados: base 799 → permitir partición 320 → normal 799 → restaurar 799; candidato 320 → normal 799 → restaurar 320. Largo sin espacios: documento base 799 a 320/390/640, candidato 320/390/640. A1280 documento 1280 en ambos; columnas base 629,515625/290,484375 y candidato 460/460, conservando dos columnas y gap14. A320 candidato columnas82/82.
- PASÓ: Migas enfocado tras Shift+Tab/Tab, outline solid, Tab siguiente Editar (draft) o WhatsApp (rejected), igualdad entre versiones. No se ejecutan envíos reales.
- PASÓ: compilación base/candidato, ESLint de la página, sdd:check (colisiones históricas informadas), docs:check, governance:check y components:check.
- Pruebas Cotizador: primera corrida informa 13 archivos y 81 tests aprobados; envoltorio PowerShell devuelve1 con advertencia Vite. Corrida confirmatoria con captura directa del proceso: exit0, 13 archivos y81 tests aprobados (cotizador-tests-confirmado.log).
- F9: scanner canónico actual, 28 ocurrencias focales antes y después, mismas firmas con multiplicidad; cambian anclas/owner por el cambio TSX. Conciliación actual: 88 firmas residuales, 0 créditos activos y dos obligaciones pendientes. Sin edición de autoridad, catálogo ni baseline; overflowWrap no genera firma F9. Archivo bruto incluye autoridad y deltas oficiales existentes, no atribuibles todos a esta tarea.
- NO EJECUTADO: pnpm verify integral, delegado expresamente a Dirección por el encargo; compilación offline no equivale a build Next ni aceptación integral.

Gobernanza focal R1: cumplimiento A11Y-01 v1.1 (reflujo/selección/foco medidos) y VIS-01 v1.1 (jerarquía preservada); privacidad, negocio y migraciones no aplican al diff. El validador del plugin reporta policy-registry desactualizado; la cápsula normativa del repo sí pasa. No se cambia plugin.

Límites: Chromium automatizado, densidad compacta heredada del banco, dos estados; no dispositivo físico, lector de pantalla, otros motores/densidades/temas, SSR Next, autenticación/navegación real, otros estados ni cobertura integral de Cotizador. Los rangos medidos son los valores de las celdas y elementos de cabecera/vecinos; no todas las etiquetas del documento.

## COMMITS
Commit selectivo local de producto, adenda y handoff; SHA consultable en HEAD tras cierre. Sin push de producto.

## PR / BRANCH
Sin PR. Rama propia indicada arriba.

## PENDIENTES DE ESTA TAREA
Revisión, verificación integral, integración y publicación por Dirección. SDD global sigue abierta. Vitest confirmado con exit0.

## FUERA DE ALCANCE DETECTADO
dtd-cerebro pull --ff-only rechazado por divergencia; no se altera historia ajena. Plugin governance con registro desactualizado.

## HANDOFF AL DIRECTOR
Revisar el diff de tres rutas y los JSON externos, especialmente geometría interna de escritorio y zoom nativo. Impacto documental: adenda en spec, este handoff; sin nuevas reglas ni autoridad F9.
