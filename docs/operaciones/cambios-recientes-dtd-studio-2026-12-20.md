# Cambios recientes de DTD Studio (2026-11-20 a 2026-12-20)

**Para:** Miguel, supervisor de personal · **Preparado:** 2026-12-20 ·
**Fuentes:** `git log --first-parent` de `main` entre 2026-11-20 y 2026-12-19,
specs en `docs/specs/` (0686–0719 y anteriores) y `docs/specs/README.md`.

> **Cómo leer esta lista.** «Entregado en main» = hay commit/PR fusionado en ese
> rango. «Spec aprobada / en curso» = el documento existe y está aprobado o en
> progreso, pero no todos sus criterios tienen por qué estar publicados. No
> incluye cambios de la propia SDD-0720 (API de lectura), que va aparte.

## 1 · Permisos, accesos y seguridad

| Cambio | Estado | Fuente |
|---|---|---|
| Accesos adicionales por persona (`studio_user_module_grants`): suman ver/editar por módulo solo al rol, con motivo, vencimiento opcional y auditoría. `users` y `admin` quedan de solo lectura efectiva como extra; las capabilities (aprobar, anular, borrar) no se conceden por esta vía. | Vigente en código (SDD-0622, migr 0538) | `docs/specs/0622-*`; `lib/studio/rbac.ts`; `lib/studio/user-module-grants-queries.ts` |
| Solo el superadministrador de plataforma crea administradores; se separa «superadmin» de «admin del tenant» y se endurecen feature flags y llaves (`is_platform_admin()`). | Migración/código con revisión en curso (SDD-0633, 0634, 0636, 0681) | `docs/specs/0633-*`, `0634-*`, `0636-*`, `0681-*` |
| El rol `support` sigue siendo solo lectura en la UI y en las acciones (no edita ningún módulo); en esta ventana se reforzó el candado de dinero/gastos y que soporte no cree cotizaciones, órdenes, mensajes ni borre. | Vigente (SDD-0624, 0540, 0528) | `lib/studio/rbac.ts`; tests `rbac-guard-gates-con-tenant` |
| «Conversaciones» pasa a llamarse «Soporte» en todo el sistema. | Spec aprobada (SDD-0707) | `docs/specs/0707-conversaciones-a-soporte/spec.md` |
| Verificación en dos pasos (AAL2/TOTP) para acciones sensibles: **decisión tomada y spec aprobada; todavía no hay código ni enrolamiento**. Las cuentas de servicio (cron/integraciones) quedan fuera y se autentican con su propia llave. | Spec aprobada, sin implementar (SDD-0706) | `docs/specs/0706-studio-verificacion-dos-pasos/spec.md` |
| Modo de prueba personal en Studio: datos ficticios para practicar sin tocar la base real. No crea documentos reales. | Fase 1 entregada en main (SDD-0713) | PR #800, #804, #811, #812, #813 |

## 2 · Embarques y contenedores

