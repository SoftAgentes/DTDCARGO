# AGENTS.md — DTD Cargo

Dueño: Director de ingeniería · Estado: vigente · Actualizado: 2026-12-22 · Metodología: SDD-0444.

Fuente de instrucciones del repositorio para Codex; `CLAUDE.md` solo importa este archivo. Habla con Sam en español venezolano neutro, con tuteo y sin voseo. El idioma rige también el copy del producto, los prompts, los comentarios de código y la documentación. Explica resultados y límites con evidencia.

## Seguridad, secretos y datos

- Nunca guardes secretos, tokens/PAT (`sbp_*`, `SUPABASE_ACCESS_TOKEN`), PII, contratos o financieros crudos ni archivos `.env*` en el repositorio, aunque estén ignorados. No copies `.env*` entre worktrees ni secretos automáticamente a worktrees.
- Producción Supabase es real: no leas filas de negocio/PII sin autorización explícita; no escribas datos ni apliques migraciones sin el OK nominal de Sam y el [runbook de producción](docs/runbooks/aplicar-migraciones-prod.md).
- Captura, movimiento o borrado de datos personales pasa por `.claude/skills/revisar-datos-ve/SKILL.md`.

## Frontera público ↔ ERP

- El sitio público habla con el ERP solo por HTTP a `NEXT_PUBLIC_HAILUWAY_API` (`/api/public/*`). Público no importa `@/lib/studio`, `@/lib/db` ni `@supabase/*`; el único puente compartido es `lib/shared/`. Studio y móvil sí usan Supabase; Back no importa Studio. Onboarding `app/invitar/` usa DB por diseño. Conserva los límites ESLint.
- Un merge a `main` publica la web automáticamente salvo que la publicación esté congelada. El vigilante está encendido y verificado desde el 2026-12-22 (timer `dtd-cargo-publicar.timer` activo y sin congelar): merge a `main` → Imagen Docker → Imagen publicable (`:publicable` con CI en verde) → `publicar-web.sh vigilar` en el VPS cada minuto. Puertas: migraciones del commit presentes en el ledger, huellas de compose/cron/functions iguales al repo, sharp, imagen anterior disponible para vuelta atrás, relevo sin corte por Traefik y smoke 14/0; si algo falla, vuelve a la imagen anterior y congela sola. Para mantenimiento o antes de migraciones, el Director congela (`publicar-web.sh congelar "<motivo>"` en el VPS y `gh variable set PUBLICABLE_CONGELADO --body si`) y descongela al terminar (`publicar-web.sh descongelar`, `gh variable delete PUBLICABLE_CONGELADO`, `gh workflow run publicable.yml`). La publicación manual sigue disponible con `publicar-web.sh publicar <sha> --aunque-congelado`. Vercel está en pausa; cada push a `main` arma su imagen; migraciones e interruptores en producción siguen pidiendo OK nominal. Si el vigilante se apaga o se congela, revisa esta regla y la de los carriles.

## Protección de main y flujo de trabajo

