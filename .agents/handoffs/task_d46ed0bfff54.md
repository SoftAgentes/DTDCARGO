# SDD-0687 · conteos de CargaDelEmbarque

Owner/sesión d4c09a58-b40f-41c6-9022-bfbdb13083ec. Hijo Orca `sdd-0687-carga-conteos`, rama SoftAgentes/sdd-0687-carga-conteos, base 958e89119b00b9bb1c8bed0eae86e67328a27c2a. Guard OK y claim propio; rama anterior de ejemplos conservada.

## OBJETIVO ORIGINAL

Agrupación aprobada de cajas y revisión de kg/CBM del encabezado y previews de corregir/partir. Cero/uno/miles/ausencia, unidades, decimales y códigos literales; conservar inputs, permisos y privacidad. Fixture sin mutaciones reales, entrega local sin push.

## DEPENDENCIA COORDINADA

ctx_d5ff3093f859 confirmó `fmtNumeroPantalla(n:number, opciones?:Pick<Intl.NumberFormatOptions,'minimumFractionDigits'|'maximumFractionDigits'>)` en lib/shared/cifras.ts, commit 4f182686ef1487555988625fb7cdb2bda4b0ec55. No está en la base; no se copia ni se cherry-pickea su commit con consumidores ajenos. Fixture cargará explícitamente el módulo inmutable real; integración central debe aportar esa dependencia antes de validar el conjunto. Consumidor resuelve ausencia; máximo 0 cajas y 2 kg. CBM conserva helper existente.

## COMPLETADO

`fmtCajas` y `fmtKg` consumen fmtNumeroPantalla con máximo 0 y 2 decimales respectivamente. Las seis llamadas existentes de presentación se benefician sin modificar JSX, acciones ni estado: encabezado, antes/después de corregir, total inicial de partir y partes original/nueva. `fmtCbm` permanece idéntico: formatCbm hasta 4 decimales, sin relleno y con m³. Se conservan null/undefined como raya, cero válido y singular «1 caja». Agrupar no cambia magnitudes ni identificadores.

## VALIDACIÓN

- PASÓ guard y claim en hijo sobre base exacta. Diff de producto: únicamente import del helper y dos formateadores; inputs, callbacks, permisos, privacidad y JSX intactos.
- PASÓ comprobación ligera ejecutando los formateadores extraídos del código real, transpilen TypeScript a VM: base `1234 cajas` junto a `1.234,5 kg`; corregido `1.234 cajas`, cero, uno, null/undefined, kg decimal y CBM `0,0012` / `1.234,5678`. Un primer comando falló por codificación de literales Unicode en stdin de PowerShell; se repitió con escapes y pasó. No fue fallo del producto.
- PASÓ `node scripts/carga-conteos-fixture.mjs`, exit 0: 28 casos (7 escenarios × claro/oscuro × 1280/320), más 3 gates. Cada caso comprueba encabezado real, aviso antes/después de corregir y texto inicial de partir; 20 casos con magnitudes presentes comprueban ambas partes y códigos de cajas. Ocho casos de ausencia devuelven `parts:null` y comprueban que no aparece el motivo de confirmación. No se fabrican partes numéricas nulas fuera del contrato.
- Matriz: 0, 1, 1234, null, undefined, cajas 1234 + CBM 1234.5678 + kg 1234.56, y 1 caja + CBM 0.0012 + kg 1234.5. Salidas por ejemplo: `1.234 cajas · 1.234,5678 m³ · 1.234,56 kg`, `1 caja · 0,0012 m³ · 1.234,5 kg`, `— · — · —`. No se agregan decimales de relleno a las lecturas. Cajas son conteos enteros del dominio; no se habilitan fracciones en inputs.
- Payload separado del texto mostrado: previewSplitShipment recibe `['id-001234','fixture-client',{boxes:1234,cbm:1.234,weightKg:1234.5}]`, mientras la lectura agrupa cantidades y conserva unidades. previewCorrectShipmentMeasures conserva id y valores iniciales reales capturados en recibo. Nunca se pulsan los botones finales; todos los doubles de escritura lanzan error si se invocan. Solo se registran las dos consultas de preview en memoria por caso.
- Datos de respuesta de preview son sondas de presentación, incluidos cero y otras fronteras: no validan aritmética ni reglas de una partición. La misma magnitud en original/nueva está elegida para acreditar cada proyección visible, no para simular una partición físicamente válida. Ninguna RPC ni consulta a servicios fue ejecutada.
- Códigos literales acreditados: `CONT-001234`, `ENV-001234`, `ENV-001234-B`, `DTD-001234`, `CAJA-001234`, `00001234`; los argumentos conservan `id-001234`. Sin separación de miles aplicada a identificadores.
- Gates de componente: modo lectura sin inputs ni botones; sin ver nombres no monta «Partir»; fuera del contenedor no monta «Partir» y encabezado omite cajas. No acredita RBAC de página ni servidor, que no se modifica.
- PASÓ ESLint focal del componente y fixture TSX, node --check del runner, docs:check, governance:check, components:check, diff --check. No hubo verify general, build, tsc global, CI ni producción. La base aislada no tiene el helper: no se declara compilable por sí sola antes de integración de la dependencia.
- `governance-check`: NUM-01 v1.2 cumplimiento en presentación y conservación de canónico; VIS-02 v1.0 cumplimiento de tipografía/códigos existentes; CMP-01 no se cambia madurez ni se agrega componente; acciones/permisos no aplica a este diff. R1 presentación, gate siguiente revisión e integración con helper. El validador del plugin cacheado FALLÓ «policy-registry.json está desactualizado»; gates normativos del repo PASARON. No se alteró el plugin.

