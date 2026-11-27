# SDD-0688 · Márgenes de mensajes en Proveedores y Carga

Tarea task_25b16cf1e5e4, base 2031b5e0d593c8d945a9278cbe81d515667610e3, 2026-11-27.

Allowlist exacta: `app/studio/(app)/proveedores/_components/SupplierDrawer.tsx`, `app/studio/(app)/tracking/[id]/_components/CargaDelEmbarque.module.css`, esta adenda y `.agents/handoffs/task_25b16cf1e5e4.md`.

Se retiran únicamente `44879ac7fc70188b41851ad9` (margin:0 inline del ul Campos por corregir) y `8f8926d72a5356598cc27b4c` (margin:0 de .razonAccion). La otra lista y flex-basis permanecen. La regla universal de Tailwind preflight compilada declara margin:0; al faltar cada declaración local, sigue siendo el origen efectivo del margen cero. La clase compartida de nota aporta fuente y color, no margen.

## Comparación causal

Banco externo reutilizado de task_10150205860e, orientado por task_da54650758a4/checklist.md; componentes actuales reales y dobles locales de acciones, sin conexión de negocio (CSP connect-src none). Compilaciones independientes base/proveedor/carga/ambas por esbuild y PostCSS con @tailwindcss/postcss 4.3.5 y postcss 8.5.23, del proveedor con idéntico pnpm-lock.yaml. Manifiestos incluyen hashes de fuentes, lock, HTML, CSS y JS. El primer intento externo no resolvía PostCSS por ruta absoluta sin main: se corrigió usando dist/index.js, sin instalación.

48 observaciones: cuatro variantes × dos anchos reales (320/1280) × seis estados: proveedor con dos errores; proveedor después de editar; Corregir antes de revisión; Corregir mientras revisión pendiente; Corregir con previa sin motivo; Partir sin completar. Comparación exacta de datos registrados: cero diferencias. Geometría, texto completo, márgenes, flex-basis, foco, referencias aria-describedby, scroll de objetivos y contenedores, y ancho documental están en mediciones.json. Los snapshots AX conservan nombres y descripciones efectivas. Las acciones de apertura y cambios se invocan con DOM local; no se afirma una secuencia completa de teclado humano ni llegada a Next/DB.

Proveedor: se obtienen dos errores mediante submit real y doble de transporte, con referencias ssd-name-error y ssd-city-error. Editar conserva los dos errores: el contrato original los limpia al iniciar el siguiente envío, y un éxito confirmado cierra el drawer. Las suites de transporte/borrador validan este comportamiento. El foco posterior a editar permanece en ssd-name; no se introduce autofoco nuevo al resumen.

Carga: corregir-final-razon explica revisar primero; durante la espera corregir-revision-razon explica esperar, compartida por el botón final mediante aria-describedby; después de previa, corregir-final-razon pide motivo. Partir incompleto muestra partir-revision-razon con campos faltantes y partir-final-razon con revisión previa requerida. Los receptores concretos y sus rectángulos están en cada muestra. La suite carga-razones cubre las ramas adicionales del contrato.

Control externo restaurado: omisión temporal solo de margin en la regla universal CSSOM, sobre la combinación compilada. Reaparece margen UA 14px arriba/abajo del ul y 12px de los párrafos. La restauración devuelve cero. CSSOM se usa solo como control negativo del origen, nunca para simular candidatos. No se encontró una variante alcanzada del producto con preflight donde se necesite el reset local. La ausencia de preflight es control contrafactual, no una variante soportada acreditada.

## Scanner y validaciones

Ensayo fijo antes: 70 cubiertas, 26 pendientes, dos PASO; después: 70 cubiertas, 24 pendientes, dos PASO, mismo digest da55e4259a1a2925326363e16a07713962aff62a3452bd155f7eb8eebc2390d1. El validador no rechazó por caducidad: las bajas no invalidaron este modelo. No se renueva ni edita autoridad. Oficial antes 0/96, después 0/94, ambas obligaciones pendientes. No son dos créditos nuevos.

Evidencia: %LOCALAPPDATA%/DTD-rebrand-evidencia/task_25b16cf1e5e4, builds *-manifest.json, comparacion.json, mediciones.json, control-reset.json, cascada-*.json, ax-*.json, scanner-antes/despues.json y logs. Tests de componentes base: 4 archivos/92 tests PASÓ. Suite scanner: 39 PASÓ y 1 FALLÓ en el control oficial de inventario. La aserción de la línea 16 exige cero residuales y ambas obligaciones en PASO. En la base encontró 96 residuales y dos obligaciones pendientes. Docs y componentes PASÓ; gobernanza 29 políticas vigente. Sin verify integral por alcance explícito.

Gobernanza focal: cumplimiento de preservación de relaciones/nombres A11Y-01 y errores ERR-01 en los estados observados; no se declara certificación transversal. CMP-01: no aplica componente nuevo. No se cambian permisos, datos ni comportamiento transaccional. La SDD global permanece propuesta.


Ampliación Partir: 8 muestras adicionales base/combinación a 320/1280, cliente seleccionado con el evento mousedown real del componente, tres medidas completas y previa de transporte. Paridad exacta antes y después de revisar; partir-final-razon pide el motivo y el botón final usa ese ID. Capturas base/combinación inspeccionadas a 320: texto legible y panel con scroll vertical local; no hay scroll horizontal del documento. El primer intento ampliado usó click sobre una opción que selecciona por mousedown y nombres de campos incorrectos; sus muestras llamadas partir-completo NO acreditan completar el formulario. Se conservan como diagnóstico en partir-ampliado.json y quedan sustituidas por partir-corregido.json. No se hizo click final de escritura.

Validación después del diff: 92/92 tests de componentes PASÓ, docs PASÓ, components PASÓ, governance PASÓ. Scanner 39/40: el control oficial vuelve a fallar por 94 residuales y dos obligaciones pendientes. Delta exacto comprobado por firma: dos margin eliminados, cero propiedades agregadas (delta-resumen.json). Sin alterar catálogos, baseline ni autoridad.
