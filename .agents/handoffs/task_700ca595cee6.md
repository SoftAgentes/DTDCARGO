# SDD-0688 · Pila

Owner/sesión: e8e7ff23-f54a-4746-b539-8ee0f6bd3e4e. Rama SoftAgentes/academia-pila-propuesta-0688, base 60d2a7a14925731f7df15b242b6d98fda4b8ceb1; worktree academia-pila-propuesta-0688. Claim reclamado antes de editar.

## Allowlist fijada antes de implementar

- app/studio/_components/ui/Pila.tsx
- app/studio/_components/ui/Pila.test.tsx
- app/studio/(app)/academia/_components/AcademiaClient.tsx
- app/studio/(app)/academia/diplomas/_components/DiplomasClient.tsx
- docs/governance/components/pila.json
- docs/governance/generated/component-registry.json
- docs/specs/0688-rebrand-simetria-pantallas/spec.md
- .agents/handoffs/task_700ca595cee6.md
- scripts/academia-pila-fixture.mjs
- scripts/fixtures/academia-pila.tsx

Ampliación de allowlist antes de editar el arnés: dos entradas propias para montar AcademiaClient y DiplomasClient reales (indicación del Director msg_f01b06759eea). Reutiliza adaptadores, fuentes y tokens del arnés academia-paneles de la base; el arnés previo solo monta drawers y no sirve como medición de los consumidores.

Objetivo: primitiva proposed y solo dos consumidores. Sin wrappers nuevos, cambios de datos, controles, impresión real, servicios ni publicación. Pruebas sintéticas focales; medición frontend sujeta a relevo efectivo del navegador. Revisión independiente pendiente. Sin verify general por encargo explícito.

## OBJETIVO ORIGINAL

Pila SDD-0688 con separación limitada a tokens Studio y adopción exclusiva en CatalogTab y DiplomaStage sobre base 60d2.

## COMPLETADO

API obligatoria `separacion` con diez valores existentes; `children`; un div y estilos idénticos al original. Sin props de estilo/as/roles, con rechazo runtime de separación inválida. Catálogo CMP-01 proposed, sin promoción. Dos consumidores reales sustituyen exclusivamente etiqueta y estilos del div original por Pila; sin cambios en ramas de render, paneles, controles ni CSS print.

## VALIDACIÓN / RECIBO

- PASÓ: `vitest run app/studio/_components/ui/Pila.test.tsx`, 4/4. Dos contratos fuente mediante AST y renders sintéticos; negativo runtime y dominio de tipos detectan separación rígida. No confundir esos renders con una prueba integral del consumidor.
- PASÓ: ESLint directo con `node node_modules/eslint/bin/eslint.js` en primitiva, test, dos consumidores y entrada de fixture. El primer intento por pnpm falló al escapar paréntesis; invocación directa lo resolvió.
- PASÓ: `components:check`, `governance:check`, `docs:check` y `git diff --check`.
- PASÓ: `node scripts/academia-pila-fixture.mjs`, consumidores reales hidratados, 6 mediciones: Catálogo normal/compact/ultra 16/12/10 px, Diplomas 12/8/6 px. Ambos DIV flex column; Catálogo 2 hijos, Diplomas 4 (incluido style). Panel Course abre/cierra por Escape y variante B funciona. Print emulado: área visible, 1123 px, controles ocultos. Cero pageerror; sin impresión real ni servicios externos.
- Evidencia local: `C:/Users/AKXGEN~1/AppData/Local/Temp/academia-pila-9wE9nL/report.json`, normal.png, compact.png, ultra.png y print-context.png. Reporte identifica base y hashes de fuentes sin commit; solo el comentario de encabezado del arnés fue corregido después (sin cambio ejecutable). Inspección visual de normal y print completada.
- Se necesitó entrada propia para Diplomas: arnés anterior solo montaba drawers. Se reutilizan tokens, fuentes, adaptadores de navegación y acciones sintéticas. Nuevo adaptador `next/image` y `ssr.noExternal=['next']` permiten renderizar DiplomaPrint real fuera de Next. Intentos iniciales fallaron en adaptación SSR y selectores del arnés; corregidos antes de la corrida válida.
- Recursos antes de tanda: 8.56 GiB libres de 31.37 GiB. Cesión física F18 msg_41794d107e65; cierre exit0 de Chromium/Vite por finally; entrega efectiva a Club msg_c559c3f741b3. No Next, build ni SQL.
- NO EJECUTADO: verify general, build y prueba integral de tipos por restricción de carga y alcance. Sin publicación.

## COMMITS / PR / BRANCH

Rama local SoftAgentes/academia-pila-propuesta-0688. Commit selectivo al cierre; sin push ni PR autorizado en este despacho.

## PENDIENTES DE ESTA TAREA

Revisión independiente y decisión CMP-01 de promoción permanecen pendientes; proposed conservado. Integrador decide CI/PR e integración por separado. No se declara fase 8 global completa.

## FUERA DE ALCANCE DETECTADO

`dtd-cerebro pull --ff-only` falló por divergencia; repo compartido contiene notas ajenas sin commit. No se alteró su historia ni notas de otros; nota propia queda para publicación del Director.

## HANDOFF AL DIRECTOR

Allowlist respetada. Impacto documental: SDD, catálogo y agregado CMP-01 actualizados; no cambian políticas ni tokens. CMP-01 cumplimiento como proposed; semántica neutral cumplimiento; controles/autorización/datos no aplica por diff. Revisar este SHA y conservar evidencia local para recepción independiente. No requiere DB, env ni despliegue.
