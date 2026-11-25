# Proveedores: borrador FRM-01

- Owner: 638a68b2-1daa-4dfb-bc8c-5a6fb0e54266, task_3c3abf4b8a7a, ctx_ac91e8cd8432.
- Fecha: 2026-11-25; hijo `proveedores-borrador-frm01`, rama `SoftAgentes/proveedores-borrador-frm01`.
- Base `bff988492ea70fc541f924f739258e023ee240a2`; guard/claim verificados, árbol inicialmente limpio.
- SDD 0688: adopción puntual F11 en SupplierDrawer de Proveedores (no Tesorería).

## OBJETIVO ORIGINAL

Advertir antes de perder un borrador efectivo en alta/edición por Cancelar, X, Escape o fondo; conservar payload, permisos, acciones, formato y pie.

## COMPLETADO

Implementado desde evidencia del Director `0688-proveedores-borrador-director/proveedor.cjs` y `base-bff988492.json`: ocho casos (dos modos por cuatro salidas) perdían notas sin aviso. Se revisó patrón `useNominaDraftGuard` y FRM-01 v1.1. Comparación explícita del borrador normalizado de estado porque los inputs no tienen name: cliente elegido, nombre, ciudad, WeChat, contacto y notas; coincide con la normalización del payload existente. La búsqueda sola no cuenta; seleccionar cliente sí, quitar selección revierte. ConfirmDialog conserva el texto y foco seguro del patrón de Nómina; seguir editando devuelve foco al último campo después del desmontaje. Cierre explícito idempotente para éxito/descarte. Ref síncrona de envío mantiene bloqueo aun ante dos submits en el mismo ciclo; errores de acción conservan el borrador, y excepciones muestran mensaje recuperable sin exponer detalles.

Se conservan campos, payload (incluidos null y trim), ID al editar, cliente fijo en edición, acciones y permisos, tamaño sm, formulario y DrawerFooter con labels/formatos actuales. No se cambiaron DrawerShell, ConfirmDialog, hook de Nómina ni servicios.

Allowlist exacta:
- `app/studio/(app)/proveedores/_components/SupplierDrawer.tsx`
- `app/studio/(app)/proveedores/_components/SupplierDrawer.borrador.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- este handoff.

## VALIDACIÓN

Cesión efectiva de Comprobante `msg_235dfc20ca70` / `msg_19035f08cf14`. Una sola ventana ligera serial con acciones en memoria, sin navegador, servicios reales, push/PR ni verify general duplicado. Relevo posterior directo a QA color `ctx_1bd3b4bbca5a` en `msg_4266a38b33b1`, copia a Dirección `msg_93f2b37afc11`; cierre de procesos propios y memoria disponible 5938956 KiB (5,66 GiB) de 32896324 KiB visibles.

Entorno: Windows/PowerShell, Node v24.22.1, Vitest 5.1.0, TypeScript 6.0.3; dependencia canónica en lectura vía junction a `rebrand-qa-nomina-portal/node_modules`. Lock SHA256 `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`.

Recibos locales en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_3c3abf4b8a7a/`:

- PASÓ final: `node node_modules/vitest/vitest.mjs run <SupplierDrawer.borrador.test.tsx> <SupplierDrawer.parecidos.test.tsx> --maxWorkers=1 --no-file-parallelism --reporter=json --outputFile=<final.json>`, 53/53, cero omitidos, exit 0; cierre 2026-11-25T02:55:45.6767675-04:00. `final.json` y `final.log`. 52 casos nuevos más 1 vecino. Componentes reales DrawerShell/ConfirmDialog/a11y; solo acciones, borde remoto del combobox, toast y router en memoria.
- La matriz nueva cruza alta/editar × cuatro salidas: borrador y descarte, foco seguro y devolución al campo, reabrir tras descarte sin rescatar texto perdido, intacto, revertido/espacios normalizados, pendiente/doble submit y éxito una sola vez, error de negocio y reintento. Incluye excepción inesperada segura en ambos modos, cinco campos sin name, búsqueda sin selección por cuatro salidas y selección/quitar selección. No equivale a evidencia visual de navegador.
- PASÓ tipos semánticos focales: `node <tipos.cjs>`, 742 archivos importados reales, cero diagnósticos, noEmit y sin mocks tipados de producto; usa tsconfig real y vitest.setup.ts. `tipos.log`. Instrumento inicial omitió setup DOM y detectó también un `exact` no soportado en selector ByRole; script y selector corregidos antes del final, sin relajar aserción. Se conservan `tipos-sin-setup.log` y `tipos-selector.log`.
- PASÓ lint de ambos TSX, cero avisos: `node node_modules/eslint/bin/eslint.js <ambos archivos>`, `lint.log`.
- PASÓ docs:check (697 specs), governance:check (29 políticas), components:check, cada uno con script canónico y log propio; `git diff --check` PASÓ.
- FALLÓ validador adicional del plugin derivado: `policy-registry.json está desactualizado` (`plugin-governance.log`). El gate canónico del repo pasa; no se actualiza plugin fuera de allowlist.
- Intento inicial con lanzador vitest.cmd exit 255 por paréntesis en ruta `(app)` antes de cargar tests (`lanzador-cmd.log`); corregido invocando Node directamente. Primer focal 53/53 (`focal.json`); final repite solo tras corregir el selector de prueba observado por tipos. Aviso Vite sobre config ESM/CommonJS se conserva en logs; no representa prueba fallida.

Clasificación de gobierno final: FRM-01 v1.1 cumplimiento local observado en la matriz; ERR-01 v1.0 cumplimiento local de conservación/reintento y mensaje seguro; A11Y-01 v1.1 cumplimiento local de nombres, teclado Escape, foco seguro y restitución. CMP-01: reutiliza componentes canónicos, sin promoción. R2 local; navegador, zoom, móvil y aceptación global NO EJECUTADOS por alcance. Ninguna excepción normativa creada.

## COMMITS

Commit que contiene este documento; recibo externo `entrega.json` vincula SHA final, blobs de producto/prueba y hashes de logs. No se modificó código después del final validado.

## PR / BRANCH

Sin publicación autorizada. Integración corresponde al Director.

## PENDIENTES DE ESTA TAREA

Ninguno de implementación o tanda local. Revisión e integración del Director pendientes; no se declara aceptación visual ni fase global completada.

## FUERA DE ALCANCE DETECTADO

Registro derivado del plugin desactualizado (arriba), sin modificar. Pull de cerebro rechazado por ramas divergentes; no se rebasa historia compartida. No se incorporaron acciones, permisos ni compartidos al alcance.

## HANDOFF AL DIRECTOR

Impacto documental: adenda SDD 0688 y este handoff; estado global de la spec se conserva. Riesgo R2 local por descarte de borrador. Revisar SHA exacto y recibo, integrar por PR con autorización correspondiente; sin push, PR, merge, deploy ni servicios reales en esta tarea. Claim liberado al cerrar escritura; hijo y junction se conservan.
