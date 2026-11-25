# F17 · copia de códigos visibles

Owner/sesión 68b503fc-b665-4998-a912-18a4e22931c7; task task_69e69da0bd49, dispatch ctx_cbf71d6b9431.
Hijo rebrand-0688-f17-copiar, base 60c44a869594823ce664d4c1e9b36899fb8ac6fe.
Estado actual: implementación y tanda focal cerradas; registro proposed, revisión independiente y aceptación pendientes. La preparación anterior se conserva como histórica.
Inventario consultado: LOCALAPPDATA/DTD-rebrand-evidencia/task_759f8508f9e1/INVENTARIO.md.
F16 mantiene Migas. F18 avisado de la secuencia. Revalidar SHA final de F16.
Sin servicios reales, clipboard global ni publicación. La pieza sigue proposed.

## Preparación estática (histórica, anterior al turno de pruebas)

- API acotada `CopiarCodigo`: solo literal visible y tipo cerrado; sin entidades, nombres, IDs ni rutas como props.
- Primer grupo: factura (`invoice.invoice_code`), envío (`shipment.code`), Shipping Mark vigente (`client.markbox`) y contenedor (`c.containerNo`, no su referencia interna).
- Copia hermana del chip y del botón de despliegue del contenedor. Conserva historial, renombre, navegación y selección de fila; no se toca Migas.
- Ausente/vacío: sin control; no se normaliza el texto copiado. La primitiva no interpreta `DTD-0000` como ID de persona ni código inválido; conserva el literal ya visible del consumidor. La semántica sin cliente sigue en `cliente-identidad.ts`, sin alteración.
- Pendiente: bloqueo por ref para clics sucesivos y foco conservado. Copiado solo tras resolver; rechazo/API ausente: campo readonly seleccionable y reintento.
- Pruebas escritas y NO EJECUTADAS: unitarias, fixture Vite aislado con CSS real y clipboard de memoria; recibo con SHA, hashes y resultado explícito. Tracking y chip son fuentes reales; factura y contenedor están representados por composición focal, límite que debe conservar el recibo.
- Registro CMP/índice: pendiente hasta evidencia aplicable; su esquema solo permite `verified` o `not-applicable`, por eso no se inventa una verificación en preparación.
- `git diff --check`: PASÓ en preparación; no equivale a lint/tipos/tests/browser.
- Revisión estática con criterios de las skills worker, governance-check y react-best-practices: frontera cliente estrecha, promesas gestionadas, sin listener global ni almacenamiento persistente. Riesgo R2; accesibilidad y mobile/dark pendientes del turno.
- Inicio de dtd-cerebro: `pull --ff-only` no pudo avanzar por divergencia; no se modificó su historia. Índice y página de coordinación leídos.

## Pendientes registrados antes del relevo (histórico)

Esperar liberación efectiva directa; obtener SHA final F16 y revalidar si difiere de la base; correr focales seriales, tipos/lint proporcionales, navegador con datos ficticios y revisión de acciones preservadas; completar ficha proposed y agregado; commit selectivo y recibo por SHA; entregar turno a F18 y reportar al Director. No se ha ejecutado verify/build ni instalación.

## Registro estático de la pieza (previo a evidencia CMP)

Identidad: `copiar-codigo` / `CopiarCodigo`; owner Studio UI; estado previsto `proposed`, sin promoción. Implementación/export: `app/studio/_components/ui/CopiarCodigo.tsx` / `CopiarCodigo`. Propósito: copiar el código literal ya autorizado y visible con confirmación posterior y alternativa manual ante error.

API: `codigo: string | null | undefined`, `tipo: "factura" | "envío" | "Shipping Mark" | "contenedor"`. Ausencia o solo espacios no monta control; un valor presente se conserva byte por byte como string, sin trim ni normalización al copiar. El consumidor decide autorización y significado; el componente no consulta datos ni infiere identidades.

Políticas aplicables: CMP-01 v1.1 (ciclo propuesto), BTN-01 v1.3 (acción terciaria con botón nativo y type button), A11Y-01 v1.1 (nombre, teclado, foco y estado), ERR-01 (fallo explícito y alternativa manual). La ficha JSON definitiva usará las versiones normativas verificadas al cierre. Tokens consumidos: `--s-2`, `--f-sans`, `--f-mono`, `--ink-soft`; clases existentes `studio-btn`, `studio-btn-ghost`, `studio-btn-sm`.

