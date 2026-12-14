# Recepción de Compras y CxP transaccional

Rama local `contabilidad-compras-revision`, con base directa `884b55288534cfc45f7fbaeafab848bc19821bff`. El candidato proviene del árbol `07269f6ec`, sin incorporar su ascendencia. [SDD-0071](../../docs/specs/0071-orden-compra-purchase-order/spec.md#L187).

## OBJETIVO ORIGINAL

Entregar el candidato de Compras listo para revisión local con un único commit de alcance, una instalación aditiva reproducible y una medición acotada del DDL en PostgreSQL sobre volumen ficticio.

## COMPLETADO

- La acción real de Studio solicita un PRV financiero explícito por ID y conserva la ficha logística. Respeta el rol, edición de Compras y RLS. La RPC registra una obligación por tenant y orden y confirma el vínculo en ambos sentidos. La UI diferencia creación, vínculo ya existente, legado y recepción sin confirmar. La única repetición automática es para la colisión identificada del correlativo, con máximo dos reintentos y con el mismo payload.
- La [0577](../../supabase/migrations/0577_recepcion_compra_cxp_atomica.sql) instala con `DEFAULT false`, sin backfill. Para órdenes elegibles, una escritura directa que deja el vínculo incompleto falla al confirmar. La RPC conserva el nombre y el mecanismo de invocación probados. El [baseline](../../supabase/migrations-baseline.json) declara espera. El [gate de símbolos](../../supabase/pending-migration-symbol-declarations.json) conserva el aviso de indisponibilidad y la respuesta incierta mientras la RPC esté ausente o su caché desactualizada.
- PGlite, replay PostgreSQL y Chromium pueden reproducirse con las pruebas de Compras. Se excluyeron los ocho handoffs históricos y `recepcion-carrera.sql`, el ensayo de carrera del prototipo embebido. Las carreras reutilizan [`recepcion-real-carreras.sql`](../../lib/studio/purchase-orders/__tests__/fixtures/recepcion-real-carreras.sql) y el verificador HTTP. Se cambiaron las referencias de la SDD a este guion. No se incorporaron credenciales, expedientes, lockfiles nuevos ni dependencias de los documentos excluidos.

## VALIDACIÓN

- En el corte de transición pasaron 96 pruebas focales de acción, formulario, tipos, PGlite y el mantenimiento existente. PGlite aplicó los guiones de operador, mantuvo el backlog, rechazó la RPC en pausa incluso sobre una orden elegible y confirmó que reanudar recupera el mismo ID. Una prueba ligera separada del proxy local admitió una petición, rechazó su repetición con 503, confirmó el drenaje y verificó el `101` y el intercambio bidireccional del canal de desarrollo de Next.
- **PASÓ el corte en Chromium con ambas versiones de Studio.** La solicitud anterior alcanzó `recibida` antes de insertar la CxP. Se cerró el ingreso monetario y una repetición de la Server Action ya capturada recibió HTTP 503 con la primera todavía admitida. Se aplicó la pausa de la RPC, terminó la primera solicitud y se constató el drenaje. El mismo POST siguió rechazado antes de retirar el proceso anterior y su origin dejó de escuchar. La CxP anterior quedó sin origen transaccional, con una cabecera de causación viva, dos líneas DR costo/CR `2.1.1` de 42 USD y `supplier_bills.journal_entry_id` apuntando al asiento.
- **PASÓ el alta y la recuperación en la versión nueva.** Tras ese retiro, el dueño activó el default y la RPC. Chromium cambió al origin nuevo y, desde la entrada normal, creó y confirmó la orden. La RPC de la recepción devolvió `created` y el proxy descartó esa respuesta después del commit. El reintento de Studio devolvió `already_linked` con la misma CxP, el PRV elegido y un vínculo recíproco único. El backlog preexistente siguió en revisión. Una segunda pausa volvió a false, negó la RPC sobre la orden elegible y reanudar recuperó el mismo ID. El laboratorio volvió a pausa al final.
- **El asiento nuevo sigue pendiente.** PostgreSQL confirmó `journal_entry_id IS NULL` y cero cabeceras de causación para la CxP nueva. El catálogo real del replay confirmó la FK de `journal_entry_id` y cero índices únicos por `journal_entries.bill_id`. La prueba no reintroduce el posteo anterior ni apunta a un alta manual.
- Se usaron Next dev, Chromium, un doble local para Auth y un proxy de loopback que cierra nuevas mutaciones y cuenta las admitidas. El tráfico de prueba se trasladó al origin nuevo después del retiro anterior. PostgREST, base, transacciones, ACL, RLS y el asiento anterior fueron reales dentro del clúster reconstruido. El ensayo no prueba balanceadores, bypass de mantenimiento, GoTrue ni tráfico de un entorno compartido. Los dos primeros intentos de Chromium quedaron en la página anterior con el canal de desarrollo sin upgrade. El puente final pasó con HMR y el recorrido completo. Durante el cierre hubo avisos de conexiones loopback canceladas al entregar lecturas. El ensayo salió con código 0, retiró procesos y clúster, y se verificó que no quedaron recursos propios.
- En la rama de revisión pasaron 109 pruebas focales, con una omitida heredada, `docs:check`, numeración y el gate de símbolos (0 rojos, 1 amarillo). `pnpm install --offline --frozen-lockfile` reutilizó 814 paquetes del almacén local. Esta revisión no repitió `verify` general ni el build completo.
- Pasó el replay de 540 archivos sobre PostgreSQL 17.12 y PostgREST 14.17, con 18 excepciones canónicas de ledger. Confirmó rollback ante bloqueos y ACL inesperada, recarga de caché, unicidad, reintento, cruces de tenant y compatibilidad con el alta manual. **Corrección de la evidencia anterior.** La web base primero marca `recibida`, crea y causa la CxP sin origen y al final enlaza. La FK puede bloquear el último paso aunque se hayan ejecutado los anteriores. El fixture anterior solo provocaba un fallo al intentar `facturada` sin ID y no probaba un cierre seguro del escritor. El replay ahora verifica que las primeras escrituras son posibles y revierte la subtransacción al llegar a la FK.
- El inventario local encontró 0577 ausente en la base directa, con un solo nombre histórico en 3023 refs y dos copias del mismo nombre entre 244 worktrees con catálogo. Había 282 worktrees registrados sin catálogo disponible. La revisión no consultó refs remotas nuevas, PR ni el ledger real.
- La allowlist coincide con 26 rutas. Se revisaron los blobs UTF-8, su modo regular y patrones de rutas de perfil, IDs de sesión o tarea y credenciales. 21 blobs coinciden byte por byte con el candidato, incluido el SQL 0577. Las otras cinco rutas son la SDD, el handoff, el runner y el ensayo de volumen, y la prueba que reproduce el primer paso del escritor anterior sobre una orden elegible.

### Medición local de 0577

PostgreSQL 17.12 nativo en Windows, con el catálogo reconstruido de la base indicada y 200.002 órdenes y 40.001 CxP ficticias en un tenant. El total incluye dos órdenes y una CxP del fixture de preinstalación. En las filas generadas se enlaza una de cada cinco órdenes a una CxP histórica. La medición cubre la migración completa y el commit, con un backend instalador, un observador y dos lectores sobre loopback. La carga de las filas se completó antes del reloj de instalación.

| Resultado | Medición local |
|---|---:|
| Instalación de DDL hasta commit | 1.420,3 ms |
| `AccessExclusiveLock` observado en `purchase_orders`, desde el inicio | 38,4–1.404,3 ms |
| `AccessExclusiveLock` observado en `supplier_bills`, desde el inicio | 1.275,0–1.404,3 ms |
| SELECT bloqueado por el instalador en `purchase_orders` | 1.349,6 ms de llamada total |
| SELECT bloqueado por el instalador en `supplier_bills` | 113,8 ms de llamada total |
| Espacio total de órdenes e índices | 52.027.392 → 63.250.432 bytes |
| Espacio total de CxP e índices | 12.337.152 → 14.729.216 bytes |

El muestreo detectó `AccessShareLock` en espera con el instalador como bloqueador de ambos lectores. Los intervalos muestran la primera y última observación, con una pausa de 5 ms entre consultas. El `relfilenode` cambió en `purchase_orders` durante la instalación con columna generada y permaneció igual en `supplier_bills`. Los volúmenes se conservaron y el catálogo confirmó las dos FK diferibles validadas y el índice único válido. El default resultó falso, con cero órdenes elegibles y cero CxP con origen transaccional. El runner usa `fsync=off` en el clúster desechable. Faltan cardinalidad y tamaños reales, espacio y WAL durante la reescritura, almacenamiento, transacciones concurrentes y ventana operativa en un entorno autorizado. El ensayo de laboratorio no dimensiona esa ventana.

Una segunda corrida con el límite de tiempo de sembrado del runner final instaló sobre 1.002 órdenes y 201 CxP ficticias en 70,7 ms, con los mismos checks de catálogo y bloqueo de ambos lectores.

La evidencia del árbol de origen también incluye Chromium sobre `next start`, con selección del PRV homónimo, resultado incierto por una respuesta descartada después del commit, recibo con el mismo ID, aviso de legado, Comercial sin acción financiera y aislamiento del otro tenant. El doble responde únicamente a `GET /auth/v1/user` para sujetos ficticios. Los JWT se verifican en PostgREST. El replay usa los stubs canónicos de plataforma para reconstruir Auth y extensiones sin iniciar servicios de Supabase.

Para reproducir, ejecutar `python -u lib/studio/purchase-orders/__tests__/fixtures/recepcion-esquema-real.py` con `--ref 884b55288534cfc45f7fbaeafab848bc19821bff` y `--pg-root` apuntando a una distribución completa de PostgreSQL 17 para Windows. `--volumen-ordenes 200000` ejecuta el benchmark local. En otra corrida, `--postgrest-bin` apunta al ejecutable local y `--postgrest-libpq-bin` a sus DLL. `--studio build` agrega build y navegador Chromium de Playwright, en un worktree sin archivos de entorno privados. La base vive en loopback y se retira al terminar.

## COMMITS

- 47da872c6 contiene el candidato, migración y evidencia de la revisión de base. El siguiente corte en la misma rama agrega el guion y las pruebas de transición sin editar la migración 0577.

## PR / BRANCH

- Entrega local en `contabilidad-compras-revision`.

## PENDIENTES DE ESTA TAREA

- La reserva 0577 es provisional. Revalidar contra el catálogo completo de refs, PR y worktrees antes de autorizar una publicación. Medir con una distribución, volumen, tráfico y espacio representativos antes de fijar ventana y presupuesto de instalación.

## FUERA DE ALCANCE DETECTADO

- Alta manual, posteo, pagos, conciliación y reclasificación histórica mantienen sus contratos vigentes. La falta de posteo automático de Compras en el candidato bloquea la integración. El replay abre únicamente un clúster efímero con fixtures.

## HANDOFF AL DIRECTOR

1. Instalar con default falso y sin actualizar filas de negocio. Comprobar que una orden preexistente con vínculo y una facturada sin vínculo conservan su estado. Verificar en el catálogo las FK validadas, el índice único y los grants. Ante timeout, confirmar rollback y revisar la sesión bloqueante.
2. Recargar esquema de PostgREST. Verificar que la RPC devuelve legado sobre órdenes previas y que Studio informa indisponibilidad si falta la función. Comprobar que no aparecieron órdenes elegibles ni CxP con origen como consecuencia de instalar. Durante convivencia, dirigir recepciones monetarias únicamente a la versión anterior.
3. Cerrar el ingreso de escrituras por mantenimiento, sin bypass. Drenar solicitudes admitidas y retirar todas las revisiones anteriores, incluyendo orígenes directos y rutas alternativas. Si no se puede probar retiro y drenaje, mantener la pausa. El estado histórico conserva tratamiento de revisión por ID. Ver el procedimiento y aceptación en la [SDD-0071 §13](../../docs/specs/0071-orden-compra-purchase-order/spec.md#13-corte-de-escritor-y-causación-pendiente).
4. Los guiones de [pausa](../../lib/studio/purchase-orders/__tests__/fixtures/recepcion-corte-pausar.sql) y [activación](../../lib/studio/purchase-orders/__tests__/fixtures/recepcion-corte-activar.sql) se ejecutan por separado con el dueño de los objetos. Cotejar el catálogo y el ingreso antes y después. Para abrir recepción, resolver el bloqueo contable de abajo. Medir los cinco conteos. Los tres de inconsistencias deben ser cero. Al pausar tras crear obligaciones se conservan función, marcador por fila, restricciones y lectura. Restablecer el escritor anterior requiere cero órdenes elegibles, cero obligaciones con origen y cero consumidores de la RPC.

| Fase | Ingreso anterior | Default de nuevas órdenes | EXECUTE para `authenticated` |
| --- | --- | --- | --- |
| Instalada y en convivencia | Abierto solo hacia la versión anterior | `false` | Sí. El marcador falso deriva a revisión |
| Drenaje | 503 para nuevas mutaciones. Admitidas pendientes hasta terminar | `false` | No, después de `pausar` |
| Lista para validar el escritor nuevo | Cerrado y origen antiguo retirado | `true` | Sí, después de `activar` |
| Pausa posterior | Cerrado | `false` | No, incluso para órdenes elegibles |

```sql
select pg_get_expr(d.adbin, d.adrelid) as default_elegibilidad,
       has_function_privilege('authenticated',
         'public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)', 'EXECUTE') as rpc_habilitada
from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
where d.adrelid = 'public.purchase_orders'::regclass and a.attname = 'bill_origin_ready';
```

```sql
select
  (select count(*) from public.purchase_orders where bill_origin_ready) as ordenes_elegibles,
  (select count(*) from public.supplier_bills where purchase_order_id is not null) as cxp_de_orden,
  (select count(*) from public.purchase_orders
   where bill_origin_ready and status = 'facturada' and bill_id is null) as facturadas_sin_id,
  (select count(*) from public.purchase_orders o
   left join public.supplier_bills b on b.tenant_id = o.tenant_id and b.id = o.bill_id
   where o.bill_origin_ready and o.bill_id is not null
     and b.purchase_order_id is distinct from o.id) as ordenes_sin_par,
  (select count(*) from public.supplier_bills b
   left join public.purchase_orders o on o.tenant_id = b.tenant_id and o.id = b.purchase_order_id
   where b.purchase_order_id is not null and o.bill_id is distinct from b.id) as cxp_sin_par;
```

### Bloqueo de integración de la causación contable

La versión base llama al [alta de Tesorería](../../lib/studio/treasury/treasury-actions.ts#L228) después de insertar la CxP. El asiento de causación usa DR costo/gasto y CR 2.1.1, con fuente supplier_bill, fecha de emisión y bill_id. El candidato de Compras confirma la obligación y el vínculo antes de esa causación. El ensayo de convivencia verifica el asiento de la versión base. La activación en un entorno compartido queda bloqueada hasta resolver y verificar el contrato contable del candidato.

El [helper vigente](../../lib/studio/accounting/bill-posting.ts#L119) hace un conteo por bill_id y deleted_at nulo, sin seleccionar ni validar la fuente, el tenant, las líneas ni el puntero. El [índice de bill_id](../../supabase/migrations/0088_tesoreria.sql#L144) es no único. Si el conteo da positivo, el helper sale con entry-already-exists sin entryId. Si da cero, inserta la cabecera y las líneas en operaciones separadas, y el [caller](../../lib/studio/treasury/treasury-actions.ts#L243) guarda supplier_bills.journal_entry_id en otra operación solo si recibió entryId. Por eso dos llamadas pueden atravesar la consulta inicial, y una cabecera incompleta o un puntero ausente no se reparan con un reintento del helper vigente.

En el corte coordinado de Tesorería, reutilizar las reglas de [buildBillLines](../../lib/studio/accounting/bill-posting.ts#L92), la cuenta de control 2.1.1 y el precedente de [posteo transaccional de factura](../../supabase/migrations/0497_reverso_al_anular_factura.sql#L608). El precedente de factura no atiende CxP. El punto de conexión propuesto es inmediatamente después de validar el recibo de la RPC en la [acción de Compras](../../lib/studio/purchase-orders/actions.ts#L318), tanto para created como para already_linked. El contrato recibe el mismo bill_id, con tenant y origen verificados. Las credenciales privilegiadas, si el diseño final las requiere, quedan en el servidor después de esos controles.

La futura operación de posteo debe bloquear la CxP por tenant e ID. Debe verificar origen, vínculo recíproco, estado vivo, importe, moneda y tasa persistidos, fecha, período abierto y cuentas postables del tenant para costo y 2.1.1. Debe garantizar una única causación válida para tenant y bill_id con fuente supplier_bill y separar reversos e históricos ambiguos. Debe confirmar la cabecera, sus dos líneas y el puntero journal_entry_id en una sola transacción. Si encuentra una causa válida, recupera el mismo ID y verifica o repara el puntero bajo bloqueo. Si encuentra varias, un vínculo ajeno o líneas inconsistentes, deriva a revisión. Un fallo de posteo puede dejar una CxP legítima pendiente. La recuperación opera únicamente sobre su ID persistido.

La aceptación exige dos backends posteando a la vez y un ensayo que descarte la respuesta tras el commit. La repetición debe devolver el mismo entry_id, con una sola cabecera viva de causación, dos líneas balanceadas y el puntero correcto. Forzar un fallo en las líneas debe revertir cabecera y puntero y permitir recuperar después. Probar cuenta, período, tenant e históricos inválidos sin escrituras parciales. El alta manual no sustituye la causación automática en el corte de Compras.

### Hallazgos de alcance

- La [consulta de proveedores de Tesorería](../../lib/studio/treasury/supplier-queries.ts#L39) aplica limit(1000) antes del filtro de archivados en la [página de Compras](<../../app/studio/(app)/ordenes-compra/page.tsx>). Un catálogo mayor puede omitir PRV activos, sobre todo si la ventana contiene archivados. La corrección del catálogo queda separada del readiness del corte.
- Omitir el vencimiento se normaliza a null. En el primer alta, la RPC fija el vencimiento a la fecha de emisión. Una repetición con vencimiento omitido acepta el vencimiento persistido, incluso si fue explícito en un intento anterior. Una fecha explícita distinta da conflicto. Studio conserva el payload al reintentar una respuesta incierta. La omisión en el contrato SQL no equivale a pedir que se recalcule o reemplace la fecha.

### Evidencia anterior del prototipo de causación

Esta evidencia corresponde al prototipo local `14e8d1af`. El fixture SQL que usó esa cabeza fue reemplazado por 0579. La [SDD-0071 §14](../../docs/specs/0071-orden-compra-purchase-order/spec.md#14-propuesta-de-causación-recuperable-por-id-de-cxp) registra el contrato actual.

- Recepción conserva `bill_id` tanto con `created` como con `already_linked`. El posteo usa ese par orden/CxP después de validar el recibo. Si no confirma el asiento, la UI informa «Causación pendiente», conserva el vínculo y ofrece repetir solo el posteo en la orden vinculada con puntero vacío. No hay fallback hacia otro escritor.
- El posteo usa la sesión invocadora y respeta la pausa de recepción. Toma los bloqueos de orden y CxP de forma consistente con recepción y valida autorización, origen, tenant, estado, fecha, monto funcional vía `to_usd` de 0495 y las cuentas postables. Para crear usa el cierre de 0133, el correlativo vigente y el patrón de reintento de 0497. El mismo commit confirma cabecera, líneas y puntero. Un asiento íntegro se puede releer y enlazar si falta solo su puntero. Si detecta un histórico ambiguo o un puntero contradictorio, deriva a revisión.
- La guarda de cabecera devuelve los intentos de segundo asiento de Compras al mismo bloqueo por CxP. Bloquea el cambio de identidad y borrado de su cabecera. Es privada, no concede derechos de lectura o escritura y excluye el flujo de altas manuales. La validación de la RPC comprueba la forma del asiento al recuperarlo. La edición contable directa fuera de este contrato conserva su propio alcance y no debe usarse como mecanismo de posteo.

Para el replay nativo, añadir `--causacion` a la invocación con PostgreSQL y PostgREST. Añadir `--studio dev` para el navegador. El replay carga el SQL de laboratorio tras 0577, fuerza competencia entre dos backends, una línea fallida y una respuesta HTTP descartada tras commit. Chromium recibe un 503 ficticio antes del primer posteo y comprueba el reintento desde Studio. El segundo posteo y sus lecturas pasan por la RPC real. El doble de Auth y la red de loopback permanecen como en el ensayo anterior.

Pasaron 131 pruebas focales en cinco archivos, incluidas 20 de la RPC en PGlite, el formulario real con dobles, el contrato de avisos y el flujo vigente de Tesorería. Pasaron lint focal, frontera RSC, `docs:check`, sintaxis de Python y del arnés de navegador y el gate de símbolos de 0577 con cero rojos y un amarillo declarado. PGlite verifica recuperación del ID, rollback de línea y puntero, fechas, estado, cuentas, tasa e importe, permisos y CxP manual. La concurrencia entre backends corresponde al ensayo nativo separado.

- **PASÓ el replay nativo.** PostgreSQL 17.12 reconstruyó 540 archivos del SHA base y omitió 18 archivos canónicos de ledger. PostgREST 14.17 recibió dos transacciones en backends distintos. Ambas esperaron el bloqueo de la misma CxP. Una creó el asiento y la otra devolvió el mismo `entry_id`, con dos líneas y el puntero correcto. No cambió el ID de CxP.
- **PASÓ el rollback y la pérdida de respuesta.** Un trigger ficticio de crédito devolvió HTTP 400 / `23514`. Después del fallo quedó la CxP, con cero cabeceras, cero líneas y puntero nulo. Al retirar el trigger, el reintento posteó sobre la misma obligación. Otro caso descartó la respuesta HTTP después de que PostgREST confirmó y recuperó exactamente el mismo `entry_id`. El rol comercial recibió 403, el tenant ajeno 404 y `anon` 401. La consulta de catálogo confirmó `SECURITY INVOKER` y ejecución para `authenticated`, sin acceso `anon` ni `service_role`.
- **PASÓ Chromium en Studio local.** La recepción normal vinculó una CxP y un 503 ficticio antes del primer posteo dejó el estado «Causación pendiente». Después de abrir la orden facturada, «Reintentar causación» confirmó el asiento y el cajón mostró su vínculo persistido. El proxy registró una sola recepción y un solo posteo efectivo en esa CxP. Auth y la interrupción del primer intento fueron simulados. Studio, RPC, permisos, escrituras y lecturas se ejercitaron en la base efímera reconstruida. El replay reportó `CAUSACION_DOS_BACKENDS_UN_ASIENTO_OK`, `CAUSACION_HTTP_RECUPERACION_Y_ROLLBACK_OK`, `STUDIO_CAUSACION_PENDIENTE_Y_RECUPERACION_OK`, `NEXT_RETIRADO`, `POSTGREST_RETIRADO` y `CLUSTER_RETIRADO`.

### Revisión local de 0579

La reserva provisional local 0579 está en el registro de Contabilidad `28d80b675`. La [migración 0579](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql) contiene el SQL único que leen PGlite y el replay nativo. 0577 conserva el mismo blob y `DEFAULT false`. La espera está registrada en [migrations-baseline](../../supabase/migrations-baseline.json) y los símbolos de aplicación están declarados en [el gate canónico](../../supabase/pending-migration-symbol-declarations.json). La candidata instala con tiempos límite de 5 s para adquirir cada bloqueo y 30 s por sentencia. La creación de triggers adquiere bloqueos de DDL en CxP, asientos y líneas, por lo que se requiere ventana aprobada y recarga de caché. La instalación no habilita recepción ni promueve filas.

- **Carrera de anulación.** La acción anterior de Tesorería podía leer un puntero vacío y omitir la anulación contable si el posteo ganaba después. [0470](../../supabase/migrations/0470_rls_escritura_cobros_proveedores.sql#L342) toma la fila a través de su `UPDATE` y decide sobre pagado y estado vigentes. En 0579 el trigger de la CxP con origen de Compras consume ese puntero bloqueado, llama a la [anulación auditada de 0294](../../supabase/migrations/0294_audit_d2_human_reasons.sql#L115) y conserva el motivo en ambos eventos. La salida contable de CxP es el asiento original en estado `anulado` con su puntero y dos líneas. No se aplica el reverso por contrapartida de factura de 0497. Si el cierre contable impide el cambio de asiento, se revierte toda la anulación. Si la anulación confirma primero, el posteo no crea cabecera. [Tesorería](../../lib/studio/treasury/treasury-actions.ts#L314) usa la nueva RPC solo cuando la fila tiene origen de Compras. Si pierde la respuesta exige releer y conserva la única vía de escritura. La CxP manual mantiene 0470 y el paso de asiento vigente.
- **Integridad.** El catálogo permite que un rol contable inserte cabeceras y líneas y modifique asientos o punteros de su tenant. 0579 limita la protección al origen Compras. Rechaza cabeceras huérfanas al confirmar, cambios de la cabecera o las líneas confirmadas y actualizaciones del puntero que lo vuelven incompatible. La clasificación RLS de PostgREST comprueba el contenido y distingue «Causación pendiente», «Vinculado» y «Requiere revisión». El SQL mantiene las ACL vigentes. Los escenarios adicionales descritos abajo delimitan qué escrituras aún eluden la validación o afectan la recuperación.
- **Pago pendiente de decisión.** La liquidación existente de 0468 usa una CxP persistida y su saldo. Las pruebas ejercitan el registro de la orden de pago por esa RPC. El asiento del pago del helper de Tesorería queda fuera de esta prueba. El anticipo también queda fuera. La misma fila se bloquea para liquidar, causar y anular. Tras la reapertura autorizada del período, la recuperación usa la fecha de emisión y el mismo `bill_id`. El ensayo de reapertura modifica únicamente la configuración del laboratorio. Antes de activar, Tesorería y el Director deben decidir si se permite pagar mientras falta el asiento y cómo conciliar obligaciones pagadas que queden pendientes al cierre.

Para repetir, ejecutar el runner descrito arriba con la base original, PostgreSQL nativo y PostgREST, y añadir `--causacion`. Este perfil instala exactamente 0577 y 0579 en su clúster efímero. Los ensayos intercalan dos conexiones reales y observan el bloqueo de fila mediante `pg_blocking_pids`. El proxy solo simula Auth o interrupciones de transporte según el caso. El HTTP de datos, los roles y RLS siguen siendo los del replay. El gate general y el catálogo/ledger reales están pendientes. La activación compartida sigue bloqueada hasta revisión de Tesorería, revalidación de ambas reservas, resolución de la política de pago y autorización nominal.

**PASÓ en local.** 85 pruebas focales en cinco archivos, incluidas 26 de SQL en PGlite, además de recepción, acción de Tesorería y lectura del cajón. PGlite cubrió la escritura directa, el puntero incoherente, los dos órdenes de ejecución de forma secuencial, el rollback por fallo contable, rol, tenant y el pago parcial o total anterior al posteo en su esquema sintético. Pasaron el lint focal, la frontera RSC, el índice de 699 specs, la revisión del candado con 557 migraciones selladas y tres esperas, y el gate de símbolos con 0 rojos y dos amarillos declarados. El blob de 0577 es idéntico al de la base del corte.

### Replay del SHA 60f437717

**PASÓ el perfil preparado en `60f4377175b67e37f13e9b60bbc4226b6e219b53`.** PostgreSQL nativo 17.12 reconstruyó 540 migraciones desde `884b55288534cfc45f7fbaeafab848bc19821bff`, con las 18 excepciones canónicas de ledger. El perfil `--causacion --studio dev` aplicó en la base local los archivos numerados 0577 y 0579 de la cabeza examinada, con blobs `07fac58078019c1fc1d168c241e1f8095286cbb5` y `ad573938d6cc119ef4edd9d614b7ce3ecb3b850c`. PostgREST 14.17 confirmó que las RPC estaban ausentes de la caché previa (`404/PGRST202`) y disponibles tras recargar.

- **Concurrencia real.** Dos backends de posteo devolvieron el mismo `entry_id` para la misma CxP. El runner observó espera mediante `pg_blocking_pids`. Si el posteo fue primero, la RPC vigente 0470 dejó el asiento original anulado, con dos líneas y puntero conservados, y D2 guardó el mismo motivo para ambas entidades. Si la anulación fue primero, el posteo que esperaba devolvió `bill_not_postable`, sin asiento. [Contrato nativo](../../lib/studio/purchase-orders/__tests__/fixtures/causacion_compra_http.py#L90).
- **Rollback y recuperación.** La falla de la línea de crédito dio `400/23514`, sin cabecera, líneas ni puntero. Al retirar la falla, se causó la misma obligación. El cierre real rechazó la anulación con `400/23514` y conservó el asiento, la CxP y la auditoría previa. En casos separados el proxy descartó las respuestas de posteo y anulación después del commit. El posteo recuperó el mismo asiento y la repetición de la anulación devolvió `false` con el estado anulado ya persistido.
- **Permisos y escritura directa.** El catálogo confirmó invocador y ejecución autenticada para las entradas probadas. El rol comercial recibió `403/42501`, `anon` recibió `401/42501` y otro tenant quedó sin acceso. Con los permisos reales, el experimento anterior a 0579 llegó a una cabecera incompleta. Después de instalarla, los intentos preparados de cabecera aislada, edición de asiento, inserción de línea y cambio de puntero recibieron `400/23514`. La lectura HTTP distinguió `pending`, `linked` y `review`. La anulación manual conservó la entrada 0470.
- **Pago y cierre.** El caso 0468 registró una orden de pago y cambió el saldo de la CxP a parcial. La causación esperó el bloqueo del pago, devolvió `period_closed` y la anulación fue rechazada por existir ese pago. Al reabrir el período ficticio, el mismo `bill_id` recibió su asiento de causación sin cambiar el pago registrado. Este ensayo cubrió la orden de pago y la causación de la CxP como operaciones distintas. El asiento del pago del helper de Tesorería quedó fuera.
- **Chromium acotado.** La recepción normal creó una obligación. El proxy dio un 503 sintético antes del primer posteo, Studio mostró «Causación pendiente» y al reintentar quedó el mismo `bill_id` con un único asiento. El endpoint de usuario de Auth y el corte de transporte eran dobles. Next, el HTTP de datos, PostgreSQL, las RPC y RLS fueron reales en loopback. El navegador cerró y el runner reportó `NEXT_RETIRADO`, `POSTGREST_RETIRADO` y `CLUSTER_RETIRADO`.

El replay acredita los escenarios anteriores. El `pnpm verify` canónico de esta cabeza y el catálogo y ledger reales siguen sin verificar. La activación continúa bloqueada.

### Hallazgos de revisión reproducidos en otra base efímera

La segunda corrida conservó la misma cabeza, los mismos blobs, PostgreSQL 17.12 y PostgREST 14.17. Usó un lanzador temporal fuera del worktree para agregar operaciones focales con el rol real de Contabilidad. Cerró su propio PostgREST y clúster. Estos resultados no forman parte del resultado verde del perfil preparado.

| Caso | Operación y resultado observado |
|---|---|
| Puntero incompatible desde el alta | En una sola transacción, Contabilidad insertó una CxP de Compras con el `journal_entry_id` de una CxP manual del mismo tenant y completó el vínculo recíproco con la orden. El commit persistió el puntero ajeno y cero cabeceras propias. La lectura HTTP devolvió `review` y la RPC `existing_requires_review`. La guarda de CxP en [0579](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L151) cubre `UPDATE`, y la validación de alta de [0577](../../supabase/migrations/0577_recepcion_compra_cxp_atomica.sql#L105) no prueba ese puntero. |
| Borrado lógico con asiento vigente | Tras causar otra CxP de Compras, Contabilidad cambió `deleted_at` directamente y confirmó la transacción. El asiento quedó `asentado` con su puntero, mientras que la recuperación HTTP devolvió `bill_not_postable`. La obligación archivada y su efecto contable quedaron desalineados. |
| Cuentas de la vía directa | Tras la recepción se reclasificó la cuenta de gasto y se dejaron sin capacidad de posteo tanto esa cuenta como `2.1.1`. La RPC devolvió `missing_accounts`. La misma identidad contable insertó por SQL la cabecera y las dos líneas e hizo el vínculo en una transacción. El commit pasó y la lectura HTTP devolvió `linked`. La [clasificación común](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L86) verifica cuentas e importes por identidad y código, mientras que [el posteo](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L245) exige además cuentas postables y clasificación de gasto. |
| Diario frente a recuperación | La RPC de Diario tomó primero la cabecera mediante [0294](../../supabase/migrations/0294_audit_d2_human_reasons.sql#L115). Otra conexión tomó la CxP para recuperar y esperó la cabecera, observado en `pg_blocking_pids`. Al intentar confirmar Diario, su restricción diferida pidió la CxP. PostgreSQL abortó la recuperación y PostgREST respondió `500/40P01`. Después Diario falló por `PO_BILL_JOURNAL_INCOMPLETE`. Ambos cambios quedaron revertidos y un reintento recuperó el mismo asiento, con la CxP pendiente y el asiento asentado. |

Antes de abrir la PR, corregir los tres bloqueantes de revisión y repetir los negativos en la nueva cabeza. La corrección debe cubrir el puntero desde el `INSERT` y el borrado lógico de CxP de Compras, aplicar un mismo criterio de cuentas al posteo y a la confirmación por escritura directa, y evitar que Diario adquiera la cabecera antes de la CxP en ese origen. Preservar las operaciones manuales vigentes y repetir las dos carreras, rollback, recuperación y Chromium sobre el SQL corregido. La integración requiere revisión independiente y gate canónico en esa cabeza. La habilitación queda además sujeta a las reservas revalidadas, el corte aprobado y la decisión de Tesorería sobre pago con causación pendiente.

### Corrección y replay en ccb0cb760

**PASÓ en `ccb0cb760b176398c171030553236f8a526f50b5`.** El worktree limpio ejecutó `--causacion --studio dev` con PostgreSQL nativo 17.12 y PostgREST 14.17 en loopback. El runner reconstruyó 540 archivos de la base `884b55288534cfc45f7fbaeafab848bc19821bff` y aplicó 0577 y 0579 de la cabeza examinada. 0577 conservó el blob `07fac58078019c1fc1d168c241e1f8095286cbb5` y 0579 usó `43e9a2637f86310f0be901fb23105b3aefaa204a`. El catálogo confirmó que las ACL de CxP, asientos, líneas y cuentas, así como los dueños, ACL, modo de seguridad y configuración de las tres RPC vigentes de anulación, quedaron iguales tras instalar 0579.

| Regresión | Resultado en la cabeza corregida |
|---|---|
| Alta con puntero incompatible | El `INSERT` con puntero de una CxP manual dio `PO_BILL_INITIAL_STATE`. Quedaron cero CxP para la orden sintética y ningún `bill_id` enlazado. [Guarda de ciclo de vida](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L37). |
| Borrado lógico con asiento vivo | El `PATCH` dio `400/23514 PO_BILL_ARCHIVE_WITH_JOURNAL` y conservó la obligación visible y el asiento. Si el archivo obtuvo primero el bloqueo de la CxP sin causar, el posteo que esperaba devolvió `bill_not_postable`. El alta directa de cabecera también se rechazó. |
| Cuentas inválidas por SQL directo | Reclasificación de gasto, gasto inactivo y control inactivo dieron `missing_accounts` por la RPC y `400/23514 PO_BILL_POST_ACCOUNTS_INVALID` por SQL directo. La transacción directa válida confirmó. Después, reclasificar y desactivar cuentas conservó ese asiento histórico como `linked` y recuperó el mismo ID. [Guarda compartida de la cabecera](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L112). |
| Diario y recuperación | Se observó con `pg_blocking_pids` que la recuperación esperaba una cabecera bloqueada con la CxP tomada. Ambas RPC de Diario devolvieron `400/23514 PO_BILL_VOID_FROM_TREASURY` antes de liberar la cabecera, incluida la de período cerrado. La recuperación devolvió el mismo asiento sin interbloqueo. Se rechazó también el `PATCH` directo del estado. Pasaron el asiento de CxP manual y la excepción de cierre del asiento manual. [Entrada ordinaria](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L421). [Entrada de cierre](../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql#L456). |

Pasaron de nuevo la concurrencia de causación y las dos secuencias de anulación, el fallo de línea, el rollback por cierre y el descarte de la respuesta HTTP después de un commit local. La orden de pago de 0468 conservó su saldo y el posteo posterior reutilizó la CxP. El asiento del pago y la decisión de permitir una orden de pago con la causación pendiente siguen fuera del cambio. Los adjuntos, las referencias de documentos y Storage quedaron fuera del delta. El laboratorio no ejercitó cargas ni descargas de archivos.

**Chromium pasó** desde recibir la orden hasta causar la misma CxP tras el 503 ficticio, mostrar el aviso de Diario, anular un asiento manual en Diario y anular la CxP por Tesorería. El proxy registró una recepción, una causación y una anulación de Compras. PostgreSQL conservó una CxP anulada, un asiento anulado con el mismo puntero y dos líneas. Auth y el primer fallo de transporte fueron dobles. Next, la navegación, PostgREST, las RPC y RLS se ejercitaron en el laboratorio efímero. El runner registró `STUDIO_CAUSACION_DIARIO_Y_ANULACION_EN_TESORERIA_OK`, `NEXT_RETIRADO`, `POSTGREST_RETIRADO` y `CLUSTER_RETIRADO`.

Pasaron 326 pruebas focales en diez archivos, TypeScript, ESLint focal, frontera RSC, índice de docs, gobernanza y registro de componentes. El gate de símbolos quedó con 0 rojos y los dos amarillos declarados. El candado de migraciones conservó 557 selladas, tres esperas y cero nuevas sin sellar. Al finalizar se comprobó que los procesos propios del stack ya no estaban presentes.

Mantener 0577 con `DEFAULT false` hasta el corte autorizado. Antes de integrar falta revisión independiente y `pnpm verify` en la nueva cabeza. Antes de habilitar faltan revalidar ambas reservas, catálogo y ledger reales, aprobación de despliegue y decisión de Tesorería sobre pago previo a la causación. En este turno solo se usó la base ficticia de laboratorio.

## Actualización de la PR 891 con main

### OBJETIVO ORIGINAL

Preparar un candidato local desde la cabeza publicada de la PR 891, `9f9db4aec0f2c495a01234a8c1bf0f5cb1aeee12`, con `origin/main=6e79fdcfee36b803540efa0d3d21a8fa36ababf5`. La sesión `worker-compras-pr891-actualizacion` trabajó en `DTD-worktrees/compras-pr891-actualizacion`. Alcance SDD-0071 y convivencia con SDD-0488. La actualización no cambia la política de pago ni autoriza habilitar Compras.

### COMPLETADO

La integración local reconcilió dos archivos con el driver semántico de registros. La simulación de Git sin ese driver produjo conflicto de contenido en `supabase/migrations-baseline.json` y `supabase/pending-migration-symbol-declarations.json`. En el primero se conservó la unión exacta de las cuatro esperas. En el segundo se conservaron los grupos de recepción 0577, causación y anulación 0579, y cobro manual idempotente 0578 con todos sus sitios y evidencias. Contra el ancestro común se comprobaron 44 blobs exclusivos de Compras y 57 de main. Las SQL 0577, 0578 y 0579 conservan los blobs de sus ramas de origen. La marca `bill_origin_ready` permanece en `DEFAULT false`.

### VALIDACIÓN

Pasaron 393 pruebas focales en 14 archivos con un worker, incluidas las rutas de Compras, causación en PGlite, Tesorería, Diario y Cobros. Pasaron ESLint focal, la inspección de ancestros, el contraste de ambos registros, el candado local contra main, documentación, numeración, componentes, gobernanza y diff. El gate de símbolos dio cero rojos y tres declaraciones de espera. No se ejecutaron build, verify completo ni laboratorio nativo en este corte. La revalidación del ledger y los demás catálogos para release sigue pendiente.

### COMMITS

El commit de merge local tiene como padres la cabeza exacta de la PR y la revisión de main identificadas arriba. La huella queda en la rama candidata.

### PR / BRANCH

PR 891 abierta en borrador según la lectura previa. Rama local `codex/compras-pr891-actualizacion`. El checkout histórico conserva su referencia.

### PENDIENTES DE ESTA TAREA

Revisión independiente y `verify` en la cabeza exacta antes del cambio de estado de la PR. El ensayo nativo de PostgreSQL, PostgREST y navegador debe usar el árbol combinado cuando se asigne el turno. El ledger, las autorizaciones nominales y el corte de escritor corresponden a la liberación.

### FUERA DE ALCANCE DETECTADO

La 0468 vigente admite registrar pagos de una obligación de Compra que aún espera causación. Sigue abierta la decisión operativa de Tesorería sobre permitir ese pago y resolver los casos que alcancen el cierre. Se conservan el contrato vigente de pago, la guarda de anulación y la pausa de activación para las órdenes nuevas.

### HANDOFF AL DIRECTOR

Revisa la cabeza candidata y reconsulta la cabeza y base de la PR antes de actualizarla. Si cambió alguno de los padres, repite el cotejo de los registros y valida los sitios declarados del gate con el nuevo árbol. Archivos y pruebas históricas siguen en el corte previo de este handoff.
