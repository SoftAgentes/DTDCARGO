# Handoff · 0718-ui-check-restos

- Owner: Worker (subagente de la sesión del Director), sin claim de harness.
- Rama: `SoftAgentes/0718-ui-check-restos`, desde `origin/main` 90a69ec60.
- SDD: 0718 (facturar con previsualización; sigue `approved`, sin cambios en la spec).
- Carril: con revisión previa. `node scripts/carril.mjs` la manda ahí (regla facturacion-pagos-montos) porque los archivos
  tocan la facturación, aunque no hay migraciones ni cambios de montos, versiones ni emisión. Lo confirma el Director.

## Objetivo

Los restos del /ui-check de la 0718 anotados en su handoff (sección FUERA DE ALCANCE).

## Hecho

1. Cada ventana tiene título fijo, cuerpo que se desplaza solo y barra de acciones fija al pie.
2. Editor: «Leyendo IVA…» (`role="status"`) y la razón de «Guardar» apagado (también si la lectura falló).
3. «Facturar todo»: «Reintentar» vuelve a leer sin cerrar la ventana (solo con error de lectura).
4. «Guardar» del editor apagado mientras se relee tras un conflicto («Releyendo la pre-orden…»).
5. `cargar` captura la promesa rechazada de `leer`: avisa, sin ruido en consola, y el contador de relecturas vuelve a 0.
6. Tokens: `--shadow-pop`, scrim sin respaldo crudo, tipografías `--t-*` y espacios `--s-*`.
   El sistema no define una escala de z-index: se conserva 200 (sobre el aviso, 150) con comentario.
7. Un solo velo y desenfoque: las ventanas de arriba van con `data-velo="false"`, sin fondo ni `backdropFilter`.
8. 44 px de alto mínimo en móvil (< 768 px) con `.fact-win .studio-btn`; el sistema global de botones no cambia.
9. `fmtNumero` se importa solo de `@/lib/shared/cifras` (como el resto del módulo).

Los tamaños de letra ahora siguen el sistema: algunos cambian 1 o 2 px (título 18 a 20, tablas 11 a 12 por el piso).

## Validación

- vitest `EmbarquesClient.facturar.test.tsx`: PASÓ (37 de 37; 7 nuevas).
- tsc --noEmit: PASÓ.
- eslint de los tres archivos: PASÓ.
- `git diff --check`: PASÓ.
- Revisión visual en navegador (44 px móvil, velo único, barra fija con lista larga): NO EJECUTADO; jsdom no calcula
  estilos. Las pruebas cubren la estructura (cuerpo con scroll, acciones fuera de él, `data-velo`), no los píxeles.
- `pnpm verify` completo: NO EJECUTADO (cambio solo de UI Studio; el CI de la PR lo corre).

## Impacto documental

No aplica: no cambia spec ni documento canónico.

## FUERA DE ALCANCE DETECTADO

- Las acciones `guardar` y `emitir` (IIFE async con `try/finally` sin `catch`) tampoco capturan una promesa rechazada.
  Mismo patrón que `cargar`; se dejó fuera por no estar en el encargo.
- El editor, si falla la lectura del IVA, no ofrece «Reintentar» (solo explica y pide reabrir).
- Sigue pendiente lo de la 0718: `facturarExc0674Action` sin consumidor, `write_version` en la RPC 0569 (migración).
