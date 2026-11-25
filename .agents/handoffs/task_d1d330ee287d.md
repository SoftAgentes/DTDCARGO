# OBJETIVO ORIGINAL

SDD-0687: eliminar mezcla de formatos anual/nominal en CRM, conservar anual
exacto como cadena y conteos/estados, corregir tres fallos del intento 1 y
fortalecer negativas por región, sin tocar defaults externos ni Referidos.
Tarea `task_d1d330ee287d`, dispatch `ctx_c7c2792ac5d2`, owner
`601cd3b5-7a19-40bb-9a00-866d7f4f4665`; base fija
`60d2a7a14925731f7df15b242b6d98fda4b8ceb1`.
Rama `SoftAgentes/rebrand-0687-crm-anual`, hijo propio en
`C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0687-crm-anual`.
Sin servicios, datos reales, DB, envíos, navegador, build, instalación ni publicación.

# COMPLETADO

Allowlist exacta de diez archivos registrada antes de editar: tres consumidores
CRM, sus tres suites, fixtures compartidos de prueba, suite de página real,
SDD y este handoff. Solo tres archivos de producto.

KommoBoardView (columna/tarjeta), KommoClient (fila) y DireccionTab (KPI y
contraste) pasan `es-VE` directamente a `formatAnnualUsd`, y `fmtNumeroPantalla`
a `billingStatus`, incluidos titles. Doce llamadas explícitas verificadas por AST.
No se convierte subtotalUsd a Number, no se localiza dos veces y no cambian
sumas/BigInt, deduplicación, estados, filtros, permisos o datos del DTO.
El nominal ya era venezolano por `fmtUsd`: mantiene su cálculo y guardas.

Inventario externo previo: FidelizacionClient aún usa default en-US; Referidos
Portal ya pide es-VE, Reportes y embarques-sin-facturar también; export CSV usa
`billingStatus` default con subtotalUsd canónico. No se cambia ningún default
ni esos consumidores. Sus hashes se registran en `estatica.json`. Fidelización
queda detectado fuera de CRM, no se presenta como corregido por este corte.

Antes/después SSR con componente real KommoBoardView y dependencias visuales
dobladas, helpers exactos reales y datos ficticios:

| DTO anual | ERP antes | ERP después | Nominal independiente |
|---|---|---|---|
| 9876.50 | $9,876.50 | $9.876,50 | $9.876,50 |
| 900719925474099312345.67 | $900,719,925,474,099,312,345.67 | $900.719.925.474.099.312.345,67 | $9.876,50 |

La cifra grande permanece exacta sin Number ni conversión monetaria. El estado
sin tasa se lee «Subtotal parcial · 1.200 facturas sin tasa» y no completo.
Ausencia de cruce/anual no cae al nominal; una fila nominal independiente se
mantiene visible sin certificar la otra. Cero anual conocido sigue `$0,00`.
El negativo anual conserva su signo U+2212; las guardas nominales conservan su
comportamiento histórico para precio cero/negativo.

Los tres fallos CRM del intento 1 son dos casos de annual-billing-page y uno
de KommoBoardView que buscaban /9,876/. Fuente recibida del integrador:
`LOCALAPPDATA/DTD-rebrand-evidencia/task_14e9c0a5a154/vitest-intento1-causas.txt`.
Se corrigen con expectativas venezolanas literales; negativas excluyen ambas
convenciones dentro de tarjeta/fila, sin usar el helper como oráculo del test.
Se preserva la prueba de lector real → analytics → página → consumidor.

# VALIDACIÓN

Evidencia local `LOCALAPPDATA/DTD-rebrand-evidencia/task_d1d330ee287d/`.

- `antes-ssr.json` y dos HTML: PASÓ reproducción de mezcla sobre producto base.
- `despues-ssr.json` y dos HTML: PASÓ con código actual, ambos importes en VE,
  incluida cadena mayor que MAX_SAFE_INTEGER sin pérdida de centavos.
- `estatica.json`: PASÓ, doce llamadas por AST, sintaxis TSX y hashes de siete
  archivos externos intactos. No sustituye tsc/lint ni pruebas DOM.
- Suites: PASÓ `final.json`, 100/100 en seis archivos, exit 0: tablero 13,
  worklist 14, Dirección 8, página CRM/analytics 11, helper exacto 29 y
  Referidos 25. Los tres fallos de formato del intento 1 quedan cubiertos y
  pasan en la suite de página real y tablero; negativas también pasan con VE.
- ESLint focal: PASÓ exit 0, cero errores y dos warnings preexistentes:
  Date.now en render de KommoBoardView y setState en efecto de KommoClient.
  Esas expresiones no se modifican; recibo completo `eslint.log`.
- Ventana usada tras cierre físico del verify del integrador, confirmación
  `msg_a23f9d97b38d` y recibo `msg_f7d12d6f9356` de inicio. Un worker y archivos
  seriales; sin ejecución de verify/build propia ni navegador.
- Cesión efectiva a Monetarios `ctx_3e18b1e6734b`: `msg_3018f326364d`; aviso
  directo a F18 `ctx_f8e178e521ed`: `msg_6d2a81e010f7`; integrador informado
  con `msg_81a004857416`. Sin más procesos de pruebas propios.

Dependencias existentes compatibles mediante junction al grafo de composición:
Vitest 5.1.0, React 19.3.1 y TS 6.0.3. El junction temporal del corte anterior
ya no tenía React; se reemplazó únicamente el enlace propio, sin instalación.
No se altera el árbol de dependencias compartido ni se copian env/credenciales.

NUM-01: cumplimiento en lectura localizada y separación de DTO/cálculo;
VIS-01: sin cambio de paleta, controles, layout o jerarquía. Riesgo R2.
Revisión React breve: imports directos, sin hooks, IO, efectos o estado nuevos.

# COMMITS

Commit selectivo local de producto/pruebas/documentación; SHA final y hashes
en `audit.json` de evidencia y mensaje de cierre. Sin push ni PR.

# PR / BRANCH

Solo rama hija arriba; sin push ni PR, merge o producción.

# PENDIENTES DE ESTA TAREA

Revisión independiente sobre SHA final y verify de composición posterior según
turno del Director; no queda implementación pendiente del corte CRM.

# FUERA DE ALCANCE DETECTADO

Fidelización conserva default en-US; corregirla sería otro consumidor autorizado,
no motivo para cambiar el default y afectar export/Referidos. El helper exacto
mantiene su compatibilidad en-US y las pruebas existentes lo cubren aparte.
Sin navegador, SSR/DOM no prueba disposición visual de página autenticada ni
el comportamiento de servicios reales. No se certifica verify global por estos
controles. No se corrigen otros fallos del intento 1 ajenos a CRM.
`dtd-cerebro pull --ff-only` encontró divergencia preexistente; no se modifica
su historia ni se publica desde este encargo local.

# HANDOFF AL DIRECTOR

Al cerrar el turno, revisar SHA y los negativos en sus regiones reales; conservar
el DTO decimal, el locale explícito y la independencia de nominal frente a anual.
