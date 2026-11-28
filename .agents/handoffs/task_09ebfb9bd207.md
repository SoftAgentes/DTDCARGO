# SDD-0688 · Continuidad de foco de ciudades

Owner task_09ebfb9bd207; sesión 875abeb4-8f90-492f-92f3-5fb103ac3054. Worktree f9-ciudades-foco-confirmacion-0688, rama SoftAgentes/f9-ciudades-foco-confirmacion-0688, base exacta 3e6519a01f889a5986cabfefc2cfdcf8d0cadabd. Guard y claim verificados antes de editar.

Allowlist: CityDrawer.tsx y calculator/__tests__/CityDrawer.test.tsx bajo app/studio/(app)/admin/_components, adenda QA propia de SDD-0688 y este handoff. Aceptación: abrir en No, cancelar en Eliminar sin acciones, error repetido en aviso y Tab dentro del diálogo, preservar Escape/Enter/éxito/guardado, ignorar respuesta de instancia cerrada. Solo commit local, sin push/PR/DB/despliegue.

AGENT-BRIEF leído; criterios A11Y-01 §§1,2,5,9, ERR-01 foco bloqueante/reintento y BTN-01 activación nativa aplicables. No aplica alterar permanencia, auditoría o permisos: las acciones no cambian.

## OBJETIVO ORIGINAL

Restaurar continuidad del foco en la confirmación de eliminación, independiente del gap, sin cambiar servicios ni componentes compartidos.

## COMPLETADO

Foco explícito No → Eliminar, aviso de eliminación con `enfocarAviso` y finalización pendiente para mensajes idénticos. Guard de instancia cerrada y de duplicación. El aviso corresponde a la última operación guardar/eliminar; se limpia deleteError al submit. Corrección de regresión señalada por Dirección en msg_0607d83bf9b8, comprobada en ambos órdenes con mensajes distintos. Escape y éxito conservados.

## VALIDACIÓN

Evidencia externa `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_09ebfb9bd207/`; manifest con base, fuentes y versiones. Locks Git/proveedor/instalación idénticos SHA-256 faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d. Sin instalar ni leer credenciales. React 19.3.1, TypeScript 6.0.3, Vitest 5.1.0, Node 24.22.1.

- PASÓ: candidato final Vitest 20/20; archivo existente ampliado con userEvent, panel real, dobles y promesas controladas, incluye creación/guardado, ambos órdenes de error, éxito y reapertura frente a respuesta vieja. Primera corrida detectó falta de layout de jsdom: simulación focal de offsetParent permite al trap real enumerar controles; evidencia de navegador comprueba layout efectivo.
- ROJO esperado: base con el mismo test (antes del caso adicional de creación), 7 fallos/12 aprobados; fuente base inyectado por plugin externo, árbol nunca sustituido. Los casos detectan el comportamiento defectuoso original.
- PASÓ: navegador serial Orca con DrawerShell/CityDrawer/CSS reales a 320/1280 × 900, base y candidato; foco inicial No, cancelación Eliminar sin servicios, dos errores idénticos en alert, Tab sensato y Escape. Una llamada ficticia por intento, Enter pendiente no duplica. Host de componente, no navegación autenticada completa.
- PASÓ: lint focal, governance:check, components:check, docs:check (697), sdd:check con colisiones históricas reconocidas y diff --check.
- PASÓ: delta F9 cero; 12 firmas idénticas de CityDrawer. Global conserva 86 firmas/88 ocurrencias residuales, cero créditos y dos obligaciones pendientes.
- PASÓ: tsc --noEmit --incremental false, exit 0. Primer tsc detectó `exact` no admitido por ByRoleOptions en tests; corregido. Resultado final en tipos-exit.txt y tipos-2.log.
- FALLÓ fuera de alcance: validator del plugin derivado acusa policy-registry.json desactualizado; cápsula canónica vigente. No se regenera autoridad.
- NO EJECUTADO: verify integral del candidato (alcance local proporcional asignado); build integral, DB y persistencia real, lector físico, autenticación y hardware móvil. El verify anterior del mismo SHA base es evidencia del verificador, no del candidato.

Turno recibido por msg_5c8bba5d3cae, cierre del verificador comprobado. Tab propio cerrado con closed:true, servidor detenido; cierre.json externo y recibo a Rutas/Dirección documentan el relevo físico.

## COMMITS

Commit local de esta tarea; SHA exacto en cierre.json externo y mensaje worker_done. Sin push.

## PR / BRANCH

SoftAgentes/f9-ciudades-foco-confirmacion-0688; sin PR ni despliegue.

## PENDIENTES DE ESTA TAREA

Revisión independiente e integración por Dirección, fuera de la autorización de este Worker. No se declara cierre global SDD.

## FUERA DE ALCANCE DETECTADO

Deuda F9 global y registro derivado del plugin desactualizado. No se tocaron catálogo, scanner, estilos, shared components, servicios, credenciales ni datos reales.

## HANDOFF AL DIRECTOR

Adenda canónica `docs/specs/0688-rebrand-simetria-pantallas/qa/ciudades-continuidad-foco.md`, evidencia externa indicada y commit local. Conservar todos los límites del banco y el gate global previo.
