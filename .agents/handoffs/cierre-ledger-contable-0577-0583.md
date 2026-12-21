# Cierre del registro de migraciones contables 0577 a 0583

## Objetivo original

Cerrar en Git la espera técnica de las siete migraciones contables ya aplicadas. La rama de cierre es codex/cerrar-ledger-contable-prod-20261216 sobre main 7b03a765, que incorpora el cierre 0573 de la PR #886. Se reutilizó el candidato 52f5506b. Aplican las SDD 0546 y 0561 y las referencias 0039, 0071, 0105, 0488 y 0489.

## Completado

Se contrastó la lectura de solo lectura del ledger de producción, levantada el 16 de diciembre de 2026 UTC, con los blobs de Git. Cada nombre devolvió una sola fila y los siete MD5 y tamaños coinciden exactamente. La versión representa la hora de registro en UTC. Los cinco recibos de aplicación del 15 de diciembre también quedaron registrados en el expediente del corte de `86abc404`.

| Migración | Versión del ledger | MD5 | Bytes |
| --- | --- | --- | ---: |
| `0577_recepcion_compra_cxp_atomica` | `20261215221625` | `4a301a03990737e84f8a9b00ff3e5ca2` | 11251 |
| `0578_cobro_manual_idempotente` | `20261213193406` | `9e065db381647c6e39e73462e171ed59` | 12369 |
| `0579_causacion_anulacion_compra_cxp` | `20261215221645` | `32f596452a874299264b20aef752f63b` | 25552 |
| `0580_gastos_destino_contenedor` | `20261214161145` | `04ce1f0b7a69ae6549ae7ca26dc34a30` | 5599 |
| `0581_cobro_manual_posteo_recuperable` | `20261215221656` | `535d8952916a6fe512b458eb416cc075` | 23600 |
| `0582_cuenta_pagadora_orden_proveedor` | `20261215221714` | `91a9228ce7395e6b6551706aeffa461e` | 1290 |
| `0583_integridad_conciliacion_bancaria` | `20261215221724` | `34691be7538bafa2cb36c64e3e294072` | 4679 |

Se repitió la lectura de producción y se confirmaron MD5, bytes y SHA256 contra los blobs de main y el candado propuesto. La lectura original y su conciliación quedan en el expediente local `proximo-despliegue-a8e82c28` bajo `DTD-verify-evidencia`. Los recibos de los cinco trabajos del 15 están en las carpetas `apply-0577-dtd-cargo-20261215T221624Z`, `apply-0579-dtd-cargo-20261215T221644Z`, `apply-0581-dtd-cargo-20261215T221655Z`, `apply-0582-dtd-cargo-20261215T221713Z` y `apply-0583-dtd-cargo-20261215T221723Z` de `/srv/ops/evidencias`. La fecha del sello indica la lectura de cierre. Las aplicaciones tienen su propio registro de autorización e integración.

El comando `retirar-espera.mjs` retiró siete esperas y cinco declaraciones de degradación y agregó siete sellos `ledger.exacta`. Las SDD de destino de gastos, Compras, Cobros, Tesorería y Conciliación enlazan esta evidencia. Los SQL conservan sus bytes originales. Las pruebas de degradación siguen cubriendo la falta de contrato, porque ejercitan las respuestas de sus dobles y no el estado del baseline.

## Validación

- PASÓ el candado en el candidato local. Hay 565 sellos, cero esperas y cero archivos nuevos sin sellar. Las 23 pruebas del candado pasaron, incluidos los controles por contenido, borrado y renombre.
- PASÓ la comprobación de símbolos, con cero rojos y cero amarillos.
- PASARON numeración, índice de documentación, gobernanza y comprobación del diff.
- PASÓ la comparación exacta contra la base para los SQL de migración, los contratos SQL y el código de producto. El cierre se limita a registro y documentación. El CI oficial y el build quedan para la PR de cierre.

## Commits

El commit que contiene este documento conserva la base de Facturación 0573 y agrupa las siete entradas exactas en una unidad de registro.

## PR y rama

Candidato local en `codex/cerrar-ledger-contable-0577-0583`, pendiente de publicar como cierre técnico. La base debe conservar el cierre de 0573 cuando el Director decida el orden de integración.

## Pendientes de esta tarea

Revisión independiente y CI oficial en la cabeza publicada. El cierre de registro no autoriza una nueva aplicación ni cambios de alcance en la release posterior.

## Fuera de alcance detectado

La activación de la recepción transaccional de Compras y la decisión sobre pagos antes de causar conservan su procedimiento operativo. Este corte no incluye cambios de flags, permisos, datos, SQL en el servidor ni despliegue.

## Handoff al Director

El diff contra main conserva intactos todos los SQL, contratos y código de producto. Quedan revisión independiente y CI de la PR.
