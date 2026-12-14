# Guarda de baja y reactivación de un recibo manual

Rama `codex/cobros-baja-directa-0581` sobre `579eb57474df534cfbd4a4ad4f5a2bf90a07008c`. Worker `codex-cobros-baja-directa-0581`. SDD-0488, migración 0581 en espera.

## Objetivo y alcance

La baja lógica pública de 0470 se ejecuta con los permisos de quien la llama. La 0581 conserva esa envoltura e incorpora una guarda en la tabla. Si un intento 0578 reserva la identidad del recibo, los roles de API no pueden modificar `deleted_at`, cambiar su ID, recrearlo por INSERT ni borrarlo físicamente. Los motivos de auditoría que envía la sesión son contexto, sin efecto sobre la autorización. Los dos productores SECURITY DEFINER vigentes siguen usando el cuerpo auditado de 0470. La guarda también conserva la vía de recibos sin intento y permite escrituras de metadatos. No se altera 0294, 0467, 0470 ni 0578.

## Validación

- Control causal en el padre con PGlite y la envoltura real 0470. Cuatro rojos previstos y ocho verdes. La baja directa, la restauración, la identidad reservada y los permisos de servicio motivaron los controles.
- La cabeza actual dio 12 de 12 pruebas en PGlite con las políticas de escritura de 0470 en la fixture. Se probaron el reverso con saldo, asiento y motivo de auditoría, la vía de legado, la baja y reactivación denegadas, la reserva de ID, los permisos de servicio y la revocación EXECUTE de los tres roles de API. Se conserva evidencia fuera del árbol en `DTD-verify-evidencia/finanzas-circuito-cobro/baja-directa-0581`.
- El rol de servicio pudo editar metadatos. Se bloqueó su baja lógica y física de manuales protegidos incluso con acceso de tabla. El inventario del producto versionado encontró escritores de vínculos y estados, y ninguna rutina vigente de limpieza física de esos recibos. La fixture de legado carece de intento 0578 y cubre la envoltura compartida. El flujo completo de Portal queda fuera de la prueba.
- ESLint focal, índice de documentos, candado de migraciones, símbolos en espera y diff check.

## Pendientes del corte

Replay de la cabeza exacta en PostgreSQL y PostgREST, verificación de tiempos de candado de tabla, carreras de cierre y anulación, y drenaje de la imagen TypeScript anterior. El ensayo actual usa un backend y no abre servicios. El alcance de la guarda son mutaciones de filas del recibo manual. Mantenimiento de catálogo y operaciones administrativas de tabla se rigen por los permisos de operación existentes. No se publicó la rama.
