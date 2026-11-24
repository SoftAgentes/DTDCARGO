# QA conjunta local · task_ec09b2b83f1f

## OBJETIVO ORIGINAL
Reunir cortes revisados sin publicación, instalación, integración de release ni pruebas generales. Owner: 50114a64-b830-43fd-b352-02f14811a1c4; rama SoftAgentes/rebrand-validacion-conjunta; raíz C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-validacion-conjunta.

## COMPLETADO
Base Academia 732f56368639f8cc10879edc335b64b7a809c926, base común fc36b40c58c2094f47f3d22f6b11c84ee67c6c23. Árbol inicialmente limpio; guard y claim propios comprobados. Merges normales locales, en orden:

| Fuente revisada | Merge local |
|---|---|
| Tracking 8a4a0ae0a80c1a93c36d7ba73ac02334e84e6fb2 | 351c19763 |
| Recibo a17f4a04b4321057a6c5832373fd438513f94747 | e97d26a95 |
| Noticias 7243f20546e651807cd12c74457fe615c5a1bf82 | 9c6a3178f |
| Fichas ab067f4d6920f6d1fbf2f28c3764496bd8af783b | 491be8f1f |
| Tasas ab0b4a4bc5fb93a0837c0496916bd54efe22ceb8 | b2886afc1 |
| Foco arribo 08d897efb08ffd63bcf63050f9337237a282e459 | 3acb6af93 |

Tasas contiene dinero 4821a9a7232c6dfddd747807f3a791f790c310ec, comprobado por ancestría. El merge de evidencia Tracking solo añadió task_ba3f2a392edf.md: no retrocedió el producto a esa cabeza histórica.

## SOLAPAMIENTOS Y DISCREPANCIAS
Antes del primer merge, las listas Git mostraron solo SDD-0688 compartida entre Academia y Tracking; ningún archivo funcional compartido. Conflicto de apéndices al final de esa spec: se conservaron ambos, todas las allowlists y recibos. Incidencia de ejecución: una expresión Node mal escapada falló y la secuencia continuó, creando 351c19763 con marcadores; c1ded1450 los retiró explícitamente sin descartar apartados. La escritura PowerShell añadió BOM, detectado por docs:check y retirado después en el cierre QA. Los commits intermedios no representan una entrega validada.

Noticias, fichas y foco arribo comparten solo SDD-0686: Git los reunió sin conflicto, conservando los tres apartados. No hubo cruces funcionales adicionales entre esas fuentes. La interacción de CSS global de fichas con Studio se distingue de un conflicto Git y requiere los controles focales; ausencia de conflicto no demuestra ausencia de regresión visual.

`node scripts/qa-rebrand-procedencia.cjs` verifica ancestría y compara todos los archivos aportados contra cada cabeza. Producto idéntico a Academia, Tracking 8a, Noticias, fichas, tasas y foco. Diferencias esperadas: specs acumuladas 0686/0688; frente a a17, cuatro archivos de Tracking evolucionados, idénticos a 8a; frente a dinero, solo spec 0687 ampliada por tasas. Antes del cierre QA, 83 archivos en la unión, cero archivos adicionales. El cierre añade únicamente script QA y este handoff; sin reimplementación.

## VALIDACIÓN
- PASÓ: 15 archivos focales Vitest, 161 pruebas, maxWorkers=1, 96,83 s. Selección: todos los .test.ts/.test.tsx del diff compuesto. Incluye permiso efectivo, estados y cifras Tracking, tamaño Academia, foco Portal, tasas, dinero, cobranzas y facturación.
- PASÓ: sdd:check (choques históricos declarados), docs:check, governance:check (29 políticas), components:check (8 fuentes), diff --check y comparación por cabeza.
- Accesibilidad estática mínima: DrawerShell.tsx:85 dialog/modal/labelledby; cierre etiquetado:143; useDialogA11y mantiene topmost y foco de error. Tracking usa dl/dt/dd etiquetados para identidad, medidas y lectura operativa. Foco arribo usa color-accion sobre offset color-paper. Las pruebas focales complementan estos controles; no son prueba de lector de pantalla.
- NO EJECUTADO por encargo: verify, build, instalación y suites generales. No consultas de negocio, migraciones ni producción.
- Dependencias: junction local node_modules al almacén existente del checkout principal, sin copiar secretos ni instalar. Vitest disponible 4.1.12 difiere de package.json; el verde se limita a este entorno existente. Warning de config ESM/CommonJS, sin fallo focal.
- Logs locales: %TEMP%/rebrand-qa-focal.log, rebrand-qa-noticias.log y rebrand-qa-academia.log. Los dos últimos se registran al concluir abajo.
- PASÓ: `node scripts/qa-noticias-articulo.cjs`, claro/oscuro y 390/1200, controles del arnés sin errores (exit 0).
- PASÓ: `node scripts/academia-paneles-fixture.mjs --nested`, 14 cierres anidados; conserva foco en activador o usa fallback ASIDE cuando desaparece. `errors: []`, exit 0; artefactos en %TEMP%/academia-hidratado-OzpsKH. Es fixture hidratado, no shell Next completo.
- PASÓ: `node .agents/handoffs/0686-fichas/observar.cjs`, FCL/LCL/Inspección a 320/375/1200, scroll igual al ancho y missing vacío en los nueve casos, exit 0. Log propio rebrand-qa-fichas.log; no equivale a inspección humana de capturas.
- Copias de logs y procedencia en %LOCALAPPDATA%/DTD-rebrand-evidencia/task_ec09b2b83f1f/. No se han repetido gates generales del recibo histórico.

## COMMITS / PR / BRANCH
Sin push, PR, merge a main ni release. Para reproducir: checkout de la cabeza final entregada y ejecutar script de procedencia, gates Node y pruebas focales con dependencias existentes. No usar commits intermedios con marcadores.

## PENDIENTES DE ESTA TAREA
Clientes y Menú Portal no incorporados: faltan cabezas revisadas entregadas por coordinador. No inferir autorización por observar sus ramas. Revisión humana del conjunto, shell Next autenticado y lector de pantalla no realizados. Turno pesado sigue reservado a Menú Portal.

## FUERA DE ALCANCE DETECTADO
El recibo histórico a17 declara verify general rojo y fallos de schema/E2E; esa evidencia se conserva íntegra, no se convierte en verde por estas pruebas focales. No se reparan aquí esos fallos.

## HANDOFF AL DIRECTOR
Solo QA local, sin aceptación de release. Impacto documental: composición de specs existentes preservando fuentes, script verificable y este informe propio. Mantener ramas/worktrees fuente. La cabeza final de entrega debe citarse desde Git junto al estado del árbol y claim liberado.
