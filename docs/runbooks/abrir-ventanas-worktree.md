# Abrir Dirección y Workers con Orca

Dueño: Dirección de ingeniería · Estado: vigente · Fecha: 2026-12-25.

La carpeta determina el checkout real. Un prompt no cambia la rama por sí solo.

1. Abre la sesión coordinadora de Dirección en Orca para la copia que contiene
   este repositorio; el protocolo vigente es Orca nativo y el contrato canónico
   está en [contrato de ingeniería Orca](contrato-ingenieria-orca.md).
2. Pide «Dirección, dime qué puedo trabajar en paralelo» para obtener objetivos,
   dependencias, SDD y prompts completos.
3. Crea cada Worker con `orca orchestration worker-start` en un worktree aislado,
   o usa `node scripts/harness-worktree.mjs start <slug>` y abre la ruta devuelta:
   `codex --cd "<ruta-absoluta>"`.
4. Asigna la tarea con el item (`task-id` y `dispatch-id`) y el prompt completo.
   El Worker verifica aislamiento y reclama ownership.
5. Al retomar usa el handoff de su rama; no dependas de una conversación anterior.
   El Worker reporta con `orca orchestration send` (`worker_done`, `ask` o
   `escalation`).

[Procedimiento y autorizaciones](codex-engineering.md). Nunca abrir dos sesiones
escritoras en el mismo árbol. Si una sesión ya está activa, continuar esa tarea
o crear otra ruta; no cambiar su rama ni copiar sus modificaciones.
