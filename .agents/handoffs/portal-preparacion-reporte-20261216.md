# portal-preparacion-reporte-20261216

Responsable y sesión: portal-0365-20261216. Estado: lista para revisión.
Ruta relativa al contenedor de proyectos: DTD-worktrees/portal-preparacion-reporte-20261216.
Rama: codex/portal-preparacion-reporte-20261216.
Base: 6a3d7cb677c391dc6b869bce6c5a36c590f7292f.
SDD: docs/specs/0365-payment-report-command-safety/spec.md.
Alcance: lib/portal/__tests__/payment-report-ui.test.tsx y este documento.
Autorización: cambios y commit locales. Publicación e integración pendientes.

## OBJETIVO ORIGINAL
Corregir la sincronización de la prueba de preparación fallida del Portal.

## COMPLETADO
- Conserva el rechazo inmediato original y añade una variante con promesa controlada que observa Preparando… deshabilitado antes de rechazar.
- Ambas esperan mediante waitFor que Preparar reporte esté habilitado tras el aviso.
- Conservan el aviso y la ausencia de alta; comprueban ausencia de PAGO-RESULTADO-INCIERTO al recuperar el botón.
- Sin esperas de duración fija, aumentos de timeout, reintentos de escritura ni cambios de producto.

## VALIDACIÓN
- PASÓ pnpm install --frozen-lockfile, sin copiar archivos de entorno.
- PASÓ guard y verificación de titularidad sobre la base y ruta asignadas.
- PASÓ ambas variantes en tres procesos aislados: dos pruebas por proceso, seis ejecuciones exitosas.
- PASÓ suite final: payment-report-ui, payment-report-actions, payment-report-commands, payment-report-preparation y payment-report-consumers: cinco archivos, 386 pruebas.
- PASÓ ESLint del archivo final y git diff --check.
- PASÓ pnpm typecheck; segunda corrida incremental sobre el archivo final también terminó con código 0.
- NO EJECUTADO pnpm verify ni build: validación acotada a pruebas, sin ejecución global simultánea.
- La evidencia histórica muestra la consulta inmediata del botón en línea 208. No se afirma una nueva reproducción roja del fallo intermitente; el control determinista valida el estado pendiente y su recuperación, además de repetir la variante original.
- Registros externos al repositorio, referencia relativa a la carpeta de evidencias: portal-preparacion-reporte-20261216/ambas-aislado-1.log, ambas-aislado-2.log, ambas-aislado-3.log, ambas-suites.log, ambas-lint.log y types-final.log. Instalación: portal-install.log en la carpeta de evidencias.

## COMMITS
Commit que contiene este documento: corrección y cobertura local de la prueba.

## PR / BRANCH
Sin PR ni push. Rama y base indicadas arriba.

## PENDIENTES DE ESTA TAREA
Ninguno de implementación o validación local. Integración y publicación pendientes.

## FUERA DE ALCANCE DETECTADO
Ninguno. Sin consultas a datos reales ni producción.

## HANDOFF AL DIRECTOR
Revisar el commit local y decidir su publicación. Conservar rama y worktree. La titularidad se libera tras verificar el commit y el árbol limpio; la comunicación de cierre confirma el resultado.
Impacto documental: solo este documento de entrega. No cambia contratos, reglas de producto ni la SDD.
