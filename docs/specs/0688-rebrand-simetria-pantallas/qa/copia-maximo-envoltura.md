# SDD-0688 · Omisión exclusiva del máximo de CopiaActual

Fecha: 2026-11-27. Tarea: task_25009250cdb8. Base: `8271c98644baf1bab32f0dc10113d14d7220a433`, producto app/lib idéntico a `d4057e58e3a8cade0e73313f7644ae4e6781be51` (diff Git vacío).

## Contrato y resultado

Allowlist exacta: `app/studio/_components/ui/CopiarCodigo.tsx`, esta adenda y `.agents/handoffs/task_25009250cdb8.md`. Solo se elimina `maxWidth: "100%"` de la envoltura de CopiaActual, firma `8aa301dc1c6ae69bace75271`. Se conserva literalmente `minWidth: 0`, firma `78aa9e880584357f51234838`, sin sustituciones. No se modifica spec.md, autoridad, scanner ni fixtures.

## Identidad física y compilación

Evidencia externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_25009250cdb8/identity-final.json`, scripts `identity.py` y `complete.py`, cuatro carpetas con bundle emitido, entradas y recibos. Fuente definitiva SHA256 `2b09c5e8344dc1385075013732d15d394a16d71082d066c1f0772e0c3f8307b9`; fuente base `f08058d9aeefac325a462d897a8ae176ac1b6a0e91df2520df510e93b0331e28`.

Se cotejaron las variantes sin-max de task_25edd976bc3d (Tracking/Embarques) y task_8e70e9e189ad (Factura/Clientes). El texto físico de las primeras coincide con la fuente definitiva. En las segundas, el loader aplica exactamente `code.replace(', maxWidth: "100%"','')`: inputs.json registra la fuente base leída del disco, no el texto transformado. Esa diferencia de metadatos está explicada por el loader; no es una diferencia ejecutable. En las cuatro, el ejecutable base menos esa única propiedad coincide con el ejecutable sin-max medido. El bundle sin-max está íntegro en su banco.html.

Se reemitieron los cuatro consumidores desde esta fuente definitiva con las mismas entradas/dobles, esbuild existente y lock idéntico. Todos los inputs app/lib restantes coinciden por SHA256 (182/153/149/233 por Tracking/Embarques/Factura/Clientes): incluye consumidores y ancestros compilados, layouts, estilos y navegación. No se sustituyeron ancestros por reconstrucciones. Se comparó el ejecutable completo quitando únicamente líneas de comentarios `// `; CSS idéntico byte a byte. Las diferencias completas entre bundles son comentarios de ruta entry.tsx (dos en Tracking/Embarques, tres en Clientes) y entry.tsx/dobles.ts (tres en Factura); rutas task anterior/sin-max-consumidor → task actual/consumidor. El JSON conserva cada línea exacta.

| Consumidor | SHA256 bundle candidato |
|---|---|
| tracking | `6b7702e3ebd4bb822824d45c03dd446a328fb6996a8fd497341c3f16e2c0c3da` |
| embarques | `1231f55f61dd24d05bb2606005fde9356caa22e3326c8fa21440e5a0908539e0` |
| factura | `bca57acbd11fd5984be09a9eec1492e606b31355bd7b67f5681ba028be1cb7e6` |
| clientes | `a8f97d75b8062652efb14d41ea5d7a6c1a72054502d3bdd9257d4825533833ed` |

## Antecedentes preservados y límite

Se conservan los bancos de 60 muestras y 12 controles de task_25edd976bc3d, las 36 muestras de task_8e70e9e189ad con Factura real y Clientes con cuenta autorizada en página/panel, y pares.json, por-regla.json, estrecho.json, compilados.json y dictamen.py de continuacion-0688-tanda/f9-clientes-factura-revision-56fddbf2. Se ejecutó dictamen.py sobre esos resultados: 13 pares ordinarios, cuatro pares estrechos, atribución en dos códigos y cuatro recorridos de Escape, sin nueva navegación.

En 641 px y sidebar de 280 px, omitir solo el mínimo o ambas propiedades lleva la envoltura de 50,1875 a 57,1875 px y desplaza el monto 7 px, tanto ordinario como presión. Sin-max individual conserva recepción, geometría y lectura medidas. Esta candidata conserva el mínimo por ese resultado. No acredita la eliminación del mínimo ni reabre su decisión. No se repite Chromium: identidad ejecutable/CSS comprobada; el turno pertenece a Escape. Los servicios son dobles locales, no evidencia de servicios reales ni aceptación global de accesibilidad.

## Scanner, autoridad y validación

Scanner exacto: 90 ocurrencias/88 firmas → 89/87; baja exclusiva 8aa301dc1c6ae69bace75271, cero altas. Cero créditos oficiales; dos obligaciones PENDIENTE (globalsearch.dos-anclas y carga.srOnly), intactas. El ensayo anterior era 70 cubiertas/20 pendientes en ocho archivos; no se renueva ni se reclama como saldo vigente. El catálogo de f9-lectura-revision-8a6eb6fb, digest independiente `779f9a02e93a4ba547b692ab742b0d9467a3ea9ca96ecb90d7cb882fd19bde04`, se rechaza ahora con `FUENTE_CADUCADA app/studio/_components/ui/CopiarCodigo.tsx`.

PASÓ: 14/14 pruebas CopiarCodigo, ESLint focal, tipos focales estrictos, docs:check, governance:check, components:check, sdd:check y diff --check. TypeScript instalado exige --ignoreConfig al pasar archivos explícitos: primer intento TS5112, corregido; no se cambió configuración. Recibos y comandos reproducibles en check.mjs/checks.json, que registra el SHA de cada corrida. Dependencias existentes mediante junction local temporal, sin instalación. No se ejecutaron verify global, DB, navegador, servicios reales, PR, push ni publicación, conforme al encargo.

Gobernanza: Studio, riesgo R1; VIS-01 v1.1 cumplimiento focal por identidad de composición medida; CMP-01 v1.1 cumplimiento al conservar estado proposed y consumidores existentes; sin promoción ni nuevos consumidores. No se afirma cierre global de F9 ni SDD-0688.
