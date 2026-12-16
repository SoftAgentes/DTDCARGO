# Tesorería · Fecha de pago con la validación de cuenta 0582

Rama local `codex/tesoreria-fechas-caracas-0582`, hija de
`4e1dac0dcb9596f2debd44a127669d34649371e2`. El archivo de prueba coincide con el del integrado
`39fc9ae4306b155a52d2d03bd0002902d33ba639` antes de este cambio.

La corrida de control reprodujo siete fallos de C1 en el pago a proveedores. El doble lanzaba
un error al recibir `get_user_tenant_id` y carecía de una cuenta de caja o banco del tenant activo.
El preflight de 0582 detectaba esa ausencia antes de la validación del pago.

El doble devuelve el tenant activo y una cuenta bancaria postable propia. La resolución del
tenant registra una lectura y conserva el salto de reloj en esa frontera. Las aseveraciones
de fecha omitida, explícita e inválida y las de denegación, persistencia y posteo siguen intactas.
La lectura legítima previa queda fuera del registro de RPC con efectos que las fechas inválidas
y la denegación deben conservar vacío. El delta se limita a la fixture y este handoff.

En la cabeza corregida pasaron 29 pruebas de Fechas Caracas y siete de Cuenta pagadora.
Los logs del antes y el después quedaron fuera del repo. El trabajo usó dependencias locales
con lockfile idéntico y un worker. El paso de CI integrado queda para el Director.
