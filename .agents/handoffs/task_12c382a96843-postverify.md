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

## Continuación: cortes ya reunidos después de ese corte

| Fuente | Merge | Estado efectivo |
|---|---|---|
| 52fbed08c640736918f042e7d35e508bbc1be024 | d3beb5741 | Calculadora Portal: confirmación/pegado y casos negativos |
| b6296ab8313dbe82cc2d9ed4af34b55156f140b7 | b32d4c99a | Móvil/Referidos, conserva anual de cadena exacta |
| 29bfaebe7150fe1d0d113b481a2f7c2fb5dcabc5 | 4000e64f8 | Indicadores Noticias, recibo 48 contextos; dos componentes exactos por Git |
| 7c7a613f0a02269e0345e1a8f460259924929cf4 | 76e1566cd | Stub local auth.uid y consumidores, sin migraciones/RLS |
| b87538adc1565370ba5f2267ad1719bd7dd422e7 | bd626bcfe | Reportes armonizado, reflujo y separadores actuales |
| 32fe54d4db3625a9b484d5e347339751439ce87f | bc872c832 | Opt-in BD-076 solo factura/estado PDF |
| 2ebc1096a4c986a6f5fede5b5bdf69ed9f766bba | d26527ee9 | Cotizadores y firma compatible del helper |

Único solapamiento funcional manual: lib/shared/cifras.ts, dos definiciones fmtNumeroPantalla. Se conservó exactamente la firma de Cotizadores aprobada: opciones de fracciones optativas, default maximumSignificantDigits21; la rama sin opciones conserva el comportamiento de Reportes. Lib/money.ts (incluido fmtUsdCard), annual-billing.ts y ReportesClient idénticos a b875 por Git; cifras.ts idéntico a 2ebc. No se mezclaron cuerpos ni se descartó la precisión de un consumidor. Las specs se conservaron como apéndices completos.

QA local adicional: dos capturadores CJS de tarifas añadidos por Cotizadores se renombraron a MJS con imports nativos, createRequire existente y fileURLToPath para directorio del capturador histórico. El capturador `antes` NO se ejecutó porque sustituye temporalmente tres fuentes por la base; su código y atribución histórica se conservan en Git. No config/ignore ESLint nuevos. Se documentan estos dos deltas instrumentales propios junto a los de Portal; tres MJS originales de 03bef siguen idénticas. El runner de procedencia distingue aportes reales de herencia de versiones anteriores por merge-base por archivo y detecta solapamientos no declarados; no acepta una versión antigua solo por llegar en un descendiente documental más reciente.

Controles nuevos terminados:
- PASÓ 3 archivos/64 pruebas: calculadora, móvil/Referidos y helper de importes, 18,54s.
- PASÓ 25 archivos/373 pruebas, 268,22s: Reportes/Referidos y consumidores anuales (CRM/fidelización incluidos), lib/money e importe-pantalla. Conserva importes de cadena mayores a Number.MAX_SAFE_INTEGER, signo, ausencia y centavos; sin llamadas reales.
- PASÓ banco propio Clientes `--warnings`: tres escenarios cerrar/abrir/reiniciar, calls=1 por cada alta con aviso; se conservan reporte/hashes y cero servicios. No son las altas de producción.
- PASÓ cotejo propio de 17 fuentes Proveedores contra sha-cotejo.json, aceptando equivalencia textual LF/CRLF y binarios exactos. Primer cotejo solo raw/LF falló por hash de texto CRLF; al comprobar esa representación coincidió, sin editar fuente ni recibo. El runtime de 47 observaciones y su inspección visual siguen atribuidos al autor/revisor; no se repitió ese navegador completo.
- Embarques: tres archivos de producto/runner idénticos al SHA aprobado por Git. Recibo de Asistente con EOL mixto preservado, sin normalización adicional.
- PDF BD-076: cuatro blobs de producto/test idénticos a 32fe, formatter monetario preservado. Se recibe revisión independiente de seis pares PDF: texto/posición/vectores/páginas y vino de marca, sin span rojo; 45/45 es del autor, no se atribuye aquí.
- auth.users/auth.uid: contratos locales 3/3 PASARON; la carrera real del script NO se ejecutó. Rebuild completo sigue evidencia independiente recibida, no nuevo verify propio.

Ventana: al terminar PID32568 y confirmar ausencia se cedió a Cobranzas y luego Tracking mediante msg_ef7048169685. No iniciar build ni navegador nuevo hasta relevo de ese bloque. La corrida dirigida Reportes/Cotizadores se limita a unidad maxWorkers1 y queda separada de cargas generales. Resultado y SHA del build dirigido se añadirán al cerrar, sin presentar un nuevo verify general.

