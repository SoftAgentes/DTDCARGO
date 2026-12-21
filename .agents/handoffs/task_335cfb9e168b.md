# SDD-0688 §25 · Acciones de Etiquetas del Portal

- Fecha: 2026-12-03.
- Owner: `task_335cfb9e168b`. Sesión: `orca_session_id:a9508cb0-e409-4317-9f10-6f8648fc4ba7`.
- Corrección de revisión: `task_4415210fadab`, misma sesión y worktree, sobre `a79ffa53292475950bfefc3859c3b0c86e8dc3a2`.
- Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/0688-portal-etiquetas-acciones`.
- Rama: `SoftAgentes/0688-portal-etiquetas-acciones`. Base verificada: `6f02f645526e5032cedbb90d09fade1f669f2656`.
- SDD: `docs/specs/0688-rebrand-simetria-pantallas/spec.md` §25, reserva compartida con el Director.
- Ruta propietaria: `/portal/compras/[code]/etiquetas` (`page.tsx` y `LabelsClient.tsx` en ese directorio).
- Variantes vigentes: impresión y copia para compras clásicas; en documento compartido confirmado, impresión previa verificación de revisión y dos PDF de `GET /api/document-import?action=pdf`, superficies `packing-list` y `labels`. La página valida principal, tenant y compra antes de renderizar.
- Alcance autorizado de la corrección: componente, prueba focal, este handoff y solamente §25 de la spec compartida. La sección identifica las cuatro rutas exactas de la PR.
- Aceptación: impresión principal, copia secundaria y despliegue de las dos descargas existentes con teclado y foco; QA sintético en escritorio y móvil, CI formal.
- Permisos: commits y push fast-forward de la rama de la PR #884. Integración y producción corresponden al Director.

## OBJETIVO ORIGINAL

Ordenar las acciones de Etiquetas y conservar ambos PDF vigentes.

## COMPLETADO

- `LabelsClient.tsx` muestra «Imprimir etiquetas» como principal, «Copiar código» como secundaria y «Más acciones» como desplegable en la variante con documento compartido.
- El primer PDF se identifica por su título, «Packing List + Factura». Las opciones conservan revisión, superficie, nombre de archivo y bloqueos de descarga. El desplegable permite Tab y Esc y devuelve el foco al disparador al descargar.
- `LabelsClient.test.tsx` cubre el orden de teclado, el despliegue, el retorno del foco, ambos PDF, las variantes de impresión y los errores de revisión y de fuente.
- Corrección BTN-01: en escritorio, la acción principal queda al extremo derecho y el orden DOM y de Tab sigue «Más acciones», «Copiar código», «Imprimir etiquetas». En móvil se conserva la secuencia de arriba abajo «Imprimir etiquetas», «Copiar código», «Más acciones». El chevrón precede la etiqueta del disparador.

## VALIDACIÓN

- PASÓ: `pnpm exec vitest run LabelsClient.test.tsx botones-portal-contract.test.ts`, 24/24.
- PASÓ: UI-check del componente en Orca, usando el componente real, CSS del proyecto y transporte sintético. Escritorio claro 1280×900 y móvil oscuro 390×844 sin desborde horizontal. En móvil los cinco controles abiertos midieron 48 px. En escritorio se comprobaron Tab, Enter, Esc, contorno visible y los nombres `PackingList-DTD-DEMO-1-Rev3.pdf` y `Etiquetas-DTD-DEMO-1-Rev3.pdf` con revisión 3. La prueba interceptó la descarga y usó blobs sintéticos. El navegador montó el componente fuera del shell autenticado.
- PASÓ: `git diff --check`.
- PASÓ en la corrección: 82 pruebas focales de Etiquetas, contrato del Portal, HTTP, PDF y lecturas con tenant. Se omitieron 6 pruebas adicionales de generación real que requieren la fuente CJK configurada.
- PASÓ en la corrección: `pnpm sdd:check`, `pnpm docs:check` y `git diff --check`.
- PASÓ en la corrección: QA focal en Orca con componente real y transporte sintético a 1280 y 390 px, en claro y oscuro. En reflujo a 640 px se mantuvieron el desplegable abierto y el foco, sin desplazamiento horizontal. Tab sigue el orden visual, Esc devuelve el foco, y ambos PDF generaron nombres distintos con revisión 3. El contraste mínimo del texto de los cinco controles fue 7,66:1 en claro y 7,00:1 en oscuro. Las descargas y la impresión se interceptaron en el banco.
- NO EJECUTADO en la corrección: `pnpm verify` completo, por alcance explícito. Recibo previo sobre `a79ffa532`: 14 de 17 pasos ejecutados, build aprobado, 9 timeouts en unitarios fuera del diff en el reintento y 18 fallos E2E de Calculadora y Ficha Chat. Ledger, SQL y reconstrucción de esquema omitidos por falta de configuración de Supabase y Docker. El [CI de ese SHA](https://github.com/SoftAgentes/DTDCARGO/actions/runs/47137193096) aprobó.

## COMMITS

`a79ffa532` implementa el cambio inicial. El commit que contiene esta actualización corrige BTN-01 y documenta §25.

## PR / BRANCH

[PR #884](https://github.com/SoftAgentes/DTDCARGO/pull/884), rama indicada arriba, base `main`. El SHA corregido y el recibo de CI se registran en la PR y en el cierre.

## PENDIENTES DE ESTA TAREA

CI y revisión independiente en la cabeza corregida.

## FUERA DE ALCANCE DETECTADO

La observación de duración del aviso de Copiado ya consta en §25. La acción conserva el comportamiento existente.

## HANDOFF AL DIRECTOR

La revisión independiente debe usar la cabeza corregida. La evidencia focal de accesibilidad cubre el componente y el banco sintético. El servidor de documentos, la impresión real del sistema y los datos autenticados quedan fuera de ese banco. La coordinación general de la spec, la integración y la publicación quedan a cargo del Director.
