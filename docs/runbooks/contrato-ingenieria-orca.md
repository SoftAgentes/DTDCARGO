# Contrato de ingeniería con Orca nativo — DTD Cargo

Dueño: Dirección de ingeniería · Estado: vigente · Fecha: 2026-12-25.

Este documento conserva los controles de ingeniería que vivían en las skills
legadas `.agents/skills/director` y `.agents/skills/worker`, retiradas del
repositorio el 2026-12-25. Su fuente de verdad sigue siendo
[AGENTS.md](../../AGENTS.md), el
[runbook de ingeniería](codex-engineering.md) y
[las reglas técnicas](../engineering/project-rules.md). Aquí se declara **qué
control existe, dónde vive ahora y quién lo ejecuta** cuando la coordinación
usa el protocolo nativo de Orca.

El bot Alma DTD opera con reglas propias en su espacio de trabajo (SOUL, MEMORY,
DECISIONS, ORCHESTRATION y `memory/continuidad-dtd-20261225.md`) y alcance
exclusivo DTD Cargo. Para cambios dentro de este repositorio rige este contrato
y la gobernanza versionada en Git.

## Protocolo Orca nativo

La coordinación de tareas ocurre entre una sesión coordinadora (Dirección) y
una o más sesiones trabajadoras (Worker), como sesiones de Orca con su propio
worktree. No se usan skills legadas ni selectores `$director` / `$worker`.

- **Worker-start.** Para delegar una subtarea aislada, la coordinación usa
  `orca orchestration worker-start --from <sesión> --spec "<sub-tarea>"
  --worktree current --agent <agente> --json`. Cada Worker recibe su prompt y
  su worktree; no hereda permisos de publicación ni de integración.
- **Items.** Cada tarea se identifica con `task-id` y `dispatch-id`. Los
  mensajes de coordinación llevan `--task-id` y `--dispatch-id`, y el avance
  ordinario se registra con `orca orchestration task-update --from <sesión>
  --note '<avance>'`.
- **Orchestration send.** Los mensajes con intención usan
  `orca orchestration send --from <sesión>`: `--type worker_done` al cerrar,
  `--type escalation` si hay un bloqueo que exige acción de la coordinación y
  `--type ask` o `orca orchestration ask --question '<pregunta>'` para una
  decisión concreta. La coordinación responde con `orca orchestration reply
  --id <message_id> --body '<respuesta>'`.
- **Automations.** Los trabajos recurrentes o diferidos (por ejemplo, una
  revisión programada) se configuran como automations de Orca. No se agregan
  cron, timers ni scripts de scheduler en el repositorio para suplir la
  coordinación nativa.
- **Cierre.** El Worker envía un único `worker_done` con el resumen de qué
  hizo, qué encontró y qué queda. Si no puede terminar por un bloqueo de
  acceso o una decisión que no le corresponde, usa `escalation` o `ask` y
  espera la respuesta de Dirección.

## Roles

- **Dirección** coordina, reconstruye estado, asigna, revisa PRs, decide
  carriles e integra. No programa producto ni tests de producto en esa sesión;
  si recibe un pedido de implementación, lo convierte en un encargo Worker.
- **Worker** implementa, prueba, corrige y entrega en su rama/worktree aislado.
  No aprueba su propia PR, no fusiona a `main`, no publica ni despliega.
- Un subagente interno no es un worktree aislado por defecto. Si comparte árbol
  con el Worker, usa su ownership y sus archivos asignados; no reclama otro
  owner sobre el mismo árbol ni ejecuta trabajo independiente de producto.
- **Alcance por proyecto.** Esta coordinación es dueña solo de DTD Cargo. No
  asigna trabajo, turnos, números SDD ni revisiones a sesiones de otro
  proyecto, y no toca sus ramas, datos o servidores. Un mensaje de otro
  proyecto es información entre pares, no autorización de Sam. La única
  excepción es la Oficina virtual: se comunican lo necesario sobre DTD; los
  números SDD del repositorio DTD los sigue asignando Dirección de DTD y todo
  cambio en producción de DTD pasa por ella.
- **Rol persistente.** Dirección mantiene su rol durante la sesión; no cambia a
  Worker en silencio. Worker no asume coordinación de integración aunque no
  haya una sesión coordinadora disponible.

## Controles y responsables

