# F16 cifras Cotizador
Owner f9a68a7b-89f7-47d0-baed-e59bc8e6d420; ctx_2ac322b2c6fb.
Hijo rebrand-0688-cotizador-factura-cifras desde 50cb322f76497291a8127ea0c0799c6e0e42be55.
Grupo 1 de task_4c5e020b4853; SDD-0688 y regla numérica SDD-0687.

## OBJETIVO ORIGINAL
Localizar todas las cifras humanas hermanas del listado, detalle y QuoteDrawer,
sin tocar datos ni acciones. Allowlist exacta fijada en la spec antes de editar.

## INVENTARIO Y CONTRATOS
Listado: CBM ya usa formatCbm; total usa en-US. Detalle: total/subtotal/embalaje
y ambas tarifas sin localizar, peso con dos decimales, cajas como String.
QuoteDrawer: subtotal/total en-US, cargos p.extra/packagingCost crudos, tarifa
sugerida por CBM/ctr y piso crudos. fmtDescuento ya usa coma y rango <=100;
NumericInput conserva entrada/eco propio, sin modificarlos. QuoteDetailClient
no presenta cifras hermanas (acciones, IDs, enlaces y textos delegados).
quotes.weight_kg/rate_per_cbm/flat_rate numeric(10,2), boxes entero, CBM por helper.
Acciones almacenan notas humanas fuera de este slice de presentación; no se tocan.

## GATE
Cinco bajas exactas aprobadas por msg_79907f10bdd4; propuesta original en
output/f16-cifras/propuesta-gate.json. Se conserva cada registro restante y el
algoritmo AST/identidad. Mutante sobre lib/money.ts solo en memoria.

## VALIDACIÓN
Completada la tanda después de cesión msg_d955882d14ae de Proveedores, que
confirmó verify exclusivo cerrado por Dirección msg_42d879f9620f y PID inactivo.

- Banco combinado: baseline 21 fallos/29 (exit 1); final 29/29 (exit 0),
  cuatro archivos, maxWorkers=1 y sin paralelismo de archivos.
  Este grupo: 12 casos nuevos por región más 6 regresiones vecinas.
- Listado, detalle y QuoteDrawer reales; sin sustituir las regiones numéricas.
  Ambos modos de tarifa, cargos, precio de catálogo, piso, cantidad, peso,
  CBM, total/subtotal, magnitud larga soportada, cero y ausencia.
- getQuoteByCode/lectura de contacto y acciones sustituidos en memoria.
  No se ejecuta submit: FormData del formulario real conserva canónicos
  y Shipping Mark 00123; create/update no invocados y objeto sin mutar.
- Inventario base: cero altas/bajas. Final contra manifiesto ORIGINAL:
  cero altas, las cinco bajas autorizadas y resto idéntico por identidad/count.
  Frente al manifiesto actualizado puntual: gate Node 8/8, exit 0, sin skips.
  Mutante real en memoria: conteo estable, alta/baja una cada una y IDs distintos.
- Tipos y lint focales, docs/governance/components canónicos: exit 0.
- git diff --check y harness guard: exit 0. Sin verify/build propios ni
  browser/PDF/DB/servicios/descargas reales, push, PR o publicación.

## RECIBOS Y LIMITACIONES
output/f16-cifras contiene resultado.json (comandos, exits y duraciones),
logs, inventario-base/final.json completos, propuesta-gate.json aprobada,
cotejo-manifiesto.json y runner reproducible run.py. La entrega final y los
hashes quedan en entrega.json después del segundo commit.

Primer pase conservado en primer-pase: doble de contacto incompleto y mutante
vecino sensible a CRLF. Se completó la cadena de lectura ficticia, sin DB,
y se preservó LF en archivos editados, sin debilitar el test existente.
contraste-26 conserva la primera medición válida 26/26, antes de añadir los
controles expresos DTO/CSV/comprobante del grupo 2. El pase de 29 inicial
tenía una expectativa de texto en metadatos del documento que no expandía
Membrete: se verificó su prop metaLines, conservando la aserción de tasa exacta.
Los intentos fallidos se registran, no se presentan como evidencia verde.

## GOBERNANZA E IMPACTO DOCUMENTAL
Cumplimiento SDD/allowlist previa y NUM-01: presentación humana separada de
entrada y cálculo. Sin controles nuevos ni cambios de componentes compartidos,
permisos o auditoría de escritura; esos apartados no aplican al delta.
Spec/handoff actualizados. Sin ampliar fórmulas, tarifas o validación de negocio.

## COMMITS / PR / BRANCH
Grupo 1 local y selectivo; SHA registrado en handoff del grupo 2 y entrega.json.
Rama SoftAgentes/rebrand-0688-cotizador-factura-cifras, sin PR/push.

## PENDIENTES DE ESTA TAREA
Revisión independiente e integración posterior por Dirección. Al componer
con F16/F17 conservar sus migas/Copiar y encabezados; este diff cambia solo
imports y lecturas numéricas, no sus bloques, links, copy ni códigos.
No se modifica el hijo del verify ni se hace composición propia.

## FUERA DE ALCANCE DETECTADO
Notas persistidas por acciones y texto de envío no se modifican.
Sin afirmación visual de layout: no hubo navegador nuevo.

## HANDOFF AL DIRECTOR
Cesón física a diagnóstico QA ctx_836dde0b9541 por msg_523acb178763,
copia a Dirección msg_a872864c0ff7. No quedan procesos propios de pruebas,
compilador, lint, navegador o servidor; solo cierre de Git/documentación.