Pendiente real actualizado: default humano lib/money en hijo del autor ctx_cd11cc113e71 (no integrado), equivalente Bs con autor propio (no deduplicar sin equivalencia), lista de empaque en revisión separada. La cabeza histórica 0582d9fec de Reportes queda sustituida por b875 vigente. Otras fases/módulos de las specs y lector humano no se declaran completos. Sin push, PR, main ni publicación.

## Último lote reunido y control de precisión compartida

| Fuente | Merge | Alcance real |
|---|---|---|
| a5e4765b71260319a07e8631a2f2eda556826a41 | 8662cc901 | Recepción/tarifa Almacén CN, tamaños y pie; recibo es-VE con datos chinos y zoom de Recepción, no UI zh-CN ni todas las salidas del split |
| 3f5612aca31c7a9c675111625e99683484a78b51 | c8f8f6f61 | Etiquetas impresas: datos en tinta; recibo independiente16 pares PDF/36QR a180ppp, sin impresora ni difusión física |

PASÓ banco posterior de helper compartido: 13 archivos/187 pruebas, 47,98s, desde la misma cifras.ts de Cotizadores. Incluye Reportes conteos/VE/tarjetas/anual, Cotizadores cifras/mensaje y motor, Referidos y papel BD-076. Se preservan default21 cifras significativas, cantidades diminutas, fracciones explícitas, formatos/ausencia/signo/centavos. Las cifras de bancos76/98/64/373/187 se informan separadas: tienen solapamientos y NO se suman como cobertura única.

El inventario Git agrupa comparaciones por par de cabezas sin renames y comprueba el mismo conjunto por archivo; ancla HEAD antes/después. Se detuvo una ejecución anterior todavía sin resultado, que multiplicaba consultas por archivo. No se presenta esa ejecución incompleta como PASÓ. La optimización y el mapa de supersesión son delta intencional propio frente a03bef; las otras tres MJS siguen exactas. Los originales CJS de los nuevos capturadores de tarifas y foco quedan históricos en Git; no se borran evidencias ni atribuciones.

Pendiente de Almacén CN: cierre aparentemente habilitado al guardar, heredado, en ctx_7e474a72e843; no se afirma ausencia de pérdida ni se corrige aquí. Carga de Tracking tiene turno focal, por lo que build sigue a la espera. El nuevo default monetario y equivalente Bs siguen fuera hasta recibo; no se tocaron sus ramas.

## Control dirigido congelado en 024a368fb

SHA antes/después `024a368fb9a69974bf0f2999b5c06240f160b99a`; árbol limpio. Focal CN liviano propio PASÓ 3/3 en6,17s, distinto de la matriz del autor; log rebrand-cn-024a.log. Después del relevo explícito msg_c5f4d74e611d se lanzó UNA vez `node scripts/check-build.mjs`, con node_modules propio, lock exacto y sin mover HEAD. Log build-024a.log, build-024a-exit.txt, target y versiones en evidencia propia.

Build FALLÓ exit1 por tipos, no por resolución: compilación PASÓ35,6s y el error anterior de Next fuera del root por junction NO se reprodujo. TS2352 en __tests__/movil-referidos-cifras.test.tsx:35: fixture TierProgress.tier sin id/tone/min; TS2769 en línea51: exact no pertenece a ByRoleOptions de getByRole. No hubo corrección durante el control, ni segunda corrida. Los focales unitarios verdes anteriores no se presentan como cobertura de tipos de ese fixture nuevo. No se completó generación de páginas ni postbuild.

Un warning de optimización CSS por cadenas dinámicas de QA y cuatro warnings de trazado filesystem en chatwoot/analisis-superficie quedan conservados, sin absorber cambios ajenos. check-build restauró tsconfig.json; no quedaron check-build ni next build activos. Turno liberado al Director para Clientes por mensaje posterior, antes de seguir Git. Pendientes aprobados al descongelar: e0394c150 (USD/Bs/tasa, no duplicar fcfe4c7d0) y f23e5ce6a (conteos Tracking; recorte de modal Partir aparte, sin partición real).

## Reunión posterior al control 024a y reparación de su bloqueo

