# Exportador XLSX de cobertura por contenedor

- Owner/sesión: codex-container-report-xlsx, subencargo del Director.
- Fecha: 2026-12-17. Estado: en-progreso.
- Worktree: `DTD-worktrees/container-report-xlsx`; rama `codex/container-report-xlsx`.
- Base: `origin/main` en `6ba68dcf276efd4786714b4344bb95594b623642`.
- SDD: 0574, adenda a cargo del Worker de cobertura.
- Objetivo: exportar las filas filtradas y los totales recibidos, con criterios, filtros, advertencias y fechas Caracas en un XLSX verificable.
- Alcance: `lib/studio/reports/container-report-xlsx.ts` y su test; este handoff. Sin UI, queries, builder-types, datos reales ni dependencias nuevas.
- Aceptación: reabrir binario sintético, comprobar hojas, filas, totales, números, identificadores de texto y neutralidad de fórmulas/hipervínculos.
- Dependencia: cobertura adapta su modelo al contrato del exportador, importado al pulsar descargar.
- Permisos: commits locales y handoff; sin GitHub, merge ni producción.
- Inicio: Worker, AGENTS, reglas de proyecto, runbook y AGENT-BRIEF leídos. Guard y claim comprobados antes de escribir. Director cubre dtd-cerebro.
- Gobernanza: cumplimiento de aislamiento y exportación mínima mediante columnas explícitas. AUD-01/AUD-02 de logs no aplican al contenido: este reporte no exporta eventos de auditoría. Sin componentes visuales propios.
- Validación confirmada: instalación `pnpm install --frozen-lockfile` PASÓ (817 paquetes reutilizados, sin cambios de manifiesto/lock). `vitest run lib/studio/reports/container-report-xlsx.test.ts` PASÓ 6/6: relectura XLSX, mismas filas/totales/orden, números, texto con ceros e identificadores largos, null/0, vacío, corte/generación Caracas, criterios/filtros/advertencias y XML sin fórmulas ni vínculos externos. Datos exclusivamente sintéticos. `git diff --check` y guard con owner PASARON.
- ESLint focal `--max-warnings 0`: PASÓ sin salida de error. Typecheck: en ejecución. Canónica `pnpm verify` NO EJECUTADA en este subárbol: corresponde a la rama de cobertura después de incorporar el exportador y su adaptador/UI.
- Impacto documental: API documentada en el módulo y aceptación en este handoff; adenda/allowlist coordinadas con cobertura. Ninguna regla canónica nueva.
