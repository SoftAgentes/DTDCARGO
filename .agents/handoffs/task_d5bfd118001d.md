# Serialización decimal sin locale

Owner f9a68a7b-89f7-47d0-baed-e59bc8e6d420; task_d5bfd118001d / ctx_3965d37491f0.
Hijo rebrand-0687-serializacion-decimal, rama SoftAgentes/rebrand-0687-serializacion-decimal.
Base bff988492ea70fc541f924f739258e023ee240a2; SDD-0687.

## OBJETIVO ORIGINAL
Eliminar dos altas de Intl conservando salidas CSV y precargas aprobadas,
con gate por identidad sin altas/bajas, sin cambiar el gate ni su manifiesto.

## INVENTARIO PREVIO
- cifras.ts parseMaquina valida literal: no serializa ni expande exponentes.
- fx.ts aDecimal es privado y convierte a bigint/escala para cálculos; no
  devuelve texto. Se conserva sin refactor ni cambios de fórmulas.
- annual-billing.ts centsUsd tiene escala fija de centavos: no coincide.
- No se encontró un serializador plano del number finito que conservara
  toda su forma corta. Se comparte solo ese contrato, no redondeo/ausencias.

## COMPLETADO
Implementado helper decimal plano compartido y adaptadores de CSV/precarga.
Sin cambios al parser, componentes, DTO, DB, cálculos ni literales humanos.

## FUENTES Y FIRMAS EXACTAS DEL GATE
- `scripts/qa/formato-salida-inventario.mjs`: analizar, firma por tokens AST,
  key(file|owner|method|signature), diferencias por identidad y multiplicidad.
- `scripts/tests/cifras-salida-contract.node.mjs`: primer contrato compara
  inventario real con frozen.sites de `scripts/qa/fixtures/formato-salida-base.json`.
- Alta 1: `lib/studio/export/comercial-csv.ts|tasaCsv|NumberFormat|3c691ff56beb06665dea97db`.
- Alta 2: `app/m/erp/entrada-gasto.ts|textoNumeroPrecargado|toLocaleString|229648ecc9a794116caa9dff`.
- Manifiesto congelado SHA256 F30DAFAB62B47571BF7B3AF999584BCEDE855F85425ECACE5AD064D20276D532.
No se cambia detector, localidad, clasificación, rutas ni manifiesto.

## CONTRATOS DISTINTOS
`numeroDecimalPlano` solo expande String(number) finito (forma de roundtrip
más corta), normalizando -0 a 0; no parsea texto humano, no redondea, no
valida rangos. Precarga conserva -0 y sentinelas NaN/∞/-∞ anteriores.
CSV conserva su fallback no finito a 0.00, ausencia vacía y escala 2..8,
redondeando decimal mitad lejos de cero como el Intl aprobado. Signo negativo
se conserva si una tasa negativa pequeña termina como -0.00; -0 original
sigue 0.00. La precarga heredada fuera de escala sigue visible e inválida,
sin hidden canónico; editar por teclado/pegado conserva el literal nuevo.

## VALIDACIÓN
- Baseline real bff988492: 86/86 contratos CSV/formulario PASO, exit 0.
  Los mismos tests con fuente candidata: 86/86; más 14 contratos del helper,
  resultado final 100/100 en tres archivos, exit 0. Un worker concurrente
  (--maxWorkers=1, --no-file-parallelism), sin servicios ni navegador.
- Identidad base: exit 1 esperado; exactamente las dos altas anotadas,
  multiplicidad 1 cada una, retirados=[]. Identidad final: exit 0,
  nuevos=[] y retirados=[] frente al mismo frozen.sites.
- Contrato real Node del gate: 8/8, sin skips, exit 0; incluye mutantes
  de introducción/retiro, alias, sombras y referencia ICU.
- Tipos y ESLint focales: exit 0; docs/governance/components canónicos: 0.
- CSV: csv.reader independiente, fila completa y otras columnas invariantes;
  identidad contra Intl aprobado con tasas extremas, ausencia, no finitos,
  cero/-0, empate y ambos lados de redondeo, signos y magnitud permitida.
  El literal 0.00000001 se mantiene; dinero no cambia.
- Precarga: conserva toda la escala recibida; 1.234567891 como tasa y 1.005
  como dinero siguen visibles e inválidos, con razón decimales y hidden vacío.
  Teclado 12,50000000 y pegado 12.50000001 mantienen texto nuevo intacto
  en CampoNumeroGasto real y entregan FormData/extraerNumerosGasto correctos.
- Helper: 407 valores finitos deterministas con roundtrip, incluidos extremos
  IEEE-754 y magnitudes; son aserciones dentro de un caso, no 407 tests.
  Se comprueban expansión sin e/miles y representaciones cortas exactas.
- hash del manifiesto y diff de fuentes del gate: sin cambios contra base.
- NO EJECUTADO por alcance: verify/build general, browser/PDF/descarga real,
  DB, servicios, envíos, migraciones, push y publicación.

Recibos no versionados en output/decimal: resultado.json con comandos/exits y
duraciones, logs, firmas-base.json, identidad-base.json e identidad-final.json
con inventarios completos, run.py, identidad.mjs y tsconfig.json focal.
run.py restaura fuentes candidatas en finally tras el baseline. SHA de entrega
y hashes de fuentes/recibos quedan en output/decimal/entrega.json tras commit.
Dependencias reutilizadas por junction de packing-proveedor-portal, lock
SHA256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D
identico; sin instalación ni copia de env. Node 24.22.1, Vitest 5.1.0.
RAM libre previa: 7426792 KiB.

## GOBERNANZA E IMPACTO DOCUMENTAL
Cumplimiento: SDD/allowlist previa, FRM-01 conserva literal y error real del
campo, formatos de máquina separados de presentación humana. No aplica:
controles visuales nuevos y auditoría de escritura (sin nuevos componentes ni
escrituras). No se crea excepción de gate. Riesgo: R2 de serialización;
revisión independiente antes de integrar. Spec/handoff documentan el delta.

Incidencias de preparación: un node -e perdió comillas en PowerShell; se
reemplazó por archivo .mjs. Un destinatario de coordinación incorrecto fue
rechazado sin entrega; el destinatario de CN/Despacho se verificó y el de
Comprobante se confirmó por mensaje, corrigiendo el ID previo no verificado.
No se usaron esos fallos como evidencia de producto ni de liberación.

## COMMITS
Entrega local registrada en output/decimal/entrega.json después del commit.

## PR / BRANCH
Sin PR/push; SoftAgentes/rebrand-0687-serializacion-decimal.

## PENDIENTES DE ESTA TAREA
Revisión independiente y composición por Dirección; no hay publicación.

## FUERA DE ALCANCE DETECTADO
La frontera number no recupera dígitos perdidos antes del DTO (ya documentada
en el corte CSV anterior). dtd-cerebro: pull --ff-only rechazado por divergencia;
no se reconcilió historia compartida ni se hizo push.

## HANDOFF AL DIRECTOR
CN/Despacho liberó físicamente por msg_ba724b95d6a7 antes del banco.
Cierre propio efectivo y cesión directa a Comprobante ctx_f5176f983e52
por msg_ba2b3242d08e; copia a Dirección msg_c72757a9fd64.
No quedan procesos propios; solo cierre Git/documentación estática.
