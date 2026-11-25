# SDD-0688 fase 8 · ejemplos de acciones de Tracking

Owner: d4c09a58-b40f-41c6-9022-bfbdb13083ec. Rama SoftAgentes/rebrand-0688-ejemplos-acciones-tracking; base 62787ff619a287f8609988749a48109651535087.

Objetivo: distinguir seis ejemplos dentro de campos reales con el CSS local aprobado, sin alterar datos, ayudas ni comportamiento. Sin push, PR, main ni verify general. Turno focal concedido por el coordinador; dependencias por junction propia de solo consumo.

Inventario previo: grupo-wechat (edición optativa, ayuda privada persistente); cd-reason (mínimo 5 y confirmación previa); cancel-reason (mínimo 10 y checkbox); delete-reason (4 a 1000 y código exacto); reasignar-motivo (4 a 1000, cliente y preview requeridos, ayuda de privacidad); exc-note (opcional, composición con tipo). Todos parten vacíos; los placeholders no son valores. Gates de permisos corresponden al montaje por página y condiciones internas originales.

## OBJETIVO ORIGINAL

Seis ejemplos dentro, compactos y distinguibles del dato; preservar privacidad, reglas, nombres enviados y gates. Muestra definida por inventario TS 62787ff61.

## COMPLETADO

Cinco componentes importan ShipmentExamples.module.css, aplicado solo a los seis campos inventariados. Grupo conserva su texto; los cinco motivos son breves. Reasignar usa «Ej.: ajuste de asignación»: no afirma que alguien confirmó propiedad. Sin cambios de comportamiento, nombres, ayudas o permisos. CSS aprobado sin modificaciones.

## VALIDACIÓN

- PASÓ guard, claim y comparación normalizada contra HEAD: producto idéntico fuera de import CSS, clases de los seis campos y placeholders. Ayudas, estados iniciales, validadores y callbacks conservados literalmente.
- PASÓ `node scripts/tracking-acciones-ejemplos-fixture.mjs`: 36 casos, seis campos reales × claro/oscuro × 1280/390/320, fuentes locales. Vacío → escritura con teclado → vaciado, dato normal y ejemplo italic/opacity 1; Tab sale del campo. Cero errores de página y cero campos fuera del viewport horizontal.
- PASÓ payload con acciones en memoria: grupo vacío envía cadena vacía; excepción vacía envía solo `[Aduana]`; cancelar/eliminar/reasignar vacíos quedan bloqueados; destino vacío no avanza. Motivos escritos llegan como texto del operador y ningún payload contiene el placeholder. GPS, tarifas, búsquedas y acciones no usan servicios reales. El buscador es adaptador; los seis campos y gates locales son reales. No acredita RBAC de servidor ni producción.
- Contraste calculado desde estilos computados: claro rgb(107,107,107) sobre blanco = 5,329:1; oscuro rgb(168,176,196) sobre rgb(22,38,74) = 6,859:1. PASÓ AA para los seis.
- Revisión visual de capturas: reasignación desktop claro y móvil oscuro 320, grupo móvil claro 320 y cancelación oscuro 390; ayudas persistentes, ejemplos completos y distinción del dato. El resto de combinaciones tiene captura y medición automatizada; no se declara revisión visual manual de todas.
- PASÓ ESLint focal de los cinco componentes, `node --check` del runner, docs:check, governance:check, components:check, sdd:check (avisos históricos sin nuevas colisiones) y diff --check.
- Corridas previas FALLARON por adaptador i18n/rutas, selector exacto del símbolo de excepción y doble de tarifas con contrato incorrecto. Corregidos solo en fixture; corrida final completa exit 0.
- NO EJECUTADO verify general, build, suite completa, CI, producción ni servicios, según encargo.

Recibo final: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-ejemplos-acciones/task_eff371cc29e5/resultados.json` y 36 PNG. Temporal original `tracking-acciones-UpgVxw`. Dependencias por junction propia al destino indicado por coordinador; cache y salidas en TEMP, sin instalar ni escribir deliberadamente en destino.

## COMMITS / PR / BRANCH

Commit local de esta muestra; SHA comunicado al Director al finalizar. Rama SoftAgentes/rebrand-0688-ejemplos-acciones-tracking. Sin push ni PR.

## PENDIENTES DE ESTA TAREA

Ninguno de implementación local; revisión/integración del conjunto a cargo del Director. Esta muestra no cierra SDD-0688 ni la fase 8 general. Impacto documental: allowlist añadida a spec existente y este handoff; sin nuevas reglas.

## FUERA DE ALCANCE DETECTADO

`dtd-cerebro pull --ff-only` falló por divergencia. Se leyó índice y página de pruebas disponible; no se alteró su historia. No surgió conocimiento general nuevo que agregar al buzón: se reutilizó el patrón de fixture y coordinación existente.

## HANDOFF AL DIRECTOR

Revisar commit local sobre 62787ff61, conservar evidencia fuera del repo público, integrar por su carril y reservar verify para el conjunto. No publicar desde esta sesión.
