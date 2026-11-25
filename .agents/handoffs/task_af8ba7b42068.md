# SDD-0687 ? monto humano de Compras ? task_af8ba7b42068

## OBJETIVO ORIGINAL
Dos ramas reales del Portal desde 0f8f5f1ec: formulario largo NewPurchaseForm y
asistente PurchaseStepDetalle; dos acciones de proveedores. Captura humana con
punto/coma decimal, sin normalizar antes de validar, sin tocar cajas ni otros duenos.
Owner f9a68a7b-89f7-47d0-baed-e59bc8e6d420.
Ruta C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-compra-monto-humano
Rama SoftAgentes/rebrand-0687-compra-monto-humano.
Base 0f8f5f1ec20e974cbe40a35e6400a7efa18dce05.

## COMPLETADO
Ambos montos pasan a text/inputMode decimal y conservan el literal original en
FormData; no filtro de pegado ni sustitucion global. Campos boxes no editados.
El parser compartido parseDinero valida antes de convertir al DTO numerico USD.
Las dos acciones leen FormDataEntryValue crudo, devuelven fieldErrors especifico
para entradas rechazadas y no ejecutan escrituras ante ellas. No se normalizan
miles/exponentes, no se redondean operandos ni se convierten monedas.
Errores PortalFieldError con id, aria-invalid y aria-describedby; texto y resto
del formulario permanecen tras error. Default guardado 820.5 conservado; solo la
expectativa DOM existente pasa de numero a string por tratarse de input text.
Sin cambios a useActionKeepingDraft, client_request_id, replay, permisos o filtros.

## CONTRATO ANTERIOR Y DIFERENCIAS
- HTML: min 0, step 0.01; DB numeric(12,2), migracion 0105:92.
- validatePrealertaInput: finito >=0, sin maximo ni precision explicita en servidor.
- Number admitia exponentes (12e2 -> 1200) y decimales adicionales; DB podria
  redondearlos. El banco de referencia del Director muestra ademas conversion
  destructiva del type=number: coma pegada queda vacia y coma tecleada cambia magnitud.
- Ahora se aplica parseDinero (NUM-01 v1.2, SDD-0687): maximo dos decimales
  literales, incluidos ceros finales; 12.500 se rechaza aunque equivalga a 12.5.
  No es una regla nueva de redondeo. Se explicita el limite fisico de numeric(12,2):
  9.999.999.999,99 USD; antes se dejaba llegar el overflow hasta DB.
- 12,50 y 12.50 -> numero 12.5; cero sigue valido; ausente/vacio sigue null.
- Se conserva el contrato previo del update parcial: omitir valor produce null,
  omitir cajas conserva el fallback previo del validador. No se redefine ese
  contrato ni se amplian cajas a literal humano; la UI preserva los otros campos
  precargados y el banco comprueba que no se borran por un error del monto.
- El DTO y las columnas siguen numericos; no se guardan cadenas localizadas.

## VALIDACION
Turno otorgado por Director msg_8298fc6fd893 tras cierre efectivo de Reportar pago
60/60 (msg_af85ec9478e1), con coordinacion directa del autor ctx_606a03636cc9.
Dependencias reutilizadas mediante junction, lock SHA256 identico a fuente:
FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D.
Sin instalacion duplicada, navegador, servidor, PDF, DB o envios reales.

Baseline valido: dos bancos nuevos con componentes/acciones originales de git show
0f8f5f1ec; candidate restaurado en finally. baseline-v2 exit 1, 20/73 pasan y
53/73 fallan: 40 assertions de captura literal/DOM y 13 de acciones con reglas
humanas nuevas respecto a Number. No son 53 defectos de negocio distintos; parte
son expectativas del tipo textual/literal que no cumple el campo number anterior.
Las primeras muestras del banco incompleto quedaron locales como preliminares,
no se usan para atribuir defectos: faltaba export createSupplierAction en mock.

Final valido: final-v3 exit 0, 147/147 en seis archivos seriales con un worker:
- nuevo banco UI: 40 casos, dos componentes x teclear/pegar x diez literales;
- nuevo banco de acciones reales: 33 casos, dos rutas y replay idempotente;
- PurchaseStepDetalle existente, update detalle existente, aislamiento por tenant
  existente y reintentos idempotentes existentes, todos verdes.

Matriz: 12,50 / 12.50; cero, vacio y ausente; limite 9999999999,99; agrupaciones
1.234,50 y 1,234.50; 12e2/1e-2; exceso 12.501/12,500; sobrelimite, negativo,
Infinity y abc. Acciones invalidas: store completo identico y operations sin
escrituras. Validas: DTO monto numerico/null, descripcion, cajas, tracking,
status, tenant y Shipping Mark conservados. Replay mantiene compra y monto.
El campo confirma texto exacto en FormData antes del parser; gestos userEvent en
DOM real, sin afirmar equivalencia con una inspeccion de navegador nativo.
PASO: ESLint focal y tipos focales, ambos exit 0; git diff --check exit 0.
NO EJECUTADO: verify/build general ni navegador nativo (ventana reservada ajena).

Referencia leida (no modificada): LOCALAPPDATA/DTD-rebrand-evidencia/
0687-reporte-pago-entrada-director/resultado.json, base 0f8f5f1ec.
Logs locales output/compra-importe/baseline-v2.log, final-v3.log y types.log;
manifest local con hashes. Baseline 17.84s; final 30.93s; maxWorkers=1,
--pool=threads --no-file-parallelism. Aislamiento por archivo no significa
workers simultaneos. Tipos usan config local output/compra-importe/tsconfig.json.

## GOBERNANZA
NUM-01 v1.2: cumplimiento del literal, precision, vacio/cero y rechazo sin redondeo;
no se habilita calculadora, expresiones ni campos de maquina nuevos en este corte.
FRM-01 v1.0 / ERR-01 v1.0 / A11Y-01 v1.1: cumplimiento de etiqueta USD,
inputmode, aviso cercano con relacion accesible y preservacion del borrador.
No se afirma auditoria transversal ni aprobacion de todos los gates visuales.
Superficie Portal Compras; riesgo R2; gate siguiente revision independiente/CI.

## COMMITS
Commit propio preparado sobre la base exacta; SHA se entrega al Director.

## PR / BRANCH
Solo local. Sin push, PR, merge, deploy ni produccion.

## PENDIENTES DE ESTA TAREA
Revision independiente del contraste de precision/rango y composicion por Director.
Prueba nativa de navegador se mantiene como limite de evidencia; banco DOM preparado
sin competir con los navegadores de Reportar pago/Tracking/Costing.
Recurso liberado efectivamente a Nomina ctx_2b98b4b278b7 por msg_a83f6746fb99;
147/147 + lint + tipos ya cerrados, no se iniciara otra corrida.

## FUERA DE ALCANCE DETECTADO
Omisiones parciales y fallback de cajas ya existian: no se corrigen en este corte.
No se modifica ni se integra el trabajo de Reportar pago o movil.

## HANDOFF AL DIRECTOR
Allowlist y diferencias registradas antes de implementar en SDD-0687. Fuente
canonica de entrada en lib/shared/cifras.ts sin editar. Impacto documental: spec
y este handoff; no se promueven reglas nuevas de dinero, tasas o monedas.

SHA256 de logs:
- baseline-v2.log: c9aec05cfb10bbfb5804e59d0da52a6457cc53d520fee2b9628ebee5e2d687b5
- final-v3.log: 4bc876b2475a10f2cd5fd7c9fe031e2dbb61cd142ce27ec05412003fea3051b9
- types.log: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
