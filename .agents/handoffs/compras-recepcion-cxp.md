# Recepción de Compras y CxP transaccional

Rama local `contabilidad-compras-revision`, con base directa `884b55288534cfc45f7fbaeafab848bc19821bff`. El candidato proviene del árbol `07269f6ec`, sin incorporar su ascendencia. [SDD-0071](../../docs/specs/0071-orden-compra-purchase-order/spec.md#L187).

## OBJETIVO ORIGINAL

Entregar el candidato de Compras listo para revisión local con un único commit de alcance, una instalación aditiva reproducible y una medición acotada del DDL en PostgreSQL sobre volumen ficticio.

## COMPLETADO

- La acción real de Studio solicita un PRV financiero explícito por ID y conserva la ficha logística. Respeta el rol, edición de Compras y RLS. La RPC registra una obligación por tenant y orden y confirma el vínculo en ambos sentidos. La UI diferencia creación, vínculo ya existente, legado y recepción sin confirmar. La única repetición automática es para la colisión identificada del correlativo, con máximo dos reintentos y con el mismo payload.
- La [0577](../../supabase/migrations/0577_recepcion_compra_cxp_atomica.sql) instala con `DEFAULT false`, sin backfill. Para órdenes elegibles, una escritura directa que deja el vínculo incompleto falla al confirmar. La RPC conserva el nombre y el mecanismo de invocación probados. El [baseline](../../supabase/migrations-baseline.json) declara espera. El [gate de símbolos](../../supabase/pending-migration-symbol-declarations.json) conserva el aviso de indisponibilidad y la respuesta incierta mientras la RPC esté ausente o su caché desactualizada.
- PGlite, replay PostgreSQL y Chromium pueden reproducirse con las pruebas de Compras. Se excluyeron los ocho handoffs históricos y `recepcion-carrera.sql`, el ensayo de carrera del prototipo embebido. Las carreras reutilizan [`recepcion-real-carreras.sql`](../../lib/studio/purchase-orders/__tests__/fixtures/recepcion-real-carreras.sql) y el verificador HTTP. Se cambiaron las referencias de la SDD a este guion. No se incorporaron credenciales, expedientes, lockfiles nuevos ni dependencias de los documentos excluidos.

## VALIDACIÓN

- En la rama de revisión pasaron 109 pruebas focales, con una omitida heredada, `docs:check`, numeración y el gate de símbolos (0 rojos, 1 amarillo). `pnpm install --offline --frozen-lockfile` reutilizó 814 paquetes del almacén local. Esta revisión no repitió `verify` general ni el build completo.
- Pasó el replay de 540 archivos sobre PostgreSQL 17.12 y PostgREST 14.17, con 18 excepciones canónicas de ledger. Confirmó rollback ante bloqueos y ACL inesperada, recarga de caché, unicidad, reintento, cruces de tenant y compatibilidad con el alta manual. El primer paso del escritor anterior sobre una orden elegible falló por `po_link_state` y dejó intactos orden y vínculo. El runner cerró los procesos y retiró el clúster efímero.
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

La evidencia del árbol de origen incluye Chromium sobre `next start`, con selección del PRV homónimo, resultado incierto por una respuesta descartada después del commit, recibo con el mismo ID, aviso de legado, Comercial sin acción financiera y aislamiento del otro tenant. El doble responde únicamente a `GET /auth/v1/user` para sujetos ficticios. Los JWT se verifican en PostgREST. La RPC, ACL, RLS, escrituras y lecturas usan PostgreSQL nativo. El replay usa los stubs canónicos de plataforma para reconstruir Auth y extensiones sin iniciar servicios de Supabase.

Para reproducir, ejecutar `python -u lib/studio/purchase-orders/__tests__/fixtures/recepcion-esquema-real.py` con `--ref 884b55288534cfc45f7fbaeafab848bc19821bff` y `--pg-root` apuntando a una distribución completa de PostgreSQL 17 para Windows. `--volumen-ordenes 200000` ejecuta el benchmark local. En otra corrida, `--postgrest-bin` apunta al ejecutable local y `--postgrest-libpq-bin` a sus DLL. `--studio build` agrega build y navegador Chromium de Playwright, en un worktree sin archivos de entorno privados. La base vive en loopback y se retira al terminar.

## COMMITS

- Un commit del candidato, migración, pruebas y documentación sobre la base directa indicada.

## PR / BRANCH

- Entrega local en `contabilidad-compras-revision`.

## PENDIENTES DE ESTA TAREA

- La reserva 0577 es provisional. Revalidar contra el catálogo completo de refs, PR y worktrees antes de autorizar una publicación. Medir con una distribución, volumen, tráfico y espacio representativos antes de fijar ventana y presupuesto de instalación.

## FUERA DE ALCANCE DETECTADO

- Alta manual, posteo, pagos, conciliación y reclasificación histórica mantienen sus contratos vigentes. El replay abre únicamente un clúster efímero con fixtures.

## HANDOFF AL DIRECTOR

1. Instalar con default falso y sin actualizar filas de negocio. Comprobar que una orden preexistente con vínculo y una facturada sin vínculo conservan su estado. Verificar en el catálogo las FK validadas, el índice único y los grants. Ante timeout, confirmar rollback y revisar la sesión bloqueante.
2. Recargar esquema de PostgREST. Verificar que la RPC devuelve legado sobre órdenes previas y que Studio informa indisponibilidad si falta la función. Comprobar que no aparecieron órdenes elegibles ni CxP con origen nuevo como consecuencia de instalar.
3. Retirar todas las revisiones con el escritor monetario anterior y drenar las solicitudes activas, incluidas las de pestañas abiertas. Probar la ruta de Compras y cada revisión que siga accesible detrás del balanceador con datos de laboratorio. La recepción candidata tiene una sola vía de escritura, la RPC. Las órdenes nuevas quedan inelegibles hasta su corte autorizado. El estado histórico conserva tratamiento de revisión, sin selección por referencia de texto.
4. Medir tras el corte los cinco conteos de abajo. Los tres de inconsistencias deben ser cero. Si se pausa la habilitación tras crear obligaciones, conservar RPC, marcador, restricciones y lectura del vínculo. Restaurar el escritor anterior requiere comprobar cero órdenes elegibles, cero obligaciones con origen y cero consumidores de la RPC. Hacer una pausa de recepción si esa comprobación falla.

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
