---
sdd: "0717"
title: "Diario de actualizaciones para usuarios con cuenta"
status: proposed
confidencialidad: interna
---

# Diario de actualizaciones para usuarios con cuenta

Fecha de propuesta: 2026-11-24. Responsable propuesto: Director de ingeniería, con revisión editorial del responsable de producto y revisión de seguridad cuando corresponda.

## Estado y objetivo

**Propuesta documental; ningún comportamiento descrito aquí está activado por este SDD.** El encargo termina con análisis, spec y handoff local; no implementa interfaz, permisos, datos, flags ni automatizaciones. La aprobación funcional, implementación, integración y publicación quedan pendientes.

Permitir a cualquier persona con cuenta conocer qué cambió, cuándo estuvo disponible y cómo le afecta, con lenguaje cotidiano y sin tener que leer commits. Tener cuenta da acceso al diario general; no concede acceso a notas restringidas ni a funciones adicionales.

## Inventario comprobado en código

Inspección estática del checkout base `679396a633fbbf063cf498e8aefe3bd5320b58e9`; no se observó GUI ni producción. Las referencias siguientes identifican evidencia existente, no destinos autorizados para editar.

| Superficie | Evidencia | Alcance actual y oportunidad |
|---|---|---|
| Studio / Administración | `app/studio/(app)/admin/actualizaciones/page.tsx:2`, `layout.tsx:5`; `admin/_components/admin-sections.ts:237` | Versiones instaladas/disponibles de Chatwoot, pedidos y análisis; gate admin en página y layout. No es diario DTD ni debe abrirse a todos. |
| Studio / ayuda | `lib/studio/guia/recorridos.ts:2`, `app/studio/(app)/_actions/guia-actions.ts:4` | Recorridos por pantalla y preferencias propias; ayuda de uso, sin historial de entregas. `StudioSidebar.tsx` usa módulos autorizados; no colocar el diario bajo admin. |
| Portal Pro | `app/portal/_components/PortalSidebar.tsx:96` y `app/portal/(app)/soporte/page.tsx:1` | Más incluye Academia y Soporte. Soporte integra conversación y reclamos; no equivale a notas del sistema. |
| Portal simple | `app/portal/(app)/_simple/BotonGuia.tsx:8`, `GuiaPortal.tsx:17`, `Ayuda.tsx:5`; `app/portal/(app)/layout.tsx:88` | Guía desde barra/selector móvil, consejos, recordatorios y glosario. El diario debe ser accesible en ambas vistas, sin obligar a pasar a Pro. |
| Móvil operativo | `app/m/_components/MobileHeader.tsx:2` | Cabecera compartida y slots de acción para /m. Debe conservar retorno al contexto operativo. No se comprobó un acceso vigente al diario. |
| Back editorial | `app/back/(app)/_components/BackSidebar.tsx:18` | Navegación a Noticias, Glosario y administración con roles; no asumir que sus usuarios tienen Studio o Portal. |
| Web pública | `app/noticias/_components/ActualidadHub.tsx:31` | Noticias y categoría novedades-dtd, contenido editorial público. No reutilizarla como contenedor de notas internas. Consentimiento de novedades de registro tampoco equivale a suscripción al diario. |

Búsqueda de nombres de rutas y términos novedades, ayuda, versiones, actualizaciones y changelog en app/components/lib: no se identificó un diario transversal de entregas en este checkout. Esta ausencia es resultado acotado de inspección estática, no certificación de todo el sistema ni del despliegue.

## Referencia y criterio de diseño

