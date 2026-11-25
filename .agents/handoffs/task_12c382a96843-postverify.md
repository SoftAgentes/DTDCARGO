# Composición posterior al verify rojo · task_12c382a96843

Owner 50114a64-b830-43fd-b352-02f14811a1c4, misma raíz/rama QA; sin push/PR/main/publicación. El resultado de 62787ff61 permanece en task_12c382a96843-verify.md y NO describe las cabezas posteriores. Nuevos permisos: msg_561cd8c01377 autoriza dependencias propias frozen y controles orientados, sin otra suite larga sobre base roja.

## Reunido realmente por merge normal

| Fuente aprobada | Merge local | Alcance |
|---|---|---|
| e1f2667161e20f75e5a0a2ad87adfb5ed031ce70 | 697a6913a | Fixture F5 tipado |
| 03bef1b25394eae2f75bf48c1c8a94813e3f8381 | 41a8d94c8 | Cuatro QA CJS a ESM, recibos y negativos |
| 059a0570571876741113f4bdffe59227668b06eb | 9feff9374 | Controles restantes Noticias y publicación fallida/reintento |
| 95cbef9041667958c833d568f1eaad438259ea33 | 70eb791d2 | Clientes: rastro/filtros/alta única tras aviso |
| 4a2196c39a9a7a2a8530622a00b44d0cb69e538f | 6b75e8cc8 | Paneles Proveedores, con P2 fixture corregido |
| 94420370e1ab1f4e63c7e712809ff7c74d08d8c6 | 1673f79bd | Foco móvil Portal |
| 8591c1dff7658a9fae3eba184d9be8193e44f9f9 | 0653ccc00 | Test privacidad con gate efectivo y mutantes |
| 08c4ed45c46529aec73fb274573e244e37ea4891 | 2d7a2bdf3 | Ejemplos Tracking; incluye d4988a207 y ajuste GPS/destino |
| 3bc494564494a8b3e6659367696d9c81effc78b8 | 550c3bf04 | Lectura chino/español, identidad monetaria/signo |
| 1b34d273f54e0fff74f74175df48a0e54eb0fc58 | 61cf5ba17 | Dinero móvil y detalle, sin pérdida de ausencia/centavos |
| 17387797139cb737ed83509881c9c13b6f080f89 | a52799984 | Dos paneles Embarques |
| 46a146a83f179314179c171cee416524a7df4de4 | aa0c7c9a6 | Solo contrato E2E de cabeceras |
| a592f27891f582a9bca10628c51261834ead41f2 | 958e89119 | Stub local auth.users; no migraciones |

Conflictos exclusivamente de apéndices specs 0687/0688: preservados ambos lados completos, allowlists y recibos; sin ours/theirs ni reimplementación. F5 tipado exacto conservado al reunir Clientes por comprobación Git. Las dos decisiones vigentes de formato universal (visualización y entrada humana) se conservan en 0687 junto a las fases históricas, distinguiendo decisión de cobertura.

## Deltas instrumentales propios
Tres MJS del corte 03bef1b25 (observar, qa-noticias-articulo, qa-noticias-f4-recibo) idénticas por Git. qa-rebrand-procedencia.mjs amplía inventario con las cabezas nuevas y mapa de supersesión exacto por archivo; corrige únicamente la tilde histórica del comentario. Conserva reconstrucción CSS fichas/Portal y controles de archivos originales. Comparación HEAD/worktree solo detecta cambios sin commit; no se presenta como comparación suficiente contra corte revisado.

Foco móvil añadió dos CJS nuevos que reproducían el fallo de configuración ESLint. Se renombraron a MJS y se cambiaron solo imports nativos/cargas createRequire; producto intacto. Commit 6d389567f registró el rename y 0dee70c61 los imports/inventario. Allowlist instrumental propia en 0688. El runner de foco añade snapshots JSON antes del breakpoint y al fallar, sin retirar ni flexibilizar aserciones: primera ejecución propia agotó 30s en breakpoint del escenario colapsado, segunda con las mismas aserciones PASÓ ambos escenarios. No se atribuye causa definitiva al timeout ni se oculta. Nuevos ejecutables deben compararse como delta instrumental, no blobs idénticos al autor.

## Dependencias y controles propios ya terminados
Retirada SOLO junction propia tras verificar tipo/destino absoluto y ausencia de verify39704. Directory.Delete no recursivo sobre vínculo; destino compartido DTDCARGO/node_modules conservado. pnpm install --frozen-lockfile --prefer-offline PASÓ, 1m19,4s, sin cambio de lock ni .env. node_modules propio sin LinkType; TypeScript6.0.3, Vitest5.1.0, Next16.4.6, React19.3.1 y Playwright1.65.1. Log install-propio.log en evidencia task_12c382a96843.

- PASÓ primer lote: 12 archivos/76 pruebas (Clientes, Shell/Sidebar/Escape, privacidad y Tracking solo lectura), 101,53s. No son el resultado de 62787ff61.
- PASÓ segundo lote: 7 archivos/98 pruebas (lectura, ExpenseDrawer, dinero, NumericInput), 43,50s.
- PASÓ tipos completos con deps propias antes y después del segundo lote (tsc --noEmit --incremental false); scripts/listados-encabezados-tipos.mjs cero diagnósticos focales. No equivale a verify global.
- PASÓ lint dirigido de TS/TSX/MJS, incluida conversión propia; E2E ignorada por patrón config y registrado como warning, no cobertura de lint de ese archivo.
- PASÓ contrato auth.users local 1/1, docs y gobernanza. Sin rebuild propio nuevo.
- PASÓ navegador foco Portal en segundo intento: dos escenarios colapsado/no colapsado, Tab cerrado/ciclo abierto, cancelaciones/ruta/breakpoints/persistencia; fuente real Shell/Sidebar/Topbar, adaptadores Next, sin servicios. Primer timeout queda conservado.
- PASÓ Clientes --warnings; reporte TEMP/clientes-real-zh2pkw/report.json, altas ficticias y avisos, sin servicios. Se registrará conteo del reporte en cierre final.

Evidencia propia: LOCALAPPDATA/DTD-rebrand-evidencia/task_12c382a96843 y logs TEMP rebrand-postverify-*. El arnés Portal usa subcarpeta postverify-portal, sin sobrescribir recibos del autor. Sin aceptación humana ni lector real.

## Ventanas y recibos externos
Director liberó ficha-chat y cedió reconstrucción. Se cedió explícitamente la ventana a msg_564fffc45043, sin build general. Autor liberó en msg_71e772f8283f: auth.uid pasó antes/después, 6 consumidores SQL, rebuild exit0 con 538 aplicadas+18 solo-ledger y 219 tablas, contenedores propios cerrados; es recepción, no reconstrucción de este HEAD. Corrección actual auth.uid aún espera cabeza revisada para incorporarse. Build propio único se hará después de terminar composición y mantener cabeza estable.

## Pendiente al corte documental
Incorporar cabezas nuevas expresamente aprobadas 52fbed08c (calculadora Portal), b6296ab83 (móvil/Referidos) y 29bfaebe7 (indicadores Noticias). Contrastar anual exacto Referidos (signo, ausencia, centavos), validar interacciones y procedencia del conjunto final. Reportes y Cotizadores NO integrados: separadores/precisión en armonización; 0582d9fec histórico no vigente, no cierre de decisión. Lista de empaque fuera por revisión de PDF blanco. No nueva suite general autorizada ni release; build dirigido y ventanas coordinadas siguen pendientes.