| Fuente aprobada | Merge | Evidencia/estado |
|---|---|---|
| e0394c1505cf56379affc5d5e7ea332aba74b707 | 7f319e58e | USD/Bs/tasa y reparaciones de QA; fcfe4c7d0 es ancestro y NO se aplicó dos veces |
| f23e5ce6a52cbb398f0dac3dd9747cc728066287 | c9067214c | Cajas/kg con helper optativo, CBM intacto; recibo31/0, recorte Partir pendiente, sin partición real |
| 9ae2752c56e76790d009af26aab3d261544e9760 | b3ea1d711 | Packing clásico/guiado, DTO y recibo12 PDF; delta desde195ce1887 solo documental según revisión |
| d439b0c3b9f4a0fedc41a1f50905023fbac7f04a | 70e8986ce | Ficha extracted proposed, solo dos consumidores, sin aceptación manual |
| e3b75e48cf0b85707a590ddbcde80ec7901784f0 | 00f18b303 | Default humano money; conserva fmtUsdCard/compacto y anual exacto |
| 69ea3eff851116fe0a803a7091e80244fa8b7d37 | 0f300c8e2 | Bloqueo efectivo cierre durante registro CN |
| 76ad7dba43579b0021c6c52a4a7caade18f6d042 | 96fa1d067 | Reparación tipada TierProgress y locator Recibo del build024a |

Compatibilidad por Git: equivalente-bs.ts y EquivalenteBs.tsx iguales a e039; lib/money.ts y página Referidos iguales a e3. Se conservó fmtAmountPantalla finito con raya por inválido, separado de fmtAmount histórico con coerción/fallback cero; no deduplicación. Cifras.ts se comprueba reconstruyendo la unión de e3 (incluye firma optativa) y e039 sobre62787ff61. El test Referidos es unión de las adiciones e3 y la reparación76ad sobre024a; sus nuevas aserciones no fueron retiradas. Este delta de composición se declara en vez de exigir igualdad imposible con uno solo de los padres.

Controles propios posteriores: Bs/QA124/124 en8 archivos (31,60s); Packing/Ficha/privacidad/lectura/registro59/59 en8 archivos (94,06s); plugin policy-registry7/7 con Vitest (1,72s); money/Bs/anual/Referidos/CN/split202/202 en11 archivos (88,47s). Conteos separados y solapados, no total único. Un intento de ejecutar policy-registry.test.mjs con node --test falló por usar runner equivocado (importa Vitest); se corrigió la invocación, sin cambiar pruebas. Node --test sí corresponde a los contratos auth.users/auth.uid previos.

Governance-check aplicado read-only a Ficha: CMP-01v1.1 cumplimiento proposed con dos consumidores; VIS-02v1.0 usa roles studio-label/t-dato y tokens existentes; A11Y-01v1.1 semántica dl/dt/dd y nombres comprobados automáticamente, teclado propio no aplica al texto no interactivo. No lector humano ni aceptación mobile/dark manual ni promoción canonical. El registro usa screenReader=verified referido a evidencia automática: no se presenta como verificación manual. RiesgoR2 por extracción compartida; gate siguiente diseño/lector y revisión para promoción. Sin excepciones ni reglas nuevas. Catálogo normativo PASÓ9 fuentes y cápsula29 políticas. Plugin del repo PASÓ PLG-01 read-only; caché instalada0.1.2 FALLÓ por registro derivado viejo, conservado sin editar.

Nuevo build autorizado por msg_dba4995adbcd solo después de integrar76ad y liberar turno; aún no ejecutado en este corte. Se mantendrá HEAD limpio fijo, dependencias propias y logs separados de62787ff61/024a. Otros generadores, impresión física, lector manual y toda la adopción universal no se dan por completados. Sin push/PR/main/publicación.

## Cierre del candidato reservado después de las tandas ya prometidas

Clientes TBL-01 c9b3c82c73daab5b42ebf40a52d4325d4f060c8b reunido en dc6bf23b6: PASÓ focal propio4 archivos/21 pruebas (26,39s), con contador, Adjuntos y alta/borrado conservados. Matriz de navegador y límites CSS zoom quedan atribuidos a los recibos task_b60ff1b67b92/task_f0eba2344a7b; no zoom nativo ni shell real ni lector humano propios. El fixture HTTP acotado queda íntegro, no servidor estático general del checkout.

Corregir/Partir b06760c6ecf562e76809b029d78695e3ec0a2e0c reunido en8b726718f: componente y CSS idénticos al corte revisado por Git. Recibido20/20 y sin parada Tab extra del panel (tabIndex=-1 es programático); zoom nativo/teclado virtual pendientes. No se probó ni ejecutó una partición real. Este corte sustituye la limitación de recorte previamente recibida para este layout, sin convertirla en cobertura de todos los modales.

Por msg_5b64c548f825/msg_af58a4681dd5 se congela después de este corte y NO se antepone una tanda nueva al build. Reserva inmediata tras los turnos ya prometidos de Ficha, paneles Dashboard/CRM y encabezados CRM/CN, salvo cesión expresa coordinada del Director. Las cabezas posteriores no se incorporan durante el nuevo build. Al corte, docs697, gobernanza29 y catálogo9 PASAN; siguiente resultado de build sigue pendiente.
