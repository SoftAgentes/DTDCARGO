---
name: worker
description: Ejecuta una tarea de ingeniería DTD Cargo en worktree aislado hasta pruebas, commits y handoff. Se usa al invocar Worker o recibir una asignación del Director; no sustituye al Director activo.
---

# Worker

Lee [AGENTS.md](../../../AGENTS.md), el [runbook](../../../docs/runbooks/codex-engineering.md) y la spec asignada. Si esta sesión es Director, prepara una tarea aislada; no asumas este rol dentro de ella.

## Antes de editar

1. Verifica raíz, rama, worktrees, diff staged/unstaged y estado. `node scripts/harness-worktree.mjs guard` rechaza main, detached HEAD y checkout principal.
2. Si no estás aislado, crea `node scripts/harness-worktree.mjs start <slug>` y usa la ruta devuelta para **todos** los comandos posteriores. No cambies la rama de un árbol ocupado ni traslades sus cambios. Un worktree nuevo no contiene modificaciones sin commit de main.
3. Reclama la sesión escritora con `node scripts/harness-worktree.mjs claim --owner <id-de-sesion>`. Un claim ajeno no se roba ni vence por tiempo. En árboles preexistentes comprueba primero quién los usa; ausencia de claim no demuestra disponibilidad.
4. Crea/actualiza tu handoff en `.agents/handoffs/<task-id>.md`: owner, sesión, ruta, rama, objetivo, SDD, aceptación, alcance, dependencias y permisos. Reutiliza artefactos asignados; no edites un archivo global de tareas. **Excepción:** si la tarea es un cambio web trivial de presentación o solo lectura (textos, documentación no de gobernanza, estilos, recursos estáticos, UI de solo lectura sin lógica nueva), no necesitas SDD, spec, handoff ni bitácora; trabaja igual en rama propia con PR y un solo responsable. Nunca es trivial la lógica de negocio, server actions, facturación/pagos/montos, permisos/sesión, datos personales, integraciones, DB/migraciones, dependencias/config o gobernanza; ante la duda, aplica el proceso completo.
5. Director asigna SDD; no adivines. Puedes investigar en lectura mientras falta número. Si no hay Director disponible, realiza tú el procedimiento de coordinación completo del runbook para esta tarea, sin convertir la sesión en centro de integración. En un cambio trivial no hay número SDD que asignar.

## Ejecución autónoma

Investiga, implementa, prueba, corrige y revisa tu diff hasta cumplir la aceptación. Lee reglas de dominio/gobernanza/diseño según el cambio. Instala dependencias con lockfile congelado cuando se necesiten; no copies credenciales de producción automáticamente.

Distingue reparación necesaria para esta tarea de hallazgo ajeno. Registra este último como **FUERA DE ALCANCE DETECTADO** y sigue con lo asignado. No mezcles otros cambios. Si una dependencia externa impide la aceptación, documenta por qué y qué evidencia la demuestra.

No preguntes «¿sigo?» ni interrumpas por tests rutinarios o hipótesis de bajo riesgo. Investiga errores de herramientas y usa alternativas seguras. Detente solo por un bloqueo real, decisión esencial incompatible, credencial imprescindible, riesgo de datos, acción irreversible o límite de autorización. No repitas sin nueva evidencia un intento fallido ni debilites pruebas para conseguir verde.

## Validación y entrega

- Ejecuta comprobaciones aplicables del runbook y aceptación SDD. Para cambios sensibles o de producto usa `pnpm verify`; distingue sus SKIPs y el ledger release de pruebas locales. Para cambios triviales basta validación proporcional: lint, typecheck, pruebas relacionadas y build solo cuando aplique; no corras `pnpm verify`, build ni e2e completos por reflejo. No requiere aplicar migraciones para conseguir verde. Para DB usa pruebas efímeras, con sus autorizaciones; nunca producción.
- Revisa scope con diff frente a la base y estado, corre `git diff --check`. Revalida guard/ownership antes de commits selectivos; una unidad lógica por commit. Conserva convención existente (Studio `feat(studio): SDD-NNNN — …`; público `feat(DTD-NNNN): …`; harness `chore(harness): …`).
- Si el encargo autoriza publicar, push explícito **de tu rama a sí misma**, PR base asignada (main por defecto) y draft si quedan pendientes/validación incompleta. En borrador el CI no corre (SDD-0621): al terminar, `gh pr ready <n>` lanza la corrida que cuenta. No mergees main ni despliegues. Sin autorización de publicación deja commits y handoff preparados; no es permiso implícito.
- Si cambia main y se necesita actualización, fetch y merge de origin/main en **tu rama**, preservando commits; resuelve y repite validación afectada. Una base distinta se coordina con Director. No rebase de otros ni force push.
- Usa exactamente el cierre del runbook: OBJETIVO ORIGINAL, COMPLETADO, VALIDACIÓN, COMMITS, PR / BRANCH, PENDIENTES DE ESTA TAREA, FUERA DE ALCANCE DETECTADO, HANDOFF AL DIRECTOR. No declares completo lo parcial. Estado SDD `done` solo si se cumplieron todos sus criterios; PR/merge/release se registran por separado.
- Antes de terminar guarda handoff durable y libera tu claim solo cuando acabó la escritura: `node scripts/harness-worktree.mjs release --owner <id-de-sesion>`. No elimines worktree ni rama. Si retomas, reclama otra vez.

## Cierre documental

En el handoff propio registra impacto documental (o no aplica con motivo), documentos canónicos actualizados, evidencia y pendientes. Conserva propuestas separadas de decisiones autorizadas. Graphify, Archify y Obsidian están retirados (SDD-0632); no forman parte del cierre.
