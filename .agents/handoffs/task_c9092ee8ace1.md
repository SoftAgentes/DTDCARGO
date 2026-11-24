# task_c9092ee8ace1
Owner worker-06929347; sesión 06929347-64e8-4e83-b9fa-881bacde1d8c.
Rama SoftAgentes/rebrand-0687-pdf-venezolano; base ab0b4a4bc.
Objetivo y allowlist: SDD-0687 sección 15. Sin push, PR ni producción.

## OBJETIVO ORIGINAL

Presentar importes de ambos PDF como USD 1.234,50, dos decimales y código
delante, incluidas las notas multimoneda. Dependencias existentes y focos seriales.

## COMPLETADO

Factura comparte montoConMoneda con estado de cuenta. Las notas aceptan un
formateador optativo; otros consumidores conservan formatInvoiceAmount.
Sin cambios de ledger, impuestos, tasas, cantidades, rutas ni archivos emitidos.
Documentación canónica: SDD-0687 sección 15, decisión y allowlist exacta.
Gobernanza: cumplimiento NUM-01 para separadores; formularios, componentes y
permisos no aplican porque solo cambia la presentación del documento.

## VALIDACIÓN

- PASÓ baseline ab0b4a4bc: 3 archivos, 81 pruebas, 92,09 s.
- PASÓ resultado: 4 archivos, 85 pruebas, 105,64 s, maxWorkers=1.
- PASÓ generación real con react-pdf de factura y estado en USD y VES,
  sin sustituir locale ni fuentes del producto en memoria.
- PASÓ extracción PyMuPDF de los cuatro PDF: una página cada uno, cero,
  negativos, miles, IVA, abonos, notas y códigos de anuladas multimoneda.
- Revisión visual de factura USD y estado USD: texto legible y sin recortes.
  La factura sintética contiene un descuadre deliberado para verificar su aviso.
- PASÓ docs:check y governance:check. Resultado components:check registrado
  en la salida de cierre; no hay componentes nuevos.
- PASÓ git diff --check. Texto nuevo comprobado como UTF-8 sin interrogaciones
  sustitutivas, después de corregir la primera escritura por pipe de PowerShell.
- NO EJECUTADO verify global, build y tipos globales: carga pesada reservada
  al Portal por instrucción del encargo.

Evidencia y muestras entregables fuera de Git:
`%LOCALAPPDATA%/DTD-rebrand-evidencia/0687-pdf-implementacion/`.
Contiene generar.cjs, extraer.py, baseline-real.txt, resultado.txt,
factura-USD.pdf, factura-VES.pdf, estado-USD.pdf, estado-VES.pdf,
sus textos y PNG, ledger por moneda y hashes.json con SHA-256.
hashes-historicos.json registra los cuatro originales del comparador de
0687-pdf-decision, conservados sin modificación. El comparador histórico
sustituye locale en memoria; las muestras nuevas cargan el código real.

SHA-256 muestras:

- estado-USD.pdf: 6f9ffc700d9868340a712b0405e1502620a019314ccec1684386c542e61f23c5
- estado-VES.pdf: 0a14e1e08f9f325979971de4ff2d0cfe0009b5386055f30211b08ebe3d764c52
- factura-USD.pdf: da22e05d419f968e03ec5632071f1d34cc13e25081a44410a327a36c998a64d0
- factura-VES.pdf: c078e07e031983155931cbaf621512cbbe4eadaf89682e18ae6ac22c5a0b8171

Incidencias del entorno: pnpm exec inició automáticamente preparación local
de dependencias (descargados 0); se detuvo el proceso identificado y se conservó
lo parcial en dependencias-interrumpidas dentro de la evidencia. Se usó una
junction al node_modules existente del checkout DTDCARGO y el binario directo
Vitest 4.1.12; no se completó instalación. El reporter basic no existe en esa
versión: se usó dot. Un intento docs-check.mjs apuntó a nombre inexistente;
la comprobación canónica build-docs-index.mjs --check sí pasó.

## COMMITS / PR / BRANCH

Commit selectivo de este corte en SoftAgentes/rebrand-0687-pdf-venezolano.
Sin push ni PR. La spec global sigue approved.

## PENDIENTES DE ESTA TAREA

Revisión independiente y validación global antes de integrar, a cargo del Director.
Nota nueva en buzón de dtd-cerebro queda sin publicar por el límite sin push.

## FUERA DE ALCANCE DETECTADO

Ningún bug de negocio absorbido. No hay aceptación humana ni publicación.

## HANDOFF AL DIRECTOR

Revisar diff contra ab0b4a4bc y las muestras sintéticas indicadas; integración
y publicación mantienen sus fronteras y no están autorizadas por este corte.
