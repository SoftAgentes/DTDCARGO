# task_71f0d2b4c0ce — composición Nómina F11 y Portal F10

## OBJETIVO ORIGINAL

Continuar en hijo local aislado desde `13f4609161a26886b906058b885028f445072037`, sin repetir merges presentes. Integrar las cabezas locales APPROVED Nómina/F11 `90952f4d7cd3b25d02c76b9af001cf499f6528b1` y Portal F10 `49c5f6c19d350c4e3facfac22de6f6cec2315a0b`, revalidar inventario/ancestros/blobs y ejecutar solo los contratos de estas adiciones después del relevo ligero. Sin verify global ni navegador por inferencia.

## COMPLETADO / PROCEDENCIA

Owner `50114a64-b830-43fd-b352-02f14811a1c4`. Hijo Orca `rebrand-qa-nomina-portal`, rama `SoftAgentes/rebrand-qa-nomina-portal`, base exacta13f. Claim y guard propios adquiridos antes de editar. Se comprobó que ninguna de las dos cabezas era ancestral de13f y que no existía otra rama con ambas. Los padres de once y ocho cabezas se conservan, al igual que el original60d2 y su recibo.

| Fuente exacta | Base común con13f | Delta | Merge local |
|---|---|---|---|
|90952f4d7cd3b25d02c76b9af001cf499f6528b1|d31753859d5a854435bf0c2c71ddf529d0227d68|37 rutas|5d18c2889010d6f5f7d3f88b752604a0c5ade759|
|49c5f6c19d350c4e3facfac22de6f6cec2315a0b|181e839bd4c9052bb5f042c4067e2eb7a5f4bee8|5 rutas|fa17dc92690be0b48166e7fbebc50c5f9552f34b|

No había cambios previos de producto/tests afectados entre cada base y13f. Nómina solo pidió resolver el apéndice de spec0688: se conservaron ambos bloques completos, sin ours/theirs ni reimplementación. Portal entró limpio con su adenda F10 separada. Cero líneas añadidas de la spec ausentes al comparar en UTF-8 explícito. Se conservaron bytes/BOM de las fuentes aprobadas, sin corregirlos incidentalmente.

Cotejo Git propio:41 blobs de las adiciones idénticos a fuentes, incluidos PNG y JSON de evidencia de Nómina, handoffs y adenda Portal. Compuesto completo:13 cabezas ancestrales,128 pares de blobs fuera de las specs compartidas, todos idénticos. Se preserva la diferencia intencional de las specs agregadas. Fuentes y comparaciones exactas en `fuentes-dos.json`, `blobs-dos.json`, `fuentes-compuesto.json`, `blobs-compuesto.json` bajo evidencia de esta tarea.

Inventario AST completo propio PASÓ: `nuevos=[]`, `retirados=[]`, exit0. Baseline, helper `lib/shared/cifras.ts` y lock no cambiaron. No se regeneró inventario ni se aceptaron altas compensatorias. El análisis estático no representa aceptación visual ni de lector.

## RECIBOS RECIBIDOS Y LÍMITES

Nómina/F11 trae109/109 sobre el compuesto01c453399, recibo documental90952f4d7; tamaños/pies y guarda de cambios efectivos conservados. Las18 instancias medidas y los PNG/JSON pertenecen al autor. No hubo navegador de la combinación F11 en ese recibo y no se atribuye aquí.

Portal trae7/7 del autor con runtime4.1.12 según su nota histórica, más repetición independiente del Director7/7 conVitest5.1.0/lock coincidente en `LOCALAPPDATA/DTD-rebrand-evidencia/0688-f10-portal-feedback/revision-49c5f6c19/resultado.json`. Se leyó ese JSON y confirmó7pasadas/cero fallos/cero omitidos. La nueva ejecución propia debe mantener separado cada origen del resultado. Portapapeles usa dobles, nunca clipboard del sistema; acciones de lección son simuladas, no backend real.

## RELEVO / DEPENDENCIAS

Director msg_501fafc0d77a autorizó Git/inventario y exigió esperar diagnósticoctx_c91bed0646eb para dependencias/contratos. Contabilidad entregó su turno enmsg_f05f1410f3bd; diagnóstico cerró efectivamente enmsg_956aa0df0dc8:63/63,84s y sin procesos propios. Solo después se inició instalación.

`pnpm install --offline --frozen-lockfile`:PASÓ exit0,57,7s,pnpm11.19.0. Directorio node_modules propio real, no junction; sin envcopiado ni modificación de otro hijo. RAM10GiB/disco26,39GiB antes de instalar. Lock antes/después idéntico SHA256 `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`. Versiones propias:Node24.22.1,TypeScript6.0.3,Vitest5.1.0,React19.3.1,Next16.4.6,Playwright1.65.1.

## VALIDACIÓN — tanda prevista en SHA limpio

Después de este commit se fija target-final.txt; HEAD no se moverá durante la tanda. Un solo banco serial `--maxWorkers=1 --no-file-parallelism`, reporters default yJSON, únicamente seis archivos:

- `app/studio/(app)/nomina/_components/borradores-piloto.test.tsx`
- `app/studio/(app)/nomina/_components/__tests__/conservar-lo-escrito.test.tsx`
- `app/studio/_components/ui/ConfirmDialog.test.tsx`
- `app/studio/_components/ui/DateField.test.tsx`
- `app/studio/(app)/nomina/_components/__tests__/paneles-tamanos-pies.test.tsx`
- `app/portal/feedback-0688.test.tsx`

Denominador recibido:109 Nómina y7 Portal; no afirmar resultado propio hasta cierre. Se medirán cierres/borrador/cambio efectivo, foco y teclado de confirmación, contratos de tamaño/pie y recuperación de lección/copia con acciones/clipboard simulados. Avisosact existentes se conservan. No se repiten el banco427, otros consumidores, correo, SQL, build ni verify. Checks documentales de consistencia y diff se registran aparte, no como tests de producto.

Resultados posteriores a este archivo se guardan fuera del worktree para conservar el SHA medido: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_71f0d2b4c0ce/cierre.md` y `recibo-final.json`, con target/exit/HEAD posterior, lista de archivos, JSON de Vitest, logs, versiones y huellas. Al escribir esta nota el banco aún NO EJECUTADO.

## COMMITS / PR / BRANCH

Dos merges normales y handoff propio, sin push ni PR. SHA efectivo en target-final.txt externo para evitar autorreferencia. Original60d2, f842 focal verde y13f candidato anterior conservan sus estados históricos; no se mueve ninguna otra rama/worktree.

## PENDIENTES / FUERA DE ALCANCE DETECTADO

15 E2E de Tarifas se conservan como recibo anterior aprobado994cba804; NO se repiten ni se atribuyen al nuevo SHA porque no hay relevo de navegador. Visuales/lector, navegador de F11 compuesto y QA visual Portal continúan pendientes. Ficha/Campo siguen proposed. Ledger externo,timeout600s y85a reloj/entorno siguen separados; ningún verify global nuevo se autoriza por este focal. La nueva cabeza humana contable918cc096f solo fue entregada para revisión y NO se integra en este corte. No seeds,DBremota,cola,envíos,migraciónreal ni clipboard real. Sin instalación ni escritura sobre vínculos ajenos, sin alterar recursos en uso.

## HANDOFF AL DIRECTOR

Entregar SHA limpio con estados propios, recibos fuente y límites diferenciados. Al terminar se comprueban procesos propios/HEAD/lock y se libera el claim después de escribir; ninguna limpieza de recursos ajenos. Futura ejecución global requiere decisión y turno específicos.