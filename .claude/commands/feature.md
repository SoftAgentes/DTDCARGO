---
description: Compatibilidad Claude para ejecutar una tarea con el workflow Worker vigente.
---

# /feature

Lee AGENTS.md, el [contrato de ingeniería Orca](../../docs/runbooks/contrato-ingenieria-orca.md)
y el [runbook de ingeniería](../../docs/runbooks/codex-engineering.md).
Ejecuta ese workflow para la tarea recibida. Si esta sesión es Dirección, prepara
un Worker aislado con el protocolo Orca nativo (`worker-start`, `orchestration send`,
items con `task-id`/`dispatch-id` y automations) y conserva el rol. No invocar
agentes inexistentes ni usar bucles, permisos de publicación o cleanup del harness
anterior.