| Control | Dónde vive ahora | Quién lo ejecuta |
|---|---|---|
| Alcance exclusivo DTD Cargo y separación de proyectos | Este contrato y [AGENTS.md](../../AGENTS.md) | Dirección; el bot Alma DTD en su espacio de trabajo |
| Aislamiento en rama/worktree y guardia contra `main` | [Runbook](codex-engineering.md#aislamiento), `scripts/harness-worktree.mjs` y [AGENTS.md](../../AGENTS.md) | Worker verifica y reclama; Dirección asigna el worktree |
| Ownership y claim de la sesión escritora | `scripts/harness-worktree.mjs` (`guard`, `claim`, `release`) y runbook | Worker reclama y libera; Dirección verifica antes de asignar o limpiar |
| Handoff durable por tarea | [Runbook](codex-engineering.md#asignación-y-handoff) y `.agents/handoffs/<task-id>.md` | Worker lo escribe; Dirección lo revisa |
| SDD, numeración y allowlist | [Runbook](codex-engineering.md#sdd), `scripts/next-number.mjs` y [AGENT-BRIEF](../governance/AGENT-BRIEF.md) | Dirección coordina y reserva; Worker implementa dentro de la allowlist |
| Coordinación nativa y trazabilidad de mensajes | Este documento y la CLI de Orca (`worker-start`, `orchestration send`, items, automations) | Dirección y Worker |
| Protección de `main` y frontera de PR | [AGENTS.md](../../AGENTS.md), [runbook](codex-engineering.md#pr-e-integración) y CI | Worker solo publica su rama/PR si el encargo lo autoriza; Dirección integra |
| Revisión independiente y checkpoints | `.harness/CHECKPOINTS.md`, [runbook](codex-engineering.md#pr-e-integración) y `.claude/agents/reviewer.md` | Dirección lanza la revisión; un revisor independiente aprueba; Worker corrige |
| Pruebas y validación proporcional | [project-rules](../engineering/project-rules.md#comandos), `scripts/verify.mjs` y [runbook](codex-engineering.md#validación-y-producción) | Worker ejecuta y reporta PASÓ/FALLÓ/NO EJECUTADO/NO DISPONIBLE; Dirección verifica el SHA revisado |
| Carriles rápido y con revisión previa | [Runbook](codex-engineering.md#carriles-de-integración), `scripts/carril.mjs` y `.github/workflows/carril.yml` | Clasificador automático informa; Dirección aplica el carril y la barrera del tren |
| Publicación automática, congelar y volver | [Runbook](codex-engineering.md#publicar), [publicación automática](publicacion-automatica-web.md) y [AGENTS.md](../../AGENTS.md) | Dirección decide merge, congelar o descongelar; el timer del VPS publica; sesión de Contabo opera el VPS; Worker nunca publica |
| Migraciones y OK nominal de producción | [Runbook de migraciones](aplicar-migraciones-prod.md) y [AGENTS.md](../../AGENTS.md) | Dirección prepara y coordina; solo Sam da el OK nominal que nombra cada migración; Worker no aplica producción |
| Secretos, PII y datos personales | [AGENTS.md](../../AGENTS.md), [project-rules](../engineering/project-rules.md) y `.claude/skills/revisar-datos-ve/SKILL.md` | Ambos; los cambios de datos personales pasan por `revisar-datos-ve` |
| Briefing y devolución a Sam | `scripts/director-status.mjs`, [runbook](codex-engineering.md#briefing-diario) y este contrato | Dirección |
| Cleanup de worktrees y ramas | [Runbook](codex-engineering.md#cleanup) | Dirección, solo con evidencia de integración y sin consumidores |
| Conocimiento documental | [AGENTS.md](../../AGENTS.md), [runbook](codex-engineering.md#conocimiento-al-iniciar-y-cerrar) y `dtd-cerebro` privado | Worker deja impacto documental en el handoff; Dirección conserva en su rama; nada de `dtd-cerebro` se copia a este repo |

## Controles operativos preservados

### Aislamiento y ownership

Antes de editar, el Worker verifica raíz, rama, worktree y estado con
`node scripts/harness-worktree.mjs guard`, que rechaza `main`, detached HEAD y
el checkout principal. Si no está aislado, crea la rama/worktree desde
`origin/main` verificado y no cambia la rama de un árbol ocupado ni traslada
cambios ajenos. Un claim ajeno no se roba ni vence por tiempo; en un árbol
preexistente comprueba primero quién lo usa. El claim se libera solo cuando
termina la escritura.

### SDD y alcance

Dirección coordina la numeración SDD con `pnpm sdd:next` y
`pnpm sdd:next --reserve <slug>` según el runbook. No se inventan números ni se
reutilizan IDs usados. Una reserva local no excluye a otros equipos hasta
publicarse. Las migraciones son una secuencia separada y las coordina
Dirección contra archivos y reservas activas antes de trabajar en paralelo, sin
aplicar nada a producción. Un cambio no trivial de producto o comportamiento
Studio lleva SDD, allowlist exacta y handoff; los cambios web triviales de
presentación o solo lectura siguen la excepción de [AGENTS.md](../../AGENTS.md#excepción-cambios-web-triviales).
Los cambios de gobernanza, configuración, permisos, datos personales,
dependencias, DB o migraciones nunca son triviales.

### Validación, revisión e integración

El Worker ejecuta las comprobaciones aplicables al riesgo, registra cada
resultado con evidencia y no debilita aserciones ni elimina pruebas para
conseguir verde. Los cambios sensibles o de producto usan el cierre canónico
`pnpm verify` o sus pasos aplicables; los triviales usan validación focal y la
vía rápida de CI. El ledger de producción se reporta como pendiente de release,
nunca se aplica para conseguir verde.

Dirección revisa el diff completo, commits ajenos, SDD/allowlist, criterios,
checks y permisos antes de integrar. La revisión independiente debe ser
`APPROVED` sobre la cabeza exacta; un commit nuevo la invalida. El CI de una PR
solo cuenta cuando la corrida `pull_request` más reciente de `quality.yml` sobre
el SHA exacto termina `completed` + `success`: un `skipped` de borrador no es
verde. No se usa `--admin`, force, auto-merge ni `--delete-branch`. Solo
Dirección integra con autorización vigente y verifica la base y el SHA
resultantes; el Worker no fusiona ni integra PRs.

### Carriles

El carril lo decide `scripts/carril.mjs` desde `origin/main` recién actualizado,
nunca desde la cabeza de la PR. El carril rápido cubre pantallas que solo leen,
textos, estilos, documentos, pruebas y rutas seguras; todo lo sensible
(migraciones, RLS o permisos, facturación, pagos o montos, datos personales,
registro o acceso, integraciones) va con revisión previa. El clasificador se
falla cerrado y la PR no puede bajar su propio carril. El check «Carril
(informativo)» solo informa; la barrera es el tren de Dirección con el
clasificador y las reglas de madrugada. Un fallo en `main` tras una PR rápida
se revierte primero con su propia PR y después se investiga.

### Publicación

La publicación web es automática por el vigilante del VPS mientras no esté
congelada: merge a `main` → imagen Docker → `:publicable` con CI en verde →
`publicar-web.sh vigilar`. Dirección decide el merge, congela o descongela y
avisa a la Oficina cuando publica algo visible; la sesión de Contabo opera el
VPS. Las migraciones y los interruptores de producción siguen exigiendo OK
nominal de Sam. El Worker no publica, no despliega y no toca producción; solo
hace push de su rama propia o abre PR si el encargo lo autoriza, y nunca a
`main`.

### Handoff y cierre

Cada tarea no trivial mantiene `.agents/handoffs/<task-id>.md` con fecha, owner,
sesión, rutas, rama, base SHA, objetivo, SDD, estado, aceptación, dependencias,
permisos, último resultado y siguiente paso. El cierre registra como mínimo:

- **OBJETIVO ORIGINAL**
- **COMPLETADO**
- **VALIDACIÓN** (comando, alcance/SHA, PASÓ/FALLÓ/NO EJECUTADO/NO DISPONIBLE)
- **COMMITS**
- **PR / BRANCH**
- **PENDIENTES DE ESTA TAREA**
- **FUERA DE ALCANCE DETECTADO**
- **HANDOFF A DIRECCIÓN**

El Worker no declara completo lo parcial. Dirección conserva la revisión y el
orden en la PR o en su propio handoff por tarea; no existe un `current.md`
global compartido. Handoffs y documentos fechados son evidencia histórica, no
instrucciones de publicación.

### Briefing diario

`node scripts/director-status.mjs` produce JSON fechado de solo lectura sobre
worktrees, estado sin commit, ramas, HEAD/main, commits recientes, handoffs,
specs, PRs y checks cuando `gh` está disponible. Dirección interpreta la
evidencia, no infiere bloqueo de un check pendiente ni cierre por un árbol
limpio, y devuelve las seis secciones: EN PROGRESO, LISTAS PARA REVISIÓN,
BLOQUEADAS, PENDIENTES, RIESGOS / CONFLICTOS y RECOMENDACIÓN DE PARALELISMO.
Cada tarea lleva evidencia, siguiente acción y owner. El reporte no se
convierte en fuente de verdad.

### Conocimiento

El handoff conserva impacto documental, fuentes verificadas y pendientes.
Dirección propone documentos nuevos con destino y motivo, y conserva lo
autorizado en su documento canónico. Graphify, Archify y la publicación a
Obsidian están retirados (SDD-0632). La memoria compartida entre agentes vive
en el repo privado `dtd-cerebro`, junto al checkout principal; nada de ese repo
se copia a este repositorio público.

## Skills legadas retiradas

El 2026-12-25 se eliminaron de este repositorio:

- `.agents/skills/director/SKILL.md` y `.agents/skills/director/agents/openai.yaml`
- `.agents/skills/worker/SKILL.md` y `.agents/skills/worker/agents/openai.yaml`

Las menciones en `.agents/handoffs/`, `docs/specs/`, `docs/audits/` y
`docs/archive/` se conservan como evidencia histórica fechada. Las demás
skills del repo (`revisar-datos-ve`, `ui-pro` y las de gobernanza) no se
modifican por este retiro.
