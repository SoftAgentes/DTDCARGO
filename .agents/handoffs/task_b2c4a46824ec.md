# SDD-0688 · vigencia y capa superior · task_b2c4a46824ec
Owner: 68b503fc-b665-4998-a912-18a4e22931c7.
Rama: SoftAgentes/rebrand-0688-paneles-academia. Base: 050d5232f.
Alcance: CourseEditor, predicado existente exportado, fixture/arnés, spec y este handoff.
Coordinación del Director recibida: exportar isTopmostDialog; Clientes conserva Escape en su rama.
Sin push, instalación, servicios reales ni verify pesado.

## OBJETIVO ORIGINAL
Evitar sobrescritura por respuesta vieja y toma de foco por editor cubierto.
## COMPLETADO
Versión monotónica compartida entre carga inicial y refresh; respuesta obsoleta se ignora.
Cleanup invalida peticiones al desmontar; key por courseId reinicia estado y ámbito al cambiar curso.
Fallback local reutiliza isTopmostDialog existente: hook solo cambia una línea export, sin selector paralelo ni cambios de Escape.
## VALIDACIÓN
Arnés --nested conserva los 14 casos previos y error inicial, y agrega ambas órdenes de respuestas, cobertura hermana/descendiente, cambio de curso y desmontaje.
Adaptador controla resolutores por solicitud y devuelve copias; evidencia del transporte simulado, no del orden de Server Actions con Next actual.
Pendiente recibo final sobre SHA limpio.
## COMMITS / PR / BRANCH
Commits locales en rama propia; sin PR/push.
## PENDIENTES DE ESTA TAREA
Corrida final, revisión y gates con turno.
## FUERA DE ALCANCE DETECTADO
No se toca Clientes ni autenticación/permisos ni servicios reales.
## HANDOFF AL DIRECTOR
Coordinar exportación con la rama de Clientes; algoritmo de capa superior sigue siendo único.

Primer recorrido ampliado PASÓ: 14 casos previos, error inicial y 6 regresiones nuevas; reporte academia-hidratado-jfoXzZ. Vitest focal PASÓ 30/30 (contrato y hook), serial con un worker. Pendiente recibo sobre commit limpio.

## Límites y procedimiento final
Ejecutar serialmente `node scripts/academia-paneles-fixture.mjs --nested` para casos anidados/regresiones y sin flag para formularios independientes. El arnés genera SSR e hidrata componentes reales en servidor efímero, sin Next ni servicios reales. Cada corrida produce su directorio único y report.json con SHA/hash de fuentes.
Las dos órdenes de respuesta se controlan en el adaptador; no se afirma que Next actual entregue respuestas en ese orden. La protección es independiente de ese transporte.
Las pruebas nuevas cubren ambos órdenes A/B, control enfocado retirado bajo hermano modal, subpanel descendiente, cambio de curso con solicitud pendiente y desmontaje con solicitud pendiente. La vigencia también cubre la carga inicial al compartir contador y cleanup.
No se modificó Escape: único diff del hook es exportar isTopmostDialog, con aprobación/coordinación del Director. No se afirma validado el recorrido combinado con la rama de Clientes.
PASÓ git diff --check; NO EJECUTADO verify/build/CI ni servicios/producción. Pendiente revisión e integración coordinada.

## Recibo anidado final
PASÓ exit 0 sobre código limpio 57bfd3374967bb3e47ab1e9b523c329aa5271dae: 14 previos, error inicial y 6 regresiones. Reporte: C:/Users/AKXGEN~1/AppData/Local/Temp/academia-hidratado-ZWcFbu/report.json. Estado: pendiente recibo de formularios independientes y cierre documental.
[
    {
        "order":  [
                      1,
                      2
                  ],
        "latest":  "B"
    },
    {
        "order":  [
                      2,
                      1
                  ],
        "latest":  "B"
    },
    {
        "cover":  "hermano",
        "lowerStoleFocus":  false
    },
    {
        "cover":  "descendiente",
        "lowerStoleFocus":  false
    },
    {
        "courseChange":  "vigente"
    },
    {
        "unmounted":  "ignorado"
    }
]
- scripts/fixtures/academia-paneles.tsx: caa6adc137dde83d368a2b30f221171783fe370a956fd9d8cb4f58b2bf02b9cd
- app/studio/(app)/academia/_components/CourseEditorDrawer.tsx: d58100ad9d089f4dac29c6eb14a6d56eea3de36b29d2ebc07ae96857cdeb7d3a
- scripts/academia-paneles-fixture.mjs: 87ab93b73428a060e58b5ede15217bcbb615f18ce6e2229005b67205eb9321d5
- app/studio/(app)/academia/_components/CohortDrawer.tsx: e741ceb7bd76bb280b99eefbe199164d729792b67e8f632322f61812955bed30
- app/studio/(app)/academia/_components/CourseDrawer.tsx: 2bc6b9385913e2f9faf9692e300cef40852942996ec0e345f7fe84332b8e88a3
- app/studio/(app)/academia/_components/EnrollmentDrawer.tsx: 2b76440c92c5b2e464e8906384d82aa5fb331206492e4f217205114aa79816c5
- app/studio/(app)/academia/_components/LessonDrawer.tsx: 066d1cd0292e5ac3cdc991b8bd2434241e89155c576079af2519544af629ba93
- app/studio/(app)/academia/_components/ModuleDrawer.tsx: f2be5a9f004281a37cdce3301173c6577c3f3a092b9c8ef80fc09e462a2ba4d0
- app/studio/_components/ui/drawer/useDialogA11y.ts: 57be3393590c01da5ccc62a0d9f3ad206f72b69a4de1e8b2014904a3f8910438
- app/studio/_components/ui/drawer/DrawerShell.tsx: b3ca1ca5e8e286f3a61a2823b0c1667e4f5e2b25055ac23335c2e52f15183f9f
- app/studio/tokens.css: c27c9c987ba0bec310e68a848a488d0aafb460a23765af16d50f9a3789f363f7
- app/studio/studio.css: 477c6570532b28afd4d63b3270fd6d806a1714fa4d9c21171134687b4b9ae194
- lib/font-files/nunito-sans-latin-wght.woff2: 29e3890496844a9ea81975c52771c587c872b4eb317026422d1995b88d21b57d
- lib/font-files/sora-latin-wght.woff2: fa26406eeda9a3c6ec3d9ea8813c3045d6dc755e30c716d5c094e8ef43be5a7f

## Cierre
PASÓ formularios independientes sobre 57bfd3374967bb3e47ab1e9b523c329aa5271dae: 14 escenarios, 42 restauraciones, cero pageerror, sin recorte; reporte C:/Users/AKXGEN~1/AppData/Local/Temp/academia-hidratado-mYcEYs/report.json. Fuentes de código idénticas al reporte anidado; solo documentación cambió durante las corridas finales. PASÓ Vitest focal 30/30 (antes de commit, mismas fuentes). Estado final: lista para revisión. Commit documental posterior registra estos recibos sin modificar código probado.
