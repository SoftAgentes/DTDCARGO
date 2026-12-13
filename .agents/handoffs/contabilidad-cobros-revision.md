# Revisión de cobro manual en Studio

Base pública `884b55288534cfc45f7fbaeafab848bc19821bff` · SDD-0488, SDD-0041 y migración 0578.

## OBJETIVO ORIGINAL

Reunir en un commit de revisión el cobro manual idempotente, la lectura de historial de Cobranzas, el paquete SQL aditivo y sus pruebas reproducibles.

## COMPLETADO

- Cobranzas y Facturación registran un mismo intento por UUID en la pestaña y comparten su recuperación. La constancia requiere el permiso efectivo del módulo, conserva la identidad del recibo y se consulta aparte del saldo vigente.
- Cobranzas distingue el vacío confirmado, el error recuperable y la denegación al leer el historial. Volver a consultarlo solo lee. La aceptación queda en [SDD-0041](../../docs/specs/0041-cobranzas/spec.md).
- El CI de calidad instala Chromium y sus dependencias del sistema después de instalar desde el lockfile. Unitarios conserva el perfil sintético de Cobranzas y Facturación. Se reutiliza el comando de [Práctica Personal](../../.github/workflows/practica-personal.yml).
- [0578](../../supabase/migrations/0578_cobro_manual_idempotente.sql) es la fuente SQL que leen los contratos del candidato. El registro de espera y el gate de símbolos mantienen el corte migrate-first. Las RPC nominales y la confirmación de reportes del Portal conservan sus contratos. La [adenda SDD-0488](../../docs/specs/0488-carrera-cobro-factura/adenda-cobro-manual.md) contiene el procedimiento de Contabilidad ante un intento incierto y el guion de transición de imágenes.

## VALIDACIÓN

### Evidencia heredada

- PostgreSQL 17.12 reconstruyó 540 migraciones del esquema anterior con las 18 exclusiones canónicas de ledger. Instalar 0578 preservó las definiciones, ACL, políticas y triggers de los objetos existentes revisados.
- PostgREST 14.17 con datos ficticios verificó la lectura por GET, el catálogo desactualizado, la denegación por módulo y el replay con el mismo recibo. Dos UUID para pagos legítimos dieron dos efectos. El clúster efímero se retiró al terminar.
- El build canónico del paquete anterior generó 165 páginas estáticas y terminó el postbuild. El manifiesto de páginas estuvo presente desde la compilación hasta la limpieza.

### Evidencia nueva

| Comprobación | Resultado de esta revisión |
|---|---|
| Vitest focal | PASÓ, 703 pruebas en 13 archivos. Incluye historia de Cobranzas, ambos formularios, acciones, perfil Chromium, idempotencia, RBAC, lectura de facturas y contratos nominales y del Portal. |
| Replay local sobre la base pública | PASÓ, PostgreSQL 17.12 reconstruyó 540 migraciones con 18 exclusiones canónicas de ledger. El catálogo existente se conservó al instalar 0578 en el clúster efímero. |
| HTTP de la misma migración | PASÓ, PostgREST 14.17 en loopback con datos ficticios. Catálogo ausente y antiguo, reenvío cruzado, constancia por GET, coincidencia de recibo, denegaciones, reversión y pagos legítimos con UUID distintos. |
| Gates parciales | PASÓ, frontera RSC, inventarios RBAC y de facturas, lint focal, índice de specs, numeración, gobernanza y componentes. El gate de símbolos dio 0 rojos y 1 degradación declarada de 0578. |
| Auditoría del primer corte | Su allowlist coincidía con 29 rutas de texto. Se comprobaron 27 blobs idénticos al candidato aceptado. Las dos diferencias son esta síntesis y la allowlist actualizada. El escaneo de patrones en los blobs completos no halló secretos, IDs de orquestación ni rutas privadas. Los UUID literales corresponden a pruebas sintéticas. |
| Dependencias de fixtures | Las dos rutas históricas excluidas carecen de referencias. La sesión se importa desde su módulo compartido y la fixture SQL lee 0578 en migraciones. Se resolvieron las importaciones locales y se ejecutaron Chromium y los runners que las consumen. |
| Gate canónico en `e8efd793b` | Pasaron los 14 de 17 pasos medidos, incluidos Vitest (23.846 aprobadas), Playwright sintético y build. El cierre quedó incompleto por el ledger sin credenciales y los dos pasos SQL sin Docker. |
| Ajuste de Chromium en CI | Pasaron 13/13 pruebas del perfil sintético y 85/85 del contrato de workflows con Playwright 1.65.1, la versión resuelta en el lockfile. El YAML confirma que Chromium se instala después de las dependencias y antes de Unitarios. La allowlist acumulada coincide con 39 rutas. |
| CI de calidad en `e8efd793b` | La corrida 49028924284 falló en Unitarios al abrir el perfil de cobros porque faltaba Chromium. La cabeza con la instalación de Chromium queda pendiente de CI remoto. |

## COMMITS

El commit inicial de revisión parte de la base pública indicada. Le siguen la reparación de contratos de prueba en `e8efd793b` y el ajuste del workflow de calidad de este corte.

## PR / BRANCH

Candidato local `SoftAgentes/contabilidad-cobros-revision`. Carril de revisión previa por pagos y base de datos.

## PENDIENTES DE ESTA TAREA

- Revalidar la reserva provisional de 0578 antes de publicar, junto a la numeración reservada de Compras y las rutas que todavía no se pudieron consultar.
- Revisar y medir CI en la cabeza que se autorice a publicar. La aplicación de SQL y el cambio de imagen requieren su aprobación y evidencia propias.

## FUERA DE ALCANCE DETECTADO

- El posteo concurrente de asientos y su recuperación, la deduplicación histórica y la reconciliación de cobros inciertos de la imagen anterior.

## HANDOFF AL DIRECTOR

Usar la [adenda SDD-0488](../../docs/specs/0488-carrera-cobro-factura/adenda-cobro-manual.md) como guion de aceptación. Conservar la instalación aditiva antes del cambio simultáneo de ambas entradas y probar el catálogo, las pestañas previas y el cierre del tráfico anterior en el entorno autorizado.
