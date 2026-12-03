# SDD-0687 · PR 2/4 · Cobro Studio

## OBJETIVO ORIGINAL
Registrar cobro y abonos de Facturación y Cobranzas en USD conforme §25, sin modificar RPC, PR 3 ni PR 4.

Owner y sesión: b67a7c94-9900-4981-92f4-98036d3b5d5a. Task task_3b4423aae294, dispatch ctx_ed92cdf8ab0c.
Ruta: C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0687-cobros-2-studio.
Rama: SoftAgentes/0687-cobros-2-studio. Base: 3a51d1697a48c8413fbc767fe3683c9ea3939d97.
Permisos: implementar, commit, push de esta rama y PR a main; sin merge, deploy, migraciones ni datos reales.
Allowlist: las diez rutas del encargo, sin ampliaciones. Dependencia: cálculo compartido ya presente en base.

## COMPLETADO
- Formularios reutilizan NumericInput y saldoParaCobroEnDolares; muestran saldo USD, CNY/VES original con aviso sin tasa o residual; bloquean saldo no cobrable.
- Unidad aditiva amountCurrency preserva llamadores existentes sin señal; servidor usa moneda/tasa/total/pagado de lectura autenticada para montoDeFacturaDesdeUsd.
- Validación de cuenta, pagador, fecha, permisos de acciones y RPC existentes conservados.
- Impacto documental: project-rules actualiza adopción de §25 por estas dos superficies; spec general no se marca done porque faltan PR 3/4.

## VALIDACIÓN
- PASÓ: tipos (tsc --noEmit), pruebas focales servidor/cálculo 94 en corrida inicial y 12 del servidor tras ampliar sin-saldo; UI 9 con envío de unidad en ambos formularios.
- PASÓ: sdd:check, docs:check, governance:check, components:check; git diff --check.
- verify canónico: INCOMPLETO, detenido durante suite global por recursos (memoria libre medida 863252 KB con otras corridas simultáneas). PASÓ harness (396, 5 SKIP), lint, rsc-boundary, typecheck y edge-functions. Test global, SQL, e2e y build NO COMPLETADOS; no se presenta como verde. Log local: %TEMP%/0687-pr2-verify.log. Solo se detuvo el árbol propio: verify PID 1276, padre PowerShell 22476, ambos identificados por comando con el log de esta tarea.
- UI-CHECK aplicado inline según .claude/commands/ui-check.md: componentes y tokens conservados, labels y avisos explícitos; sin anchos nuevos. Revisión de DOM con Testing Library; navegador/contraste/zoom móvil NO VERIFICADOS.
- Gobernanza: cumplimiento del cálculo y validación de negocio en servidor (FRM-01), límite de tenant y permisos existentes conservados (AUD-01/02); sin nuevos datos personales, políticas legales no aplican.

## COMMITS
Implementación: 7c2ccdf00. Fixtures y sin-saldo: b07c9fe9d; SHA final del handoff se entrega por worker_done.

## PR / BRANCH
https://github.com/SoftAgentes/DTDCARGO/pull/878 (borrador por validación global incompleta; CI NO EJECUTADO en borrador según SDD-0621); revisión previa obligatoria por montos.

## PENDIENTES DE ESTA TAREA
Completar verify en ventana con recursos, pasar PR a ready para CI y revisión independiente del Director antes de integrar. No hubo ampliación de allowlist.

## FUERA DE ALCANCE DETECTADO
Límite de RPC: 0467 bloquea factura FOR UPDATE y rechaza p_amount mayor al saldo vigente; no recibe USD ni snapshot de saldo/tasa para recalcular la conversión bajo lock. Un pago concurrente que reduce el saldo por debajo del convertido se rechaza sin asiento. Si aumenta el saldo (anulación), el monto convertido se aplica como abono y fullyPaid viene de RPC. Si reduce el saldo pero aún admite el monto, puede cambiar la condición de liquidación/residual representable; no se garantiza ida y vuelta respecto a un cambio concurrente de tasa. La edición de la RPC exige otro alcance; no se modificó ni se afirmó una prueba real de carrera SQL.

## HANDOFF AL DIRECTOR
Revisar PR de este tramo; no integrar PR 3/4 en su diff. Evidencia de concurrencia local es stub de rechazo de RPC, más inspección de 0467 líneas 205–246, no corrida en DB real. La memoria compartida de negocio mantiene una descripción anterior al addendum §25; prevalece la spec vigente del repo.