Referencia oficial consultada el 2026-11-24: [Releases de Orca](https://github.com/stablyai/orca/releases), en particular v1.4.273. La página presenta versión y fecha, resumen del impacto y detalle agrupado. Adoptamos esa lectura progresiva; no copiamos distribución, estilos, descargas, listado de PR ni interfaz GitHub. El diario DTD prioriza la tarea del usuario y conserva la identidad del Norte.

## Acceso, audiencia y enlaces propuestos

Ruta canónica propuesta `/actualizaciones` y detalle `/actualizaciones/[slug]`, protegidos por sesión, independientes de admin. Registrar estas rutas y verificar sus middleware/gates en un futuro slice; hoy no existen por esta propuesta. Entrada persistente «Novedades» en el menú de usuario de Studio, Portal simple/Pro, Back y /m, reutilizando sus shells. Un usuario con cuenta pendiente de verificación puede leer notas generales desde su área de cuenta, sin saltarse la verificación requerida para otros módulos. Cuenta inhabilitada conserva las restricciones de autenticación vigentes. Sin sesión: autenticación y retorno solo a ruta interna validada.

Cada nota declara audiencia explícita: todas las cuentas, Portal, Studio, Back o móvil operativo, además de capacidades requeridas cuando aplique. Una persona multirrol recibe la unión de notas permitidas sin duplicados. La audiencia se resuelve en servidor con la identidad y capacidades vigentes, antes de búsqueda, conteos, paginación o serialización. Nunca entregar notas restringidas para ocultarlas con CSS. Cachear por contexto de autorización o usar respuesta privada; no compartir resultados entre cuentas.

Notas generales no contienen datos de tenants ni contenido exclusivo de un rol. Se puede publicar una explicación general independiente de una nota interna restringida. El acceso al detalle aplica el mismo filtro que la lista: slug ajeno devuelve estado genérico de no disponible sin título ni fragmentos. El destino de cada CTA requiere autorización y disponibilidad efectiva; si no las tiene, omitir enlace y explicar solo lo pertinente. La ruta de destino vuelve a validar permisos. No enlazar PR privadas, paneles admin, URLs con tokens ni datos de clientes.

## UX mínima y maqueta textual

Se recomienda incluir esta maqueta: hace revisable el flujo sin dar por aprobada una apariencia. Es una estructura de contenido, sin tokens nuevos ni mockup visual.

```text
Novedades
Qué cambió y cómo te ayuda.
[Buscar en las novedades] [Categoría: Todas] [Periodo: Todo]
12 resultados                                      [Limpiar filtros]

24 nov 2026 · Entrega DTD-AAAA-MM-DD.N
Función · Portal
Encuentra un envío más rápido
Ahora puedes ... [resumen breve]
Disponible para ... · No requiere ninguna acción.
[Leer detalle]

[Ver más novedades]
```

Página de detalle: volver a resultados conservando filtros y posición; título, categoría, audiencia legible, fecha de disponibilidad, identificador de entrega, impacto, cómo usarlo, acción requerida o «No requiere ninguna acción», limitaciones y estado actual. «Copiar enlace» informa éxito accesible. El detalle es el enlace individual permanente; no depende de un modal.

Lista descendente por fecha efectiva de disponibilidad, agrupada por día/entrega. Un identificador de entrega no afirma compatibilidad semántica ni sustituye el SHA interno. Mostrar fecha en español venezolano y zona America/Caracas, almacenar instantes ISO UTC; distinguir disponibilidad, publicación editorial y última corrección. El historial conserva notas antiguas, correcciones y estados, sin reordenar silenciosamente por edición.

Categorías exclusivas por nota: Función (capacidad nueva), Mejora (facilita algo existente), Corrección (resuelve un fallo), Seguridad (protección y acciones seguras). Dividir entregas mixtas en notas independientes. Búsqueda por título, resumen y detalle autorizado, sin distinguir mayúsculas ni tildes; combinar con categoría y periodo inclusivo según fecha local. Parámetros de URL reproducen filtros y paginación; el backend limita tamaño de consulta y página. 20 notas por página, botón «Ver más», sin desplazamiento infinito obligatorio. URL nueva con filtros reinicia página.

Estados: carga con mensaje accesible; diario vacío («Todavía no hay novedades publicadas para tu cuenta»); búsqueda sin resultados con limpiar filtros; error con reintentar conservando consulta; sesión vencida con retorno seguro; detalle retirado con mensaje genérico si no es visible. Sin modal automático, badge de no leído, notificaciones ni persistencia de lecturas en el MVP.

Móvil: una columna a 320 CSS px sin desbordes, filtros apilados, botones táctiles de al menos 44 px, textos y enlaces que ajustan línea. Navegación por teclado completa, foco visible y retorno estable, encabezados semánticos, etiquetas de formulario, anuncio del conteo sin robar foco y estado de copiado con aria-live. Categorías y estados llevan texto, no solo color. Contraste AA y zoom 200%; reducir movimiento según preferencia. Reutilizar componentes y tokens del Norte; aprobación visual por /ui-check antes de una UI sustancial.

## Fuente canónica y ciclo editorial propuestos

Fuente única futura: catálogo editorial versionado en Git, separado de docs/specs, con un registro interno de trazabilidad y una proyección segura para usuarios. No crear ese catálogo en esta tarea. Las vistas consumen la misma proyección; no duplican notas por shell. No importar lib/studio, lib/db ni Supabase desde público; compartir tipos puros por lib/shared si el diseño futuro lo exige.

Contrato mínimo de nota: id/slug inmutable, entrega, categoría, título, resumen, detalle, impacto, audiencia/capacidades, acción requerida, enlaces tipados a destinos permitidos, fecha efectiva, fecha editorial, revisión, estado y disponibilidad por audiencia. Registro interno separado: PR/SHA, cambios cubiertos, responsable, revisor, evidencia del despliegue y motivos de exclusión. Ningún campo interno llega al cliente por accidente.

Cada cambio del sistema, incluido infraestructura, dependencias y documentos operativos, debe vincularse a una nota de impacto o a una justificación interna explícita de ausencia de impacto visible. Una nota puede cubrir varios cambios; la matriz de trazabilidad cubre todos los cambios de la entrega. Ejemplo de justificación: «Refactor interno sin modificación observable; validación y responsable registrados». No generar automáticamente notas públicas desde títulos de commits.

Flujo propuesto: autor prepara borrador con la PR; responsable de producto revisa claridad/audiencia y Director valida trazabilidad; seguridad revisa las notas de protección. Merge o CI verde no publica una nota. El Director confirma SHA/imagen realmente servido, comprobación funcional del cambio y estado de flags por audiencia; solo entonces registra evidencia y habilita publicación de las notas verificadas. Fallo de verificación conserva borrador. La aprobación de este SDD no autoriza cambios de producción ni encender flags.

Estados editoriales: borrador → revisado → verificado en despliegue → publicado; correcciones crean revisión con fecha. Flag apagado mantiene la nota en borrador; despliegue parcial publica únicamente a la audiencia con disponibilidad demostrada y dice su alcance, sin prometer acceso universal. Si se amplía, registrar nueva fecha de disponibilidad para la nueva audiencia. La implementación debe definir cómo invalidar caché al cambiar permisos o disponibilidad antes de servir contenido.

Rollback: actualizar inmediatamente el estado a «Temporalmente no disponible», retirar CTA y explicar impacto/alternativa segura; conservar el enlace e historial para audiencias autorizadas. No borrar la evidencia de publicación. Restauración requiere nueva verificación y fecha de reactivación. Si la propia nota expone información indebida, retirarla de la proyección, invalidar caché y conservar auditoría interna restringida; el enlace externo responde de forma genérica.

## Privacidad y ejemplos ilustrativos

No incluir PII, capturas reales, montos, contratos, tenants, secretos, infraestructura, rutas internas vulnerables, instrucciones de explotación ni evidencia cruda. Seguridad comunica beneficio, alcance y acción segura; el diagnóstico detallado queda en el registro interno restringido. Sanear contenido y enlaces; no admitir HTML arbitrario. Retirar enlaces que dejen de estar autorizados. El diario no sustituye una comunicación de incidentes.

**Ejemplo ficticio de función, no disponible ni comprometido:** «Encuentra tus envíos por referencia». Categoría Función; audiencia Portal con acceso a envíos; entrega DTD-EJEMPLO-01; fecha ilustrativa 24 nov 2026. «Escribe una referencia en Mis envíos para encontrar el envío que buscas». Acción: ninguna configuración previa; CTA Mis envíos solo con permiso y disponibilidad verificada. No utilizar este ejemplo como anuncio real.

**Ejemplo ficticio de seguridad, no declaración de incidente ni parche aplicado:** «Más protección al abrir enlaces de tu cuenta». Categoría Seguridad; audiencia todas las cuentas; fecha ilustrativa 24 nov 2026. «Reforzamos la validación de los enlaces de acceso. Si un enlace caducó, solicita uno nuevo desde la pantalla de acceso». Acción: solo si el enlace expiró; sin CTA a administración, sin mecanismo vulnerable, endpoints o datos personales. Su publicación real exigiría comprobar que ese comportamiento existe.

## Criterios verificables de aceptación futura

1. Una cuenta de cada superficie llega al diario sin permiso admin; una cuenta pendiente solo ve notas generales, sin desbloquear módulos. Sin sesión no se entrega contenido.
2. Matriz con cliente, operador, editor y administrador, dos tenants y multirrol: lista, búsqueda, conteos y detalle excluyen notas ajenas en HTML, payload y caché. Cambiar permisos invalida resultados; slug restringido no filtra metadatos.
3. Cada categoría filtra correctamente; búsqueda con/sin tildes combina periodo y categoría; recargar URL y volver del detalle conserva estado; vacíos y errores permiten recuperarse.
4. Cada nota tiene enlace estable, fecha efectiva y estado legible; correcciones conservan historial. No hay duplicados al paginar.
5. Fixture de entrega con cambios visibles e internos: todos tienen nota o justificación revisada; CI/merge sin despliegue no publica; fallo de smoke, flag apagado o rollout ajeno tampoco.
6. Simular rollout parcial, rollback y restauración: audiencia exacta, CTA retirado y estado actualizado, caché invalidada y cronología preservada.
7. A 320 px, zoom 200%, teclado y lector de pantalla se usan búsqueda, filtros, detalle y copiado; contraste AA, foco y etiquetas comprobados en UI real.
8. Revisión de proyección y ejemplos confirma ausencia de PII, secretos, enlaces restringidos y HTML peligroso; nota de seguridad revisada antes de publicar.

Estos criterios son de implementación futura y están NO EJECUTADOS en esta tarea documental. La aceptación del encargo documental consiste en inventario, propuesta, índice, handoff y gates documentales, sin activar producto.

## Roadmap y decisiones pendientes

- Fase 0 (esta tarea): análisis y SDD proposed, revisión de Sam/Director. Elegir nombre visible, ubicación exacta en cada shell y responsable editorial nominal.
- Fase 1: aprobar contrato y matriz de autorización, crear catálogo/proyección y trazabilidad con fixtures; definir evidencia de despliegue y operación editorial. SDD y allowlist de implementación propios.
- Fase 2: lista/detalle y accesos en todas las superficies, filtros, responsive y accesibilidad; revisión de gobernanza y /ui-check, pruebas de criterios 1–8 antes de publicación.
- Fase 3: piloto con notas reales verificadas; comprobar rollback y cadencia. Lecturas, badges y notificaciones solo tras decidir utilidad, privacidad y alcance por separado.

No seleccionar CMS ni automatizar publicación antes de validar el flujo manual propuesto. Pendiente decidir retención del registro interno, responsables suplentes y política editorial de seguridad. No se aprueba ninguna política nueva mediante esta spec.

## Allowlist documental exacta del encargo

- `docs/specs/0717-diario-actualizaciones-usuarios/spec.md`
- `docs/specs/README.md` (regenerado por herramienta canónica)
- `.agents/handoffs/task_bf8523594401.md`

Ningún archivo de producto, catálogo, migración, configuración o flag se modifica. Reserva canónica local en ref propia y stub incorporado a actualizaciones; sin push, PR ni ingreso al tren actual.
