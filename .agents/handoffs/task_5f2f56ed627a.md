# task_5f2f56ed627a · Creación confirmada con aviso

## OBJETIVO ORIGINAL
Corregir d8f807b2f: ok:true + createdMarkbox + warning confirma inserción, no error de crear. Evitar repetir alta del mismo borrador, conservar aviso exacto y permitir las tres salidas con marca conocida. Preservar filtros, corregir DTO de fixture, TS focal y revisión independiente.

Owner/sesión: a2cc0d0e-16bf-48f1-b65b-cb90f3f7c2f7.
Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-rastro-listado-clientes.
Rama: SoftAgentes/rebrand-0688-rastro-listado-clientes. Base d8f807b2f.
SDD 0688: allowlist previa y ampliación exclusiva del adaptador de regresión de borrado.

## COMPLETADO
ClientDrawer conserva la marca y el warning en un estado explícito de creación confirmada. Aviso existente tono atención con título Cliente <marca> creado y texto exacto del servidor. No hay toast de éxito ni mensaje de correo enviado. Los campos del borrador confirmado quedan disabled mediante fieldset; el split se sustituye por tres salidas comunes del sistema y la elegida queda primaria. El botón de cancelar pasa a Cerrar.
Cada salida usa la marca conocida sin createClientAction: listado con rastro y query existente; perfil canónico; o reset explícito de borrador, conservando la regla existente del aliado y foco en Nombre. Un ref guarda la confirmación y otro bloquea llamadas simultáneas. Error real/fieldErrors no guardan confirmación y permiten reintento. No cambia ninguna acción servidor, correo, permiso ni DB.
listadoConRastro clona useSearchParams y solo sustituye highlight/hl-tone. Conserva q, tier, pending, limite y otros parámetros. También se usa en éxito sin aviso y en el enlace Ver en listado.
Fixture: editClient tipado Client completo; projection elimina notes antes de construir ClientListRow. Sin casts ni doble cast. Filtros sintéticos aplican q, tier y pendiente al resultado. La ficha usa ClientDetailPanel y ClientDetailClient reales; el editor recibe el Client completo.

## VALIDACIÓN
Reproducción de dos intentos sobre d8f807b2f con transporte ficticio: dos invocaciones con name=Cliente de prueba después de ok+DTD-8001+warning. Reporte C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-real-UCLiw9/report.json; metadatos base d8f807b2f y hashes de sus fuentes de producto.
Runtime corregido SSR+hydrateRoot, acciones resueltas en memoria, salida HTTP exclusivamente loopback y bloqueo de red externa. Avisos: C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-real-CIx0cF/report.json.
Tres capturas aviso-close.png / aviso-open.png / aviso-reset.png en el mismo directorio. Captura close inspeccionada: aviso exacto y marca visibles, tres salidas legibles, Cerrar separado y primaria elegida. No acredita todos los viewports/temas.
PASÓ matriz de aviso: una invocación para cada salida, doble clic inicial / menú por teclado, Enter y requestSubmit tras confirmación sin nueva llamada; reset vacío enfocado y envío inválido no llama; cero toasts de éxito de correo.
PASÓ error real y fieldErrors: primer rechazo seguido de reintento, dos invocaciones y confirmación con aviso.
PASÓ filtros reales del control y del resultado sintético: q=ficticio&tier=vip&pending=1&limite=100 conservados al crear/cerrar, enlace Ver en listado y regreso antes/después de expiración. Perfil conserva destino /studio/clientes/DTD-8001 y monta la ficha real del fixture.
PASÓ aviso con q=sin-coincidencias: cliente creado conocido, cero filas resaltadas y query conservada al expirar.
Sin verify general, build global, push, servicios externos ni producción.

## COMMITS
Commit local de esta corrección: consultar git log; separado del commit previo.

## PR / BRANCH
Sin PR ni push; rama local indicada arriba.

## PENDIENTES DE ESTA TAREA
Regresiones finales, TS focal de fuentes definitivas y revisión independiente del Director antes del cierre. Esta sección se actualiza al recibir evidencia; no es aceptación definitiva.

## FUERA DE ALCANCE DETECTADO
Pull --ff-only del cerebro volvió a fallar por divergencia; no se reconcilia ni publica desde esta tarea. Los reportes del encargo anterior describen el comportamiento de entonces: quedan como baseline histórico, este handoff corrige la interpretación de warning.

## HANDOFF AL DIRECTOR
El arnés mantiene adaptadores de transporte, router/history y toast: no acredita servidor Next autenticado ni persistencia. Sí ejecuta los componentes reales, hidratación y navegación de teclado, con DTO completos/minimizados distintos. La revisión independiente debe comprobar que ninguna salida del aviso vuelva a llamar al alta y que el query no se pierda.
Impacto documental: esta spec y handoff propios, sin cambio de políticas ni promoción CMP. Reutilización de Aviso/DrawerFooter y controles del sistema. Motivo y evidencia de la corrección conservados, sin datos reales.

PASÓ regresión de navegador final: C:/Users/AKXGEN~1/AppData/Local/Temp/clientes-real-CGHqDP/report.json.
Incluye fila exacta, expiración/movimiento, cancelación, creación/error y creación de otro borrador;
además ficha real -> editor real -> guardar -> foco Editar cliente -> Volver al listado -> foco identidad.
El adaptador de enlaces respeta defaultPrevented para dejar que Volver use router.back.
Nota nueva del cerebro sin publicar: buzon/2026-11-24-codex-clientes-alta-aviso.md;
la divergencia previa y el límite sin push quedan conservados.


Validaci?n final adicional:
- PAS? 4 suites / 20 pruebas de Clientes, incluida confirmaci?n de borrado, maxWorkers=1.
- PAS? TS focal: createProgram con next-env.d.ts y scripts/fixtures/clientes-rastro.tsx
  como ra?ces, opciones reales de tsconfig e incremental=false; diagn?sticos sint?cticos
  y sem?nticos de fixture, ClientDrawer y ClientsClient: cero. No se emiti? c?digo ni
  se ejecut? el programa global; dependencias importadas resueltas desde fuentes reales.
- PAS? ESLint focal de ClientDrawer, su prueba confirm-delete, fixture TSX y runner MJS.
- PAS? docs:check, governance:check, components:check, sdd:check; choques hist?ricos
  de migraciones informados y conservados. PAS? git diff --check.
- NO EJECUTADO verify general ni build global, por el l?mite expl?cito del encargo.