- Nunca desarrolles en `main`, el checkout principal, detached HEAD ni el árbol de otra sesión. Una tarea es una rama, un worktree y una sesión escritora; verifica raíz, rama y ownership antes de editar. Preserva trabajo preexistente y no copies cambios ajenos.
- La PR es la frontera de integración. No uses push directo a `main`, force, `--admin` ni merge desde un Worker; el Director integra con autorización y valida SHA y base. Tampoco elimines worktrees ni ramas sin evidencia de integración, respaldo remoto, estado limpio y ausencia de sesiones consumidoras.
- Commits selectivos y coherentes; nunca `git add -A`, reset destructivo ni reescritura de historia ajena. Publicar la rama propia o la PR requiere autorización del encargo; una vez dada, no se pide de nuevo. «Cerrar» no autoriza merge ni deploy.
- **Dirección** coordina, reconstruye estado, asigna, revisa PRs e integra; no programa producto en esa sesión. **Worker** ejecuta su tarea hasta implementación, pruebas, commits y handoff en un worktree aislado; no aprueba su propia PR, no fusiona ni publica. La coordinación usa el protocolo Orca nativo (sesiones coordinadora y trabajadoras, `worker-start`, `orchestration send`, items con `task-id`/`dispatch-id` y automations), sin skills legadas. Contrato canónico: [contrato de ingeniería Orca](docs/runbooks/contrato-ingenieria-orca.md). Carriles y contrato del tren: [runbook](docs/runbooks/codex-engineering.md#carriles-de-integración).

## Base de datos y migraciones

- Las migraciones viven versionadas en `supabase/migrations/`; una migración aplicada nunca se renumera. Cambios de DB, RLS o permisos van con revisión previa.
- El ledger de producción es validación de release: no apliques migraciones para conseguir verde ni antes de aprobar la PR. Las aplicaciones a producción van de a una, con el OK nominal que nombre cada migración y el [runbook](docs/runbooks/aplicar-migraciones-prod.md).

## Pruebas y validación

- Valida según el riesgo y registra PASÓ, FALLÓ, NO EJECUTADO o NO DISPONIBLE por comprobación con lo observado. No debilites aserciones ni elimines pruebas para conseguir verde.
- Cambios sensibles o de producto: `pnpm verify` (lint, tipos, tests, build y gates) o los pasos aplicables; la suite amplia también corre en CI. Para cambios triviales basta validación focal local y la CI (lint, typecheck, tests relacionados y build cuando aplique); no corras build ni e2e completos por reflejo.
- Comandos frecuentes: `pnpm install` (lockfile congelado), `pnpm test <archivo>`, `pnpm lint`, `pnpm typecheck`, `pnpm docs:check`, `pnpm sdd:check`, `pnpm governance:check`, `pnpm skills:check`, `pnpm harness:test`. Tabla canónica en [project-rules](docs/engineering/project-rules.md#comandos).

## SDD, gobernanza y handoff

- Cambios no triviales de producto o de comportamiento Studio reutilizan un SDD en `docs/specs/NNNN-slug/spec.md` y siguen la allowlist exacta de [AGENT-BRIEF](docs/governance/AGENT-BRIEF.md). Las políticas aprobadas del [registro](docs/governance/README.md) son normativas; cápsulas y plugins son derivados. Clasifica la evidencia como cumplimiento, no aplica, excepción o no conformidad.
- Las tareas Worker no triviales mantienen handoff durable en `.agents/handoffs/<task-id>.md`, separando pendientes de **FUERA DE ALCANCE DETECTADO**. Git, PR y SDD son las fuentes de estado; la conversación y `.harness/progress/` no son el registro maestro.

### Excepción: cambios web triviales

Un cambio web trivial de presentación o de solo lectura no requiere número SDD, spec, handoff ni bitácora obligatoria. Lo hace un solo responsable, en rama propia con PR, con validación proporcional (lint, typecheck, tests relacionados y build cuando aplique; la CI aplica su vía rápida).

Se considera trivial, por ejemplo: textos y copy, documentación que no sea de gobernanza, estilos, recursos estáticos y ajustes visuales de UI de solo lectura sin lógica nueva.

Nunca se consideran triviales: lógica de negocio, server actions, facturación, pagos o montos, permisos o sesión, datos personales, integraciones, base de datos o migraciones, dependencias o configuración y gobernanza. Ante cualquier duda, no es trivial: aplica el proceso completo.

## Versionado diario y últimas actualizaciones

- Cada día de trabajo en el ERP Studio queda como una versión diaria
  `AAAA.MM.DD.N` (por ejemplo `2026.12.22.1`). El sufijo `N` empieza en 1 y
  sube si el mismo día se registra otra versión.
- La entrada vive en `docs/actualizaciones/AAAA-MM-DD.json` (un JSON por día) y
  se muestra en Studio › Mi perfil › Últimas actualizaciones, agrupada por día y
  por tipo: nueva funcionalidad, mejora o corrección.
- **Obligatorio en cada PR con cambio visible:** agrega la entrada antes del
  handoff. Crea el archivo del día si no existe o edita el que ya está; suma una
  versión nueva (o un cambio a la versión aún no fusionada) con `version`,
  `fecha` y `cambios[]`. Cada cambio lleva `titulo`, `descripcion` corta,
  `tipo` (`nueva-funcionalidad` | `mejora` | `correccion`), `modulo`, `enlace`
  (ruta interna del Studio que empieza con `/` o `null`) y `pr` (URL
  `https://github.com/SoftAgentes/DTDCARGO/pull/NNN` o `null` mientras la PR no
  exista; se completa en la misma PR antes de pedir revisión).
- Si el archivo del día es nuevo, agrega su import estático en
  `lib/studio/actualizaciones/registro.ts`; las pruebas locales verifican que el
  registro y `docs/actualizaciones/` coincidan exactamente y que cada archivo
  valide sin errores.
- El handoff de cada tarea registra la versión y el archivo de actualizaciones
  tocado. No se inventan cambios de días anteriores: la primera entrada es la
  de la PR que estrenó el versionado (SDD-0738).
- Formato, validación, agrupación y vista viven en
  `lib/studio/actualizaciones/` y
  `app/studio/_components/wiring/UltimasActualizaciones.tsx`. Pruebas:
  `pnpm test lib/studio/actualizaciones app/studio/_components/wiring/__tests__/UltimasActualizaciones.test.tsx`.

## Lecturas y publicación

- Antes de producto lee [project-rules](docs/engineering/project-rules.md), el [contrato de ingeniería Orca](docs/runbooks/contrato-ingenieria-orca.md) y el [runbook de ingeniería](docs/runbooks/codex-engineering.md); marketing exige `docs/marketing/README.md` y actualizar ese árbol. Antes de visuales lee [BRAND.md](BRAND.md), [diseño](docs/design/README.md) y el Norte vigente; UI sustancial pasa por `/ui-check` (no invoques el inexistente `ui-ux-designer`).
- Handoffs históricos son evidencia fechada, no instrucciones de publicación; al retomar trabajo antiguo adopta esta metodología sin resetear ni mover su trabajo.
- Memoria compartida entre agentes: repo privado `dtd-cerebro`, clonado junto al checkout principal (`../dtd-cerebro`). Al empezar, `git pull --ff-only` ahí y lee su `INDICE.md`; lo aprendido va como nota en su `buzon/`. Este repo es público: nada de ese repo se copia aquí.
- No publiques, fusiones ni despliegues sin pedido explícito. Un merge a `main` publica la web automáticamente si no está congelada; el congelar/descongelar, la publicación manual de un commit exacto y la vuelta atrás se rigen por el [runbook de publicación](docs/runbooks/publicacion-automatica-web.md).
