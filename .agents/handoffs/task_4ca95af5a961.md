# Composición Cotizador/Factura con F16/F17

Owner f9a68a7b-89f7-47d0-baed-e59bc8e6d420; task_4ca95af5a961 / ctx_dc41c5413c50.
Hijo rebrand-0688-composicion-cotizador-factura; rama SoftAgentes/rebrand-0688-composicion-cotizador-factura.

## OBJETIVO ORIGINAL
Merge normal de ee5141c8350d1c9962e396748816edb4e1c0198d (incluye ba222c747)
sobre a5b350583745a2138c2978253ac1b95de9494610, cierre de 3d7b68716.
Solo Git/cotejos estáticos; ninguna tanda, navegador, verify o publicación.

## ALLOWLIST Y RESOLUCIÓN
Merge autorizado de los archivos existentes en ambos padres. Antes de resolver:
- app/studio/(app)/facturacion/[code]/page.tsx: conservar imports Migas y fmtNumeroPantalla.
- docs/specs/0688-rebrand-simetria-pantallas/spec.md: concatenar ambos apéndices, sin eliminar contenido.
- Este handoff y .agents/handoffs/task_4ca95af5a961-cotejo.json.
No se adaptará producto fuera de esas resoluciones de conflicto.

## COMPLETADO
Merge normal --no-ff de la cabeza ee5141c8350d1c9962e396748816edb4e1c0198d
con ba222c7473b0228d36c035daef4320e9b9cc3796 dentro. Solo hubo dos conflictos:
imports de Factura y apéndices de spec, resueltos conservando ambos lados.

## COTEJO ESTÁTICO
Evidencia durable: .agents/handoffs/task_4ca95af5a961-cotejo.json.
- Grupo 1 es ancestro de grupo 2; 3d7b68716 es ancestro de la base a5b350583.
- Factura mantiene imports Migas y fmtNumeroPantalla, CopiarCodigo con
  codigo invoice.invoice_code y tipo factura, ajustes de wrapping y rutas.
- Cotizador mantiene Migas y su padre /studio/cotizador; Factura mantiene
  /studio/facturacion. Props, todos los href y los bloques existentes coinciden
  exactamente con la base. Cotizador no tenía CopiarCodigo en la base: no se agrega.
- Revirtiendo solo los hunks numéricos revisados en cada detalle se obtiene
  exactamente la fuente base, incluidos encabezados/contexto y lecturas.
- CotizadorClient, QuoteDrawer, ambas pruebas nuevas y contrato del gate
  coinciden exactamente con ee5141c83. No se reimplementa el producto.
- Manifiesto: cero altas, cinco bajas con ruta/propietario/método/firma/count
  exactos y resto idéntico a la base. Cotejadas con revision.json de Dirección,
  cuya referencia de IVA/FX/USD se conserva como recibo previo, no corrida propia.
- Spec: texto completo de la base más todo el apéndice de la fuente entrante,
  sin truncar F16/F17 ni los dos grupos de cifras.
- Sin cambios a componentes Migas/CopiarCodigo, acciones, consultas, permisos,
  datos, cálculos, exportadores ni el algoritmo del inventario.

## VALIDACIÓN
PASÓ: Git/ascendencia, inspección de hunks, cotejos estáticos por identidad,
conservación de contexto, ausencia de conflictos y git diff --check.
NO EJECUTADO por alcance: pruebas, tipos, lint, gates Node, browser/PDF, build,
verify general, servicios, DB, push, PR, merge a main o publicación.
Los 29/29 y gates previos de la fuente y revision.json de Dirección no se
presentan como validación de esta cabeza compuesta.

## COMMITS / BRANCH
Rama propia SoftAgentes/rebrand-0688-composicion-cotizador-factura.
Un commit de merge normal con padres a5b350583745a2138c2978253ac1b95de9494610
y ee5141c8350d1c9962e396748816edb4e1c0198d. SHA final en recibo externo
LOCALAPPDATA/DTD-rebrand-evidencia/0688-composicion-cotizador-factura-worker/entrega.json.
Sin publicación; el árbol queda limpio y el claim se libera al cierre.

## PENDIENTES DE ESTA COMPOSICIÓN
Dirección debe programar la validación autorizada sobre este SHA exacto:
1. Tipos/lint y los contratos focales de cifras de Cotizador/Factura combinados
   con los contratos de consumidores Migas y CopiarCodigo de F16/F17.
2. Gate real de formatos por identidad con manifiesto compuesto, y controles
   documentales pertinentes. No inferir su exit por el conteo estático.
3. Interacción/contexto de rutas/copia y cualquier verificación visual que
   decida Dirección; no hubo navegador ni clipboard en este encargo.
El verify general/release conserva su autorización y ventana propias.

## FUERA DE ALCANCE DETECTADO
Se conserva el seguimiento previo del formato crudo de metadatos PDF: este
merge no lo modifica ni genera PDF. Sin hallazgos funcionales nuevos afirmados.

## IMPACTO DOCUMENTAL Y HANDOFF AL DIRECTOR
Spec conserva ambos apéndices sin contenido nuevo de producto. Este handoff
y JSON propio documentan resolución/identidades/pendientes; no cambian el estado
proposed de las fases ni afirman aceptación humana, integración global o release.
Entrega estática solicitada completada, a la espera de validación posterior
por Dirección, con fuentes y padres exactos preservados.