Accesibilidad prevista: Enter/Espacio nativos, Tab sin interceptar; pendiente comunicado con aria-busy/aria-disabled y guarda síncrona; estado polite; sin movimiento programático de foco al resolver. Campo manual readonly, con nombre por tipo y selección al enfocarse. Contraste/foco visible dependen del CSS existente y esperan medición; lector de pantalla real no ejecutado. Breakpoints previstos mobile/tablet/desktop, con reflujo de texto; impresión no agrega interacción útil. No marcar `verified` antes de evidencia ni `not-applicable` para controles que sí aplican: el schema CMP actual no admite `pending`, por eso este borrador se conserva aquí hasta producir la ficha válida.

Ejemplo correcto: control hermano del literal y del chip/botón de negocio. Incorrecto: dentro del botón del chip o enviando un objeto cliente/nombre oculto. Adopciones preparadas: los cuatro archivos exactos de la allowlist; ninguna se registra todavía con `verifiedAt`. Pruebas previstas: `CopiarCodigo.test.tsx` y `scripts/copiar-codigo-fixture.mjs`; revisión técnica y aceptación pendientes.

Coordinación recibida del Director (`msg_5caaf888a12c`): `bd0260641` es referencia intermedia que conserva el producto de la base, no el relevo ni SHA final de F16. F16 comunicará directamente SHA final y liberación tras cerrar navegador después de F15; F18 recibe el turno solo al finalizar F17. La rama conserva base `60c44a869594823ce664d4c1e9b36899fb8ac6fe` mientras espera.

## Superficies restantes y límites

La adopción no cubre tablas adicionales de facturas/envíos, listados de clientes, otros números de contenedor ni historial de Shipping Marks. Las copias de URL, invitaciones, credenciales, portal y marketing inventariadas son contratos distintos y quedan fuera. No hay aceptación humana ni promoción canonical; no se publicará la rama. El fixture focal no prueba consultas, permisos de servidor con sesión real ni navegación completa Next.

## Cierre de implementación y evidencia · 2026-11-25

**OBJETIVO ORIGINAL:** una interacción de copia para los cuatro códigos ya visibles de F17, conservando significado, permisos y acciones; sin editar Migas ni usar el clipboard del sistema.

**COMPLETADO:** pieza acotada `CopiarCodigo` y cuatro adopciones de la allowlist; código literal, ausencia sin control, estado posterior a resolver, fallo recuperable/API ausente, selección manual y reintentos. Objetivo mínimo local de 44×44 px. El error manual usa tokens de ambos temas. ShippingMarkChip mantiene su archivo y sus blobs originales, con copia hermana; contenedor conserva el botón original. La pieza figura proposed en CMP y en el derivado del plugin, sin aprobar políticas nuevas.

**BASE Y COMPOSICIÓN:** inicio `60c44a869594823ce664d4c1e9b36899fb8ac6fe`; revalidación e integración por fast-forward de F16 final `caf7471004be67809245c3dba1587cb482d58357` antes de probar. Su delta posterior no tocaba los controles de producto. Migas y sus fuentes quedan intactas en F17. No usar `bd0260641` como cabeza final.

**SHA MEDIDO:** `9de2b03203a9bcc9219267b69ac0bc2ccb02845c`. Último cambio de producto: `5625da8297d32facd2f77d5dee99771ba53c21fc` (contraste del campo manual); los posteriores hasta la cabeza medida ajustan únicamente el corredor. Los commits de catálogo/cierre posteriores no cambian las 14 fuentes medidas; se verificaron sus SHA256 contra el árbol del cierre.

**VALIDACIÓN:**

