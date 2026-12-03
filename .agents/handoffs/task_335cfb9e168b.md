# SDD-0688 §25 · Acciones de Etiquetas del Portal

- Fecha: 2026-12-03.
- Owner: `task_335cfb9e168b`. Sesión: `orca_session_id:a9508cb0-e409-4317-9f10-6f8648fc4ba7`.
- Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0688-portal-etiquetas-acciones`.
- Rama: `SoftAgentes/0688-portal-etiquetas-acciones`. Base verificada: `6f02f645526e5032cedbb90d09fade1f669f2656`.
- SDD: `docs/specs/0688-rebrand-simetria-pantallas/spec.md` §25, reserva compartida con el Director.
- Ruta propietaria: `/portal/compras/[code]/etiquetas` (`page.tsx` y `LabelsClient.tsx` en ese directorio).
- Variantes vigentes: impresión y copia para compras clásicas; en documento compartido confirmado, impresión previa verificación de revisión y dos PDF de `GET /api/document-import?action=pdf`, superficies `packing-list` y `labels`. La página valida principal, tenant y compra antes de renderizar.
- Alcance: componente, pruebas focales y este handoff. El Director coordina cualquier ajuste a la spec compartida.
- Aceptación: impresión principal, copia secundaria y despliegue de las dos descargas existentes con teclado y foco; QA sintético en escritorio y móvil, CI formal.
- Permisos: commits, push de rama propia y PR separada; integración y producción corresponden al Director.

## OBJETIVO ORIGINAL

Ordenar las acciones de Etiquetas y conservar ambos PDF vigentes.

## COMPLETADO

- `LabelsClient.tsx` muestra «Imprimir etiquetas» como principal, «Copiar código» como secundaria y «Más acciones» como desplegable en la variante con documento compartido.
- El primer PDF se identifica por su título, «Packing List + Factura». Las opciones conservan revisión, superficie, nombre de archivo y bloqueos de descarga. El desplegable permite Tab y Esc y devuelve el foco al disparador al descargar.
- `LabelsClient.test.tsx` cubre el orden de teclado, el despliegue, el retorno del foco, ambos PDF, las variantes de impresión y los errores de revisión y de fuente.

## VALIDACIÓN

- PASÓ: `pnpm exec vitest run LabelsClient.test.tsx botones-portal-contract.test.ts`, 24/24.
- PASÓ: UI-check del componente en Orca, usando el componente real, CSS del proyecto y transporte sintético. Escritorio claro 1280×900 y móvil oscuro 390×844 sin desborde horizontal. En móvil los cinco controles abiertos midieron 48 px. En escritorio se comprobaron Tab, Enter, Esc, contorno visible y los nombres `PackingList-DTD-DEMO-1-Rev3.pdf` y `Etiquetas-DTD-DEMO-1-Rev3.pdf` con revisión 3. La prueba interceptó la descarga y usó blobs sintéticos. El navegador montó el componente fuera del shell autenticado.
- PASÓ: `git diff --check`.
- `pnpm verify` en ejecución al preparar este commit. El dictamen final y el CI de la cabeza se registran en el cierre de la tarea.

## COMMITS

Commit que contiene este documento y el cambio de UI.

## PR / BRANCH

Rama indicada arriba, base `main`. La URL y el SHA de la PR se registran en el cierre de la tarea.

## PENDIENTES DE ESTA TAREA

Resultado del gate y del CI formal.

## FUERA DE ALCANCE DETECTADO

La observación de duración del aviso de Copiado ya consta en §25. La acción conserva el comportamiento existente.

## HANDOFF AL DIRECTOR

La spec compartida queda a cargo del Director. La evidencia focal de accesibilidad cubre el componente y el banco sintético. El servidor de documentos, la impresión real del sistema y los datos autenticados quedan fuera de ese banco.