| Cambio | Detalle de flujo / campos / estados | Estado |
|---|---|---|
| Vista Embarques por contenedor (SDD-0643, 0661, 0665, 0711, 0710, 0689, 0715) | Nivel 1 contenedor (`DTD-CONSOL-…`, consolidado o FCL, número DTD desde notas), nivel 2 clientes, nivel 3 embarques. Franja de totales (CBM, cajas, peso, «Sin facturar»), cajas y CBM por proveedor en el detalle, peso total del contenedor y por cliente, fila con insignia de rastreo, encabezado con peso y «Total sin facturar», «Asignar cliente» y ficha en panel derecho. | Entregado en main (varias PR; la 0715 es específica del panel derecho) |
| Facturar desde Embarques (SDD-0674, 0690, 0718) | El botón «Facturar» ya no emite de una: abre una **previsualización flotante** con la factura tal como saldrá; «Editar ítems y precios» abre un **segundo modal** que guarda la pre-orden (`borrador`) y vuelve a la previsualización; «Facturar» pide un último «Sí, emitir». Cliente sin pre-orden: el editor se abre vacío y al guardar crea la pre-orden ligada al embarque. «Facturar todo» muestra la lista de pendientes con su total. La emisión sigue enviando correo, asiento y aviso. Permisos: leer/guardar/crear pre-orden exige `invoices` (edición); el rol `support` no factura. | Entregado en main (PR #864, #866, #867); spec 0718 aprobada |
| Partir un embarque, corregir medidas y referencia de grupo (SDD-0673) | Operación permite partir un embarque en dos, corregir cajas/CBM/peso y anotar referencia de grupo; la base exige rol `operations` o `admin`. | Código/migración en main (SDD-0673) |
| Pasar un embarque a otro cliente (SDD-0645) | Operaciones/comercial corrige el dueño con registro de auditoría; la base exige `operations`, `commercial` o `admin`. | En main |
| Cascada al cambiar el dueño (SDD-0699) | Reasignar un embarque o fusionar clientes arrastra datos relacionados de forma consistente. | Spec aprobada |
| Tracking en vivo por contenedor (SDD-0659) | Mesa de control con mapa central y avance por contenedor; estados de avance y contenedores sin novedades. | Spec en progreso; partes en main |
| Almacén China (SDD-0682, 0697) | Pantalla única «en almacén / en camino / pendiente»; indicadores de carga con catálogo propio e historial; etiquetas con color. | Specs en progreso / aprobadas; partes en main |

## 3 · Clientes, comercial y portal

| Cambio | Detalle | Estado |
|---|---|---|
| Ficha 360° del cliente (SDD-0650, 0669) | Reorganización de la ficha con embarques, saldos y accesos; pestañas y anchos revisados. | Spec en progreso; partes en main |
| Código anterior del cliente (SDD-0664, 0668) | El código legado se muestra, se busca y enlaza al cliente vigente; portal muestra el código anterior como informativo. | En main / propuesta |
| Búsqueda amplia y fusión manual de clientes (SDD-0712, 0651) | Fusiona fichas campo por campo conservando historial; borrador. | En main la 0712 (migr 0572); 0651 propuesta |
| Datos duplicados y fuentes únicas (SDD-0695) | Identidad, correo y asesor con una sola fuente; reglas de deduplicación. | Spec aprobada |
| Dirección de entrega (SDD-0694, 0696) | Una sola fuente para la dirección; aviso y pedirla desde el portal; dirección del cliente final de un aliado. | Specs aprobadas |
| Invitación al portal por link (SDD-0646) y `/entrar` reconoce el correo (SDD-0672) | El cliente del legado completa su acceso; la pantalla de entrada dice qué pasó con el correo. | En main |
| Portal: vista simple / Pro (SDD-0654), aceptación de T&C limita el portal y no la facturación (SDD-0693), enlace del cliente (SDD-0701) | Cambios de experiencia y reglas del portal. | Aprobadas / en progreso |
| Soporte del portal por casos con archivos y Chatwoot (SDD-0719) | Hilos de soporte por caso con estados, respuestas y adjuntos; interruptor `soporte_casos` apagado por defecto; la migración 0574 está declarada pendiente de aplicar. Con el interruptor apagado, «Nuevo caso» y el detalle responden 404 como antes. | Spec aprobada; PR #865 y #871 en main; migración pendiente |

## 4 · Dinero: todo en dólares y formato venezolano

| Cambio | Detalle | Estado |
|---|---|---|
| Regla «todo el sistema en dólares» (SDD-0687 §23–§25) | Lo que se muestra y suma va en USD con la tasa guardada en cada documento (nunca la del día). Documentos en VES/CNY guardan su moneda y tasa; sin tasa se muestra en su moneda con la etiqueta «Sin tasa» y queda fuera de totales. Bolívares/yuanes solo en factura fiscal o reporte pedido. | Vigente en `project-rules.md`; implementación en varias PR (cobros, facturas, PDF, tesorería, fidelización, órdenes) |
| Cifras en formato venezolano (SDD-0687) | Punto de miles y coma decimal (`1.234,50`) en entradas y salidas; PDF de factura y comprobante en dólares con la tasa de la factura; redondeo por renglón; saldo exacto en cobros. | Entregado en main (fases 1–4 y §24–§25) |
| Cobranzas y facturación en USD | Registrar cobro pide USD y convierte en servidor con la tasa guardada; sin tasa o residual que redondea a USD 0,00 usa moneda original con aviso; sin saldo bloquea. | Entregado en main (PR #875–#881, #870, #874) |
| Cuenta pagadora, conciliación bancaria y cobro manual recuperable (migr 0581–0583, SDD-0488/0489) | Recuperación del asiento de cobros manuales, cuenta pagadora en órdenes de proveedor y guardas de conciliación bancaria. | Migraciones aplicadas en prod durante la ventana |
| Pagos previos de Compras (SDD-0071 / migr 0584) | Solicitud, aprobación y seguimiento del pago previo con aprobación por intento; permisos de lectura/edición separados (contabilidad/admin); constancia e historial. La 0584 estaba declarada pendiente de aplicar al cierre de este documento. | Código/PRs en main; migración pendiente según baseline |
| Tesorería y proveedores nacionales (SDD-0044, 0582) | Alta de proveedores nacionales y formularios en dólares con fecha de Caracas. | En main |

## 5 · Reportes y exportaciones

| Cambio | Detalle | Estado |
|---|---|---|
| Cobertura de facturación por contenedor (SDD-0574) | Nuevo reporte de cobertura por contenedor con exportación XLSX; en main (PR #904, 2026-12-19). | Entregado en main |
| CSV del Constructor con centavos (SDD-0052) | El CSV conserva centavos; prueba de expectativa actualizada. | Entregado en main |
| Reportes financieros (`reports`) | Siguen siendo módulo de dinero: solo `accounting` (+ admin). No accesibles para el rol de lectura de Miguel. | Sin cambio de permiso |

## 6 · Nómina y personal (excluido del acceso de Miguel)

- **Ficha 360° del empleado** (SDD-0652): datos, nómina, acceso y documentos; en progreso.
- **Nómina: reglas al día con la ley a noviembre de 2026 y faro** (SDD-0653): actualización normativa y ayudas; en progreso.
- **Finiquito lee y conserva ajustes de liquidación** (SDD-0658): en progreso.
- La RLS y la matriz RBAC mantienen `nomina` solo para `accounting` (+ admin). La cuenta de servicio de lectura **no** recibe `nomina:read` ni equivalente; la migración 0586 lo impide en el CHECK de scopes.

## 7 · Experiencia, navegación y sistema

- **Color de acción azul** (SDD-0686): web, portal, ERP y móvil pasan a azul de acción; el rojo queda para alertas/errores; foco azul y textos legibles (`--ink-soft`).
- **Simetría de pantallas** (SDD-0688): un encabezado, tres anchos de panel, reglas de botones/mensajes; fases en main.
- **Menú lateral y de usuario** (SDD-0709, 0714): menú lateral cerrado con lista flotante por grupo; Finanzas ordenada por flujo; vista y tema guardados en la cuenta del usuario.
- **Administración directa** (SDD-0708): un clic a cada sección y menú por tema.
- **Calculadora solo en m³** (SDD-0716): entradas y ayudas de calculadora en metros cúbicos.
- **Fechas del Studio** (SDD-0660): campo con máscara y calendario; estándar de fechas.
- **CBM hasta 4 decimales** (SDD-0667).
- **Botones que muestran trabajo** (SDD-0678): «Guardando…» y prevención de doble envío.
- **Stack** (SDD-0656): actualización de Next.js y Node por seguridad (PR #899).
- **Oficina_Virtual / IA** (SDD-0700–0705): tapar datos personales antes del modelo, enlace del cliente que escala sin llamar al agente, modelo real por llamada, respaldo OpenAI, pantalla de cadena y costo, aviso y guion de servicio. Specs propuestas/en progreso con partes en main; no afecta los permisos de Miguel.
- **Chatwoot 4.20.1** (SDD-0679): subida de versión y análisis; Bandeja rediseñada y accesos por persona (SDD-0675, 0677, 0680).

## 8 · Lo que esto implica para el acceso de Miguel

- La cuenta de servicio de solo lectura (SDD-0720) expone **embarques,
  contenedores, clientes, pre-órdenes sin montos y un resumen operativo**.
- **No** expone facturación, contabilidad, tesorería, nómina/sueldos ni
  administración, ni siquiera como lectura.
- Los cambios de permisos recientes (accesos por persona, solo superadmin crea
  admin) aplican al equipo humano dentro del Studio; la llave de Miguel no es
  un usuario humano y no puede recibir extras por persona.