Recibo final: `%LOCALAPPDATA%/DTD-rebrand-evidencia/0687-carga-conteos/task_d46ed0bfff54/resultados.json`, SHA-256 de componente, CBM, runner, fixture y helper real. 48 PNG; temporal `carga-conteos-ACvp09`. Revisión visual directa: corregir con decimales en claro 1280, partir con decimales oscuro 320 y corregir con ausencia claro 320. Resto tiene aserciones y capturas, no se declara inspección manual de cada PNG. Fuentes locales y CSS reales, navegación/búsqueda/preview adaptados en memoria, toda salida de red fuera del origen local bloqueada. Cache y salidas en TEMP, dependencias vía junction autorizada sin instalación.

La dependencia de cifras.ts en d26527ee9 tiene blob `cf946f4a8e10921be206870f81cbd446e9fd36a8`, idéntico a 4f182686 probado: diff entre ambos archivos vacío. No se copió ni cherry-pickeó trabajo ajeno. Recibo identifica explícitamente el overlay inmutable del fixture.

## COMMITS / PR / BRANCH

Commit local del consumidor + SDD + fixture + handoff sobre 958e89119; SHA comunicado al Director al cierre. Rama SoftAgentes/sdd-0687-carga-conteos. Sin push, PR ni integración. Rama de ocho ejemplos preservada intacta.

## PENDIENTES DE ESTA TAREA

Ninguno de implementación del consumidor. Director debe reunirlo con helper ya integrado en d26527ee9 y verificar el conjunto; la prueba local usa esa dependencia real por overlay, no acredita el checkout base sin ella. SDD global conserva estado approved: no se cierra toda la fase.

Impacto documental: allowlist de SDD y este handoff; no nuevas reglas. Turno cedido explícitamente por Cobranzas y liberado al Director para Ficha tras fixture y ESLint.

## FUERA DE ALCANCE DETECTADO

- En captura de Partir a 320, los inputs se recortan por el lateral derecho y el pie no queda visible a 960 de alto. JSX/CSS de ese formulario no cambiaron en este diff; no se acredita resolución móvil del modal ni se modifica layout sin encargo.
- Pull --ff-only de dtd-cerebro falló por divergencia; historia preservada. Nota de aprendizaje sobre overlays pendiente en buzón para publicación por Director.

## HANDOFF AL DIRECTOR

Revisar el consumidor sobre su base exacta con helper compartido ya reunido; usar recibo con huellas y reconocer overlay. No confundir textos de preview con valores canónicos, ni aserciones de presentación con validación de partición, RBAC o producción. Mantener separado este commit del trabajo de ejemplos.
