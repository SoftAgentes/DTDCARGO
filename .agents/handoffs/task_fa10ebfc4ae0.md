# SDD-0688 · destino y GPS de Cambiar destino

Owner/sesión: d4c09a58-b40f-41c6-9022-bfbdb13083ec. Base d4988a2075d78aefd5e978541cc11a0a9af64996; rama SoftAgentes/rebrand-0688-ejemplos-acciones-tracking. Guard y claim adquiridos, árbol inicialmente limpio.

## OBJETIVO ORIGINAL

Corregir ejemplo GPS cortado a 320 y ciudad que parece dato. Conservar ambos formatos válidos, label, valores iniciales, tarifas, acciones y permisos. Entrega local separada sin push.

## ALCANCE / ACEPTACIÓN

Dos placeholders con CSS local aprobado; copy GPS idéntico al panel hermano. Comprobar dos temas y 320/390, vacío/tipeado/vaciado, valor normal, ancho útil completo, contraste, payload sintético de coordenadas y enlace. Fixture sin servicios ni mutaciones externas, recibo con huellas.

## COMPLETADO

`cd-new-dest`: «Ej.: Valencia». `cd-gps`: «Coordenadas o enlace de Maps», idéntico a ShipmentDataPanel. Ambos reutilizan `.ejemplo` del CSS aprobado. Comparación normalizada contra d4988a207 PASÓ: producto idéntico fuera de estas clases y placeholders; tasas, etiquetas, valores iniciales, campos, acciones y permisos intactos.

## VALIDACIÓN

- PASÓ `node scripts/tracking-acciones-ejemplos-fixture.mjs --destino-gps`, exit 0 en primera corrida: ocho casos (dos campos × dos temas × 320/390), vacío/teclado/escrito/vaciado y estilo normal del valor real.
- Ancho de texto con canvas usando fuente/cursiva/peso/tamaño/letter-spacing computados: ciudad 75,027 px, GPS 196,801 px; ancho útil tras descontar padding 215 px a 320 y 282 px a 390. Se exige ancho de texto <= ancho útil, además de rectángulo del campo dentro del viewport. Ambos ejemplos completos, sin recorte.
- Contraste de placeholder calculado desde colores computados: 5,329:1 claro y 6,859:1 oscuro, ambos AA. Valor normal y placeholder italic.
- Ocho payloads sintéticos (coordenadas y enlace × dos temas × dos anchos) iguales exactamente a `{newDestination:'Valencia', newGps:<valor escrito>, fee:0, reason:'Motivo ficticio de prueba'}`. El enlace ficticio no se abre ni consulta. Acciones y consulta de tarifa resueltas solo en memoria. Se conserva formato y nombre `newGps`; ningún ejemplo se transforma en valor inicial ni enviado.
- Capturas de ambos campos escritos y vaciados para todas las combinaciones; revisión visual directa de GPS vaciado en claro y oscuro a 320, con ciudad adyacente completa y etiqueta «Nuevo GPS (opcional)» persistente.
- PASÓ ESLint focal del componente, node --check del módulo de comprobación, docs:check, governance:check, components:check y git diff --check. Dependencias existentes por junction previamente autorizada; una ejecución focal a la vez, cache/salidas aisladas en TEMP.
- NO EJECUTADO verify general, build, suite completa, CI ni servicios reales; no corresponden al alcance local autorizado. No hubo instalaciones, publicación ni cambios de permisos.

Recibo: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0688-destino-gps/task_fa10ebfc4ae0/resultados.json`, con SHA base, SHA-256 de componente, CSS y tres archivos del fixture, medidas, contraste y payloads. Dieciséis PNG en la misma carpeta; temporal original `tracking-acciones-hPf1c3`. El recibo no cubre cambios posteriores en esos archivos: verificar sus huellas antes de reutilizarlo.

## COMMITS / PR / BRANCH

Entrega en commit local separado sobre d4988a207; SHA comunicado al Director al cerrar. Misma rama aislada. Sin push ni PR.

## PENDIENTES DE ESTA TAREA

Ninguno local. Revisión e integración del conjunto a cargo del Director. Impacto documental limitado a allowlist de SDD y este handoff; sin nuevas reglas ni cierre global de fase.

## FUERA DE ALCANCE DETECTADO

El pull --ff-only de dtd-cerebro vuelve a fallar por divergencia; no se alteró su historia. No se produjo conocimiento general nuevo para buzón: se reutilizó el patrón vigente.

## HANDOFF AL DIRECTOR

Revisar el commit separado y conservar los recibos fuera del repo público. La evidencia acredita estos dos placeholders y payloads del componente con dobles; no acredita servidor, permisos efectivos, servicios ni producción.
