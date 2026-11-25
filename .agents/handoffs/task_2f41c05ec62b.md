# Ocho enlaces detectados por lint · preparación

Task `task_2f41c05ec62b`, dispatch `ctx_10b9929a6314`, owner/sesión `68b503fc-b665-4998-a912-18a4e22931c7`.
Hijo `rebrand-0688-ocho-enlaces-lint`, rama `SoftAgentes/rebrand-0688-ocho-enlaces-lint`, base `dc2bacf5724fe75bffaa3732eb7d085a61d06f36`. Guard y claim propios comprobados. Alcance limitado a los ocho errores de `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_9ed6b885728f/lint-causas.json`.

Allowlist previa: los ocho archivos de producto del recibo, esta nota, adenda SDD-0688, `scripts/qa/ocho-enlaces-casos.json`, `scripts/qa/ocho-enlaces-lint.mjs` y `app/studio/_components/__tests__/ocho-enlaces-navegacion.test.tsx`. Sin cambios a config de lint ni a reglas globales/por archivo, acciones, guards, layouts o destinos.

Preparación exclusivamente estática durante verify. Se pidió cesión directa a Despacho `ctx_f6edb7c6940e` por msg_880adb51096b; respondió msg_68a0ab80b6d2: espera verify y muestra de Tracking, sin cargas iniciadas. No arrancar focal, tipos, lint ni navegador hasta su cierre efectivo. Sin servicios reales.

Hallazgo reportado antes de editar mediante msg_5ec450c34c51: el enlace de error de módulos a dashboard debe conservar recarga de documento para salir incluso si dashboard es el pathname que falló. Next instalado 16.4.6, `next/dist/client/components/error-boundary.js:66-94`, limpia error en getDerivedStateFromProps cuando cambia pathname; al mismo pathname lo conserva. Mantener anchor nativo con excepción de lint solo para esa línea, y el botón reset intacto. El resto usa Link sin prefetch con destinos/props idénticos.

## Revisión individual de href y contexto (estática)

| Archivo/origen | Destino literal | Propósito y comprobación |
|---|---|---|
| BrandGate | `/studio/login?next=/marca` | Entrada de equipo desde gate público; no inicia sesión por el enlace. LoginPage parsea next y lo entrega al formulario; proxy protege entrada de Studio y el layout autenticado exige usuario/membresía. Query íntegra; sin prefetch de auth ni cambios al código de acceso/lock/pending |
| Marca, acceso ERP | `/studio/marketing/hub` | Administración desde rama `acceso !== code`, conservada; la rama code mantiene form Salir. HUB exige requireModuleView(marketing) y las acciones conservan moduleEditDenial/RLS. Layout raíz común y layout Studio anidado, sin introducir autenticación por cliente |
| CreateOdDrawer, sin rutas | `/studio/admin/rutas` | Acceso a configuración desde estado sin rutas; AdminRoutesPage exige requireModuleView(admin-rutas) también en página para navegación parcial. Conserva texto/hub/condición, formulario y trap/cierre del drawer; no agrega onClick de cierre o submit |
| Despacho | `/studio/despacho/reglas` | Navegación explicativa a reglas; destino mantiene requireModuleView(despacho-rules). Sin cambiar filtros/selección/acciones |
| Error de módulos | `/studio/dashboard` | Salida robusta por documento, incluso mismo pathname fallido; anchor y callback reset originales. Solo excepción de regla en la línea del anchor, sin nueva lógica de recuperación |
| Evidencia Legal | `/studio/legal` | Retorno de expediente imprimible admin-only: requireModuleView(legal), usuario/tenant y rol admin conservados. Descarga JSON `/api/studio/legal/evidence/...` sigue siendo anchor con download independiente; data-print-hide y estilos intactos |
| Compras, Prealertas | `/studio/proveedores` | Ayuda contextual a prealertas de servicios; Proveedores exige requireModuleView(suppliers). No se altera destino aunque el copy use el nombre funcional; filtros, tabla y solo lectura intactos |
| Reportes, Fiscal | `/studio/fiscal` | Acceso a libros fiscales completos; Fiscal conserva requireModuleView(fiscal), usuario/tenant y permisos propios. No cambia configuración fiscal ni montos/periodos |

Ninguno de los siete enlaces ordinarios tiene acción de auth, download, target externo, onClick u otra mutación vinculada. Link conserva el anchor SSR con href, texto, title, clases y estilos; sin handlers propios ni scroll=false. Los permisos permanecen en servidor. No se declara probado login real, navegación Next autenticada, recuperación del navegador ni foco del shell tras una transición: la evidencia preparada es código, SSR y DOM sin router.

## Focal preparado, todavía NO EJECUTADO

`scripts/qa/ocho-enlaces-lint.mjs` compara las ocho fuentes completas desde Git dc2bacf5 con el candidato usando configuración ESLint real. Guarda TODOS los mensajes y suppressedMessages, controles positivos Link y negativos anchor sin excepción por cada ruta, hashes y SHA; exige ocho diagnósticos previos, cero visibles posteriores y exactamente una supresión local documentada. La regla debe seguir detectando anchors sin excepción en las ocho rutas. No usa config alternativa ni desactiva archivo/global.

La suite `ocho-enlaces-navegacion.test.tsx` prepara ocho contrastes SSR con Next Link real sobre los elementos extraídos por AST de las fuentes reales, conservando atributos/texto frente a base; ocho casos Tab/Enter/clic modificado en fallback sin router; criterio real de ErrorBoundaryHandler instalado para pathname igual/distinto; boundary de producto real con reset/salida no interceptada; y conservación de descarga/gates Legal. No monta páginas que consultan DB ni pretende sustituir una navegación Next completa. Las tres comprobaciones adicionales y los dieciséis casos parametrizados aún no tienen resultado.

Pendiente único: cesión física efectiva del gate Despacho tras verify y Tracking; entonces ejecutar en serie contraste ESLint, suite focal y tipos/lint proporcionales con dependencias existentes compatibles, sin browser ni servicios reales. Hasta ese relevo solo preparación estática. Diff check pasó; pruebas, lint y tipos NO EJECUTADOS.
