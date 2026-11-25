# Preparación Git F15 + F16/F17

Owner/sesión `68b503fc-b665-4998-a912-18a4e22931c7`; task `task_7ea5e3f7d772`; dispatch `ctx_3d88e38e6a87`.
Hijo `rebrand-0688-componer-f15-f17`, rama `SoftAgentes/rebrand-0688-componer-f15-f17`, base `e58f5affaf68cb842ada5b05ee7f34428d9e202a`.

Allowlist previa de preparación propia: este handoff, una adenda en SDD-0688 y `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.copia-contenedor.test.tsx`. No editar producto ni pruebas previas. El merge incorpora F15 aprobado con sus fuentes/documentos sin reescritura. Preparar el caso no autoriza ejecutarlo; Director asignará un único foco después de incorporar la reparación de tipos de pruebas de Embarques.

Estado: merge normal `f55bf7317dd6a179e99b0e6560dc0f2ec0465bdc`; primer padre e58f5affa y segundo 36ee9779ca11f5e22f63e8f497e7858ed5a46661. Único conflicto aditivo en apéndice SDD: ambos lados conservados completos. Ninguna instalación, suite, typecheck, navegador, build o verify ejecutado.

## Cotejo Git y procedencia

Cinco blobs F15 idénticos a 36ee9779c:

| Archivo | Blob |
|---|---|
| app/studio/error.tsx | dcdf1bd2c91334e8cb229b7e225b5f035e33ace1 |
| app/studio/not-found.tsx | ee0bc54bb29c0949b28c1c88f852556703ae7f02 |
| app/studio/(app)/not-found.tsx | 82c260e634b97f7e09dec635a220a542881e624e |
| app/studio/(app)/[...rutaNoDisponible]/page.tsx | bb86968b532c271e19679380ee52d1c36b038591 |
| app/studio/_components/EstadoNoDisponible.tsx | e42df8cff65d1847d01f3c9b0aa11523a2f8e5d0 |

El manifiesto integrado es idéntico al de 36ee9779c. Comparación JSON, sin ejecutar el detector: conserva íntegros los 113 objetos screens previos y las 92 identidades pending de e58, en el mismo orden; añade exactamente app/studio/error.tsx y los dos not-found, para 116 screens. El catch-all permanece auxiliar sin UI; no se descuenta deuda ni se recalculan identidades. Esta conservación no acredita que el analizador vuelva a pasar sobre la cabeza compuesta: esa medición espera el turno.

Las ocho adopciones F16/F17 se conservan en seis archivos con blobs idénticos a e58: cuatro Migas en Facturación/Cotizador/Tracking/Agentes; cuatro CopiarCodigo en Facturación/Tracking/cabecera de cliente/cabecera de contenedor. Facturación y Tracking alojan ambas adopciones. EmbarquesClient completo, incluida ListaDeContenedores, selección, handlers y foco, es idéntico a e58. Ambos componentes y catálogos conservan proposed. No hay producto nuevo fuera del merge.

Recibo de cotejo: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_7ea5e3f7d772/procedencia.json`, con padres, cinco blobs, archivos conservados y conteos. No es resultado de pruebas. `git diff --check` pasó.

## Caso runtime preparado, NO EJECUTADO

La evidencia heredada F17 usaba una fila compuesta para contenedor; no prueba ListaDeContenedores real. Se preparó `EmbarquesClient.copia-contenedor.test.tsx` con EmbarquesClient, su función interna ListaDeContenedores, CopiarCodigo, ToastProvider y selección reales. Dos contenedores ficticios, uno con número visible y referencia distinta y otro con número null. Clipboard sustituido solo en navigator del entorno de pruebas, restaurando su descriptor al terminar; sin leer ni escribir clipboard del sistema. Detalle y acción de borrado se aíslan; no se activan servicios.

Dos casos propuestos: (1) Enter repetido durante pending copia únicamente el número visible una vez, Copiado tras resolver, foco conservado, expansión sin cambios, selección real conservada tras otra copia y sin diálogo involuntario; contenedor sin número conserva su referencia visible y carece de acción Copiar. (2) selección real activa, rechazo y fallback readonly, Tab selecciona el literal completo, Shift+Tab/Espacio reintenta con éxito y mantiene foco; API ausente vuelve a fallback sin cambiar expansión/selección. No se sustituye la lista por un HTML representativo. No se afirma que estos casos pasen: su compilación y ejecución esperan la cabeza final con la reparación de tipos de las pruebas existentes. Se creó archivo independiente para evitar solapar esa reparación.

## Conjunto exacto propuesto para el único foco asignado por Dirección

Ejecutar solo cuando Dirección confirme cabeza compuesta y turno, después de integrar la reparación de tipos de Embarques. Dos comandos seriales, sin concurrencia entre ellos ni con verify:

1. Node: `node --test --test-concurrency=1 --test-reporter=tap scripts/tests/encabezados.node.mjs scripts/tests/studio-errores-contract.node.mjs`.
2. Vitest, una sola invocación con `--maxWorkers=1`, exactamente estos doce archivos:

- `app/studio/_components/ui/CopiarCodigo.test.tsx`
- `app/studio/_components/ui/Migas.test.tsx`
- `app/studio/_components/ui/Migas.consumidores.test.tsx`
- `app/studio/_components/__tests__/claridad-t5e-contract.test.ts`
- `scripts/__tests__/component-registry.test.ts`
- `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.abrir.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.adjuntos.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.contenedores.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.facturar.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.grupos-semantica.test.tsx`
- `app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.copia-contenedor.test.tsx`

Lista cerrada de 14 suites entre ambos corredores; no predice conteos ni incluye otras suites por descubrimiento global. El caso runtime de la lista es de React/DOM hidratado en jsdom; no requiere lanzar navegador. Tipos de las pruebas reparadas y gates adicionales se asignan por separado si Dirección los incluye; esta preparación no toma ese turno ni abre otro verify.

## Cobertura atribuida por versión y límites

F15/QA 36ee9779c: 62/62 Node sobre esa entrega y sus fuentes, según task_13b3ed8d5596; cero diagnósticos focales reportados allí. No se traslada automáticamente a esta composición. F16 caf747100: 56/56 sobre a73999c4b y matriz SSR36 sobre ef322c273, con sus límites documentados. F17 bff5ce75f: 41/41 y matriz Chromium30 sobre 9de2b0320, con límite de contenedor compuesto; F7 preservado de e58 tiene evidencia histórica propia. La nueva cabeza de esta tarea solo tiene evidencia de Git/bytes/manifiesto y caso preparado: tests/tipos/lint/gates/Next/browser/build/verify NO EJECUTADOS aquí. La revisión de código de F15 y F16/F17 fue aprobada por Dirección, sin promover las piezas ni cerrar aceptación global.

## Handoff y pendientes

Preparación Git y nuevo caso terminados. Director integra primero la reparación de tipos en la cabeza que elija, coteja la procedencia y asigna una única tanda focal. No se modifica el candidato ni la exclusividad de verify del integrador. Sin dependencias instaladas, sin junction node_modules, sin procesos de pruebas/servidor/navegador, sin push ni publicación. Árbol debe quedar limpio y claim liberado al entregar. Esta rama y los recibos se conservan; el chat no reemplaza el handoff.
