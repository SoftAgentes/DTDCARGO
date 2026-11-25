# F16 cifras detalle factura
Owner f9a68a7b-89f7-47d0-baed-e59bc8e6d420; ctx_2ac322b2c6fb.
Base 50cb322f76497291a8127ea0c0799c6e0e42be55, grupo 2 de task_4c5e020b4853.

## OBJETIVO ORIGINAL
IVA humano preserva dos decimales soportados y FX preserva ocho.
Sin cambiar cálculo, DTO, tasa persistida, importe ni moneda.
## INVENTARIO
IVA usa toFixed(0) y tasa toFixed(4): pérdida de precisión visible.
Migración 0077: iva_rate numeric(5,2); 0495: fx_rate numeric(20,8).
fmtTasa del equivalente referencial tiene umbral/cuatro decimales: no coincide.
Se reutiliza fmtNumeroPantalla con máximos explícitos 2/8.
## VALIDACIÓN
Tanda coordinada cerrada después de Proveedores/verify, sin procesos propios.
Banco combinado baseline 21 fallos/29 (exit 1) y final 29/29 (exit 0),
cuatro archivos, maxWorkers=1 y no-file-parallelism. Este grupo tiene 11 casos.

- SSR real del detalle con secundarios/lecturas sustituidos; ninguna región
  numérica sustituida. Tasas 0.00000001, 12.34567891, 1234.5 y
  999999999999.99; IVA 8.5/8.55/16/0.01, cero y ausencia.
- getInvoiceByCode real con doble de consulta en memoria recibe numeric como
  string y conserva fx_rate/iva_rate en DTO number: la vista localiza sin
  alterar ese valor. CSV real conserva punto decimal, escala de tasa y moneda.
- FacturaDocument/calcularTotales reales, sin renderer ni archivo PDF:
  metaLines de Membrete recibe la misma tasa exacta y la tabla conserva IVA.
  Importes base/IVA/total/pagado son idénticos; se comprueba objeto sin mutar.
- Lectura cruda inválida pasa por coerce real: FX null y total con bandera
  inválida. La vista muestra raya y oculta FX/IVA inválidos según guardas
  preexistentes, sin presentarlos como cero genuino.
- Tipos y lint focales exit 0; gate Node 8/8 y docs/governance/components 0.
- NO EJECUTADO: PDF visual, navegador, DB, servicios, submit/envíos, verify
  propio, build, push, PR y publicación.

## RECIBOS
output/f16-cifras/resultado.json, logs, snapshots de inventarios y entrega.json
con los dos SHAs y hashes. Intentos previos preservados y explicados en handoff
de Cotizador; resultado final-validado.log es 29/29, sin skips.
Dependencias por junction del hijo packing-proveedor-portal, lock idéntico
FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D; sin
instalación ni env. RAM previa al primer banco 8176876 KiB.

## COMMITS / PR / BRANCH
Grupo 1: ba222c7473b0228d36c035daef4320e9b9cc3796.
Grupo 2: SHA definitivo en output/f16-cifras/entrega.json tras commit.
Rama local SoftAgentes/rebrand-0688-cotizador-factura-cifras; sin PR/push.

## GOBERNANZA E IMPACTO DOCUMENTAL
Cumplimiento SDD/allowlist y precisión por campo; sin nuevos controles,
escrituras, accesos o excepciones. Se actualizan esta spec y handoff propios.
No cambia fmtTasa referencial, formato máquina ni otros consumidores.

## PENDIENTES DE ESTA TAREA
Revisión e integración independiente posterior por Dirección, conservando
las migas, Copiar y bloques de F16/F17 al componer. Se mantiene la base exacta
asignada y no se modifica el hijo del verify.

## FUERA DE ALCANCE DETECTADO
El PDF de factura conserva aún metadatos crudos (p. ej. tasa en notación
científica y punto en IVA). No pierde el valor pero su formato visible no
queda localizado por este corte de detalle Studio; requiere su adopción propia.
No se afirma que se haya renderizado/inspeccionado visualmente ese PDF.
El DTO number no recupera dígitos perdidos antes de la vista en grandes
magnitudes IEEE-754: no se amplía esquema ni cambia el contrato.

## HANDOFF AL DIRECTOR
Relevo Proveedores msg_d955882d14ae confirma verify cerrado por Dirección.
Cierre físico propio, cesión a ctx_836dde0b9541 por msg_523acb178763
y copia a Dirección msg_a872864c0ff7. Solo commits/documentación al cierre.
