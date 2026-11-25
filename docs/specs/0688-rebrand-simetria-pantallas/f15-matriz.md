# F15 ? contrato de recuperaci?n

Estado: preparaci?n; Next NO OBSERVADO. Inventario del Director: limites-60d2.json, SHA 60d2a7a14925731f7df15b242b6d98fda4b8ceb1. Once p?ginas llaman notFound directamente; diez dentro de (app), pr?ctica fuera. No se infiere selecci?n de l?mites desde carpetas.

| Caso | Acceso | Resultado exigido | Qu? conservar |
|---|---|---|---|
| Detalle existente lanza notFound por ausente | directo sin historial | mensaje gen?rico y enlace interno fijo usable; 404 sem?ntico | no recibir registro ni revelar existencia |
| Detalle existente lanza notFound por oculto | directo sin historial | exactamente mismo mensaje/salidas que ausente | permisos originales |
| URL desconocida /studio/... | directo | verificar l?mite efectivo y status; elegir catch-all solo si necesario | no convertir en ?xito ni interferir rutas v?lidas |
| Sin sesi?n | directo a v?lida/404 | redirecci?n de acceso vigente, sin datos | proxy original, no reemplazar por 404 |
| Sesi?n sin membres?a | directo | guard del layout vigente | no renderizar shell protegido |
| Error arrojado en p?gina | directo | error.tsx vigente permite Reintentar | no tratar throw como ausencia ni renderizar message/stack |
| Error del layout (app) | directo | observar ascenso a l?mite superior; no atribuir cobertura al error de su mismo segmento | no modificar root global ni auth por inferencia |
| notFound fuera de (app), pr?ctica | directo | l?mite local Studio si procede | sin consultas nuevas |
| Clientes/Embarques interceptado | click desde lista con filtros | slot conserva listado y filtros; cierre por historial | @ficha, ClientDetailPanel y error/not-found intactos |
| Clientes/Embarques detalle | hard reload o nueva pesta?a sin historial | ruta completa con salida interna; no depender de back | diferenciar de interceptaci?n |
| URL p?blica desconocida | directo | 404 p?blico anterior y enlaces / y /entrar | ning?n cambio p?blico |

La pieza nueva tiene salida /studio: el index vigente redirige a /studio/resumen, con guards existentes. No enumera m?dulos, no incluye URL solicitada, identificador ni nombre, no recibe error ni registro. Un enlace nativo funciona sin historial y sin JS. No a?ade afirmaci?n de que un registro exista o no. Su reutilizaci?n no sustituye el guard de destino.

Mutante propuesto: reemplazar solo href=/studio por /entrar. El contrato debe ponerse rojo por salida fuera de Studio; no cambiar la p?gina, notFound ni el or?culo. Segundo control de routing: retirar el l?mite candidato solo en la copia sint?tica debe cambiar el resultado observado. Conservar logs de ambos, no mutar rama compartida.

Fixture: Next temporal con layouts y sesi?n/membres?a sint?ticos, sin Supabase ni env de producci?n. Monta pieza real y error.tsx real; slots reales con alias al repo, shell contenedor sint?tico. La fixture no demuestra guards productivos ni acceso a negocio. Se deben registrar por separado HTTP (sin streaming y con streaming), DOM visible, navegaci?n cliente y c?digo le?do; Next puede emitir status 200 cuando ya inici? stream y anunciar not-found en robots/Flight: no presentar ese comportamiento del framework como respuesta exitosa del producto ni a?adir catch que trague la excepci?n.

Evidencia a obtener despu?s del turno: URL/status/redirect/robots, boundary seleccionado, hash de las fuentes, historial/filtro antes-despu?s, UI 320/390/escritorio y claro/oscuro, teclado y enlace sin JS. Next local y mutantes NO EJECUTADOS durante reserva de Cola QR.
