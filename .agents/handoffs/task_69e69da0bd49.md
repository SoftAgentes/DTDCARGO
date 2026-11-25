# F17 · copia de códigos visibles

Owner/sesión 68b503fc-b665-4998-a912-18a4e22931c7; task task_69e69da0bd49, dispatch ctx_cbf71d6b9431.
Hijo rebrand-0688-f17-copiar, base 60c44a869594823ce664d4c1e9b36899fb8ac6fe.
Estado: preparación estática; no ejecutar focales/navegador hasta relevo efectivo F16.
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

## Pendientes de esta tarea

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
