# Menú de Finanzas en Studio

## OBJETIVO ORIGINAL

Rama local finanzas sobre 6e79fdcfee36b803540efa0d3d21a8fa36ababf5. Worker y claim worker-finanzas-menu en el worktree DTD-worktrees/finanzas. SDD-0709, adenda de agrupación. Reordenar el menú por flujo, conservar permisos y enlaces, y validar la navegación expandida y colapsada. Alcance exclusivo de presentación del menú, i18n y sus pruebas. Autorizado commit local.

## COMPLETADO

- Finanzas abre Facturación y cobro, Gastos y caja, Contabilidad y fiscal, Análisis y Personal. Dentro de esas secciones se ven los enlaces permitidos. El orden coincide cuando el menú está abierto o flotante.
- Se conservan las rutas, los IDs, los filtros, el indicador de ruta y el contador de alertas de Gastos. Los encabezados de Finanzas quedan fijos al abrir el grupo para ahorrar un clic por sección.
- Facturación emite y Cobranzas aplica el cobro. Gastos registra el egreso y Tesorería concentra caja y obligaciones por pagar. Contabilidad y Fiscal reflejan los movimientos y obligaciones fiscales. Costing y Reportes se consultan después del registro. Nómina conserva el acceso separado dentro de Personal porque su información tiene permisos propios.
- Adenda y allowlist exacta registradas en SDD-0709. El alcance de los documentos existentes de Facturación, Gastos, Tesorería y Contabilidad se conserva.

## VALIDACIÓN

- 241 pruebas en ocho suites. Las del menú y preferencias cubren las dos vistas, rol de Operaciones y paridad por rol. Las demás comprueban RBAC, guardas de rutas y controles del chrome. Pasaron ESLint focal, docs:check, sdd:check, governance:check, components:check y diff check.
- Chromium local sobre el componente real, con adaptadores de navegación, marca renderizada con imagen local y datos ficticios. Confirmados orden visible, alerta de Gastos, foco inicial, flecha y Escape. Capturas locales en outputs/finanzas-menu-visual/expandido.png, colapsado.png y movil.png. Se verificó el diálogo a 375 px.
- Revisión UI del cambio. Los títulos usan tokens, pueden envolver al achicar el ancho y conservan los enlaces, el contraste y el foco del menú. El laboratorio usa tipografía de respaldo local. La comprobación autenticada en el entorno de Studio queda pendiente.

## COMMITS

Ver el SHA de este commit selectivo en finanzas.

## PR / BRANCH

finanzas local, sin publicación.

## PENDIENTES DE ESTA TAREA

El verify completo se ejecuta al cerrar la rama de integración. El recorrido de gastos por contenedor se valida por separado.

## FUERA DE ALCANCE DETECTADO

Las fronteras entre Gastos, Tesorería y Contabilidad requieren un modelo explícito para destinatario, obligación y registro contable. Esta agrupación mantiene los módulos como entradas independientes para sus permisos y acciones.

## HANDOFF AL DIRECTOR

Integrar las comprobaciones de la rama con el cambio de Gastos cuando ambos estén listos y revisar el recorrido de Finanzas con roles autorizados. La propuesta de orden es navegar por flujo sin fusionar permisos ni obligar a entrar primero por un módulo padre.