- PASÓ Vitest serial `--maxWorkers=1`: 41/41, cinco suites: copia, Migas, consumidores de Migas, registro CMP y registro del plugin. Incluye ausencia/vacío, literal, doble intento pendiente, éxito, rechazo/reintento, API ausente, promesa de un código anterior, selección y foco; Tracking real en ambos modos de visibilidad y contratos estáticos de las cuatro inserciones. No simula permisos con sesiones de negocio.
- PASÓ tipos semánticos focales: 0 diagnósticos; raíces CopiarCodigo/test, fixture, vitest.setup y `node_modules/next/types/global.d.ts`, con tsconfig real. La primera preparación falló al incluir `next-env.d.ts`, ausente en este hijo sin build; se corrigió la entrada a declaraciones reales de Next, sin stub de dominio. No es typecheck global.
- PASÓ ESLint focal de componente/test, fixture/corredor, cuatro consumidores y pruebas de catálogos; sin avisos. PASÓ components:check (12 fuentes), governance:check (29 políticas), docs:check (697 specs), validador read-only del plugin y diff --check.
- PASÓ Chromium hidratado: 30/30 observaciones (cinco casos × 320/390/1280 × claro/oscuro), CSS y fuentes Archivo/Archivo Black/JetBrains reales. Portapapeles sustituido exclusivamente en el contexto aislado, sin permisos ni clipboard del SO. Cero errores JS y cero solicitudes externas. Pending/Enter repetido sin duplicación, éxito posterior, rechazo/reintento, Tab al campo manual con selección completa, API ausente, ausencia sin control, copia sin selección de fila, sin botones anidados, historial del chip/Escape y escala CSS 2× sobre 1280 px. Mínimos medidos: objetivo 44 px; contraste de botón 13,08:1 y estado 5,10:1. Cero desbordamientos de las secciones en la matriz. Inspección de capturas clara y oscura a 320 px y oscura a 1280 px.

**RECIBO DURABLE:** `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_69e69da0bd49/browser-9de2b0320/recibo.json`, seis PNG y `sha256.json`; `tipos.log` en el directorio de tarea. El recibo guarda SHA, completed, 30 resultados, métricas, límites y 14 hashes de producto/fixture/CSS/fuentes. Generador versionado `scripts/copiar-codigo-fixture.mjs`; no acepta HTML huérfano, usa mkdtemp por corrida, exige árbol limpio y se sirve desde fuentes de HEAD. Reproducir en turno exclusivo con dependencias existentes: `node scripts/copiar-codigo-fixture.mjs`; salida indica carpeta única. `DTD_F17_EVIDENCE` opcional conserva además el JSON en directorio indicado. No se instala nada.

**INTENTOS NO VÁLIDOS, SIN OCULTAR:** los primeros corredores fallaron al clicar un control aria-disabled y al confundir un output de fila con el status; ambos se corrigieron en el corredor. Las primeras capturas no acreditaban tipografía/tema: se incorporaron fuentes locales y fondo bg-base antes del recibo final. La prueba adicional de escala CSS2× sobre viewport320 dio overflow de documento (equivalente efectivo160); no se declara pasada, ni se atribuye sin diagnóstico a una causa de producto. La aceptación medida de escala es escritorio1280×2 y móvil320/390 sin escala adicional. La primera lectura de contraste durante transición de tema dio 2,73:1; la medición final de reposo espera el fin de esa transición y registra valores ≥4,5. No se acredita contraste durante todas las fases animadas.

**LÍMITES / PENDIENTES:** review independiente y aceptación humana; lector de pantalla real, zoom nativo del navegador y Next autenticado NO EJECUTADOS. Tracking y ShippingMarkChip son componentes reales hidratados; factura y fila de contenedor son composición focal, con la inserción real cubierta estáticamente. No se declara recorrido autenticado completo ni layout integral de esas dos páginas. Tampoco se cubre escala2× a320, contraste animado o todas las superficies inventariadas. Verify/build global NO EJECUTADO por reparto de turno; lo recibe el integrador autorizado. No hubo DB/auth real, envíos, instalación, clipboard global ni publicación.

**HANDOFF AL DIRECTOR:** carga propia cerrada; Chromium/Vite y pruebas/tipos/lint/gates terminaron. Relevo físico efectivo comunicado a `ctx_2b188a1e9122` (`msg_4548bea789ed`), F18 informado de que espera su verify (`msg_57a01a4243a2`) y Dirección avisada (`msg_514261c7551a`). No quedan nuevas cargas F17. Integrar solo el rango F17 posterior a caf747100 en el tren; commits locales selectivos, sin push. Las referencias técnicas de accesibilidad del JSON son DOM/Chromium con los límites anteriores, no una promoción canonical.
