# Varias tareas en paralelo

Dueño: Dirección de ingeniería · Estado: sustituido · Fecha: 2026-12-25.

La sesión coordinadora de Dirección en Orca reconstruye el estado y planifica;
los Workers se crean con `orca orchestration worker-start` para ejecutar cada
asignación y reportan con `orca orchestration send` usando el `task-id` y
`dispatch-id` del item. Prompt completo, controles y cierre en el
[contrato de ingeniería Orca](contrato-ingenieria-orca.md) y en
[ingeniería](codex-engineering.md#asignación-y-handoff).

Dirección mantiene control de integración; cada Worker conserva rama/worktree,
commits selectivos, validación y handoff. Publicación de rama propia según permisos
del encargo. No hacer push main desde ninguna ventana. «Cerrar» no equivale a
autorizar merge o producción. No copiar entornos/secretos automáticamente.

El gate ya incluye build: reportar pasos omitidos, sin repetir build por rutina.
La coordinación de migraciones/release y limpieza se rige por el runbook vigente.
