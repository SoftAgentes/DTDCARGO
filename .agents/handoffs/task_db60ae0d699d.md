# SDD-0688 · seguimiento de coexistencia modal

## OBJETIVO ORIGINAL

Task task_db60ae0d699d / dispatch ctx_72b94cec68e1; owner eef1dc27-eacf-4aef-b73b-f52608b08651; Director14b98827-b1e5-41f3-aee0-c72c837f96fc. Worktree f9-studio-menu-superpuesto-0688, rama SoftAgentes/f9-studio-menu-superpuesto-0688, base exacta d6fd51b758c448d505e4de728b47c509fd8bc9a4. Guard y claim propios adquiridos con árbol limpio; único escritor, sin helpers. Corregir búsqueda inerte detrás del menú nativo y devolver a revisión independiente.

## COMPLETADO

Contrato local mobile-navigation-dialog.ts usado por Sidebar y Topbar: registrar cierre del menú y terminarlo síncronamente con flushSync antes de setSearchOpen. El cleanup cierra dialog, restaura scroll/foco y lo desmonta antes del montaje de búsqueda. El diálogo cerrado desaparece del DOM, evitando arbitraje de topmost por una capa invisible. Se conservan GlobalSearchModal, WiringProvider y useDialogA11y sin cambios. No se altera navegación, corte640/641, permisos ni preferencias desktop; CSS sin cambios.

Topbar conserva Ctrl/Meta+K y usa la misma apertura desde su botón. Escape del buscador queda en su mecanismo modal existente; se retiró el cierre redundante global de searchOpen. Al cerrar búsqueda, después de la restauración de su hook, si el elemento anterior quedó oculto por breakpoint, se enfoca botón visible de búsqueda. Al cruzar a escritorio con menú abierto se enfoca el control desktop del pie mediante ref dedicado. No se reabre menú ni remonta ficha.

Riesgo R2 transversal del shell. flushSync está limitado al evento de apertura de búsqueda y solo con dialog abierto; no hay nueva dependencia, retardo ni cambios globales del hook. El registro corresponde a una instancia del shell, con cleanup de su propio registro. Requiere nueva revisión independiente, no aprobación global A11Y-01 v1.1/BTN-01 v1.3/MOT-01 v1.0. Tokens y movimiento no cambiaron. Handoff anterior y dictamen conservados.

## VALIDACIÓN

Expediente `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_db60ae0d699d/`: prepare/build/run/static/mutant reproducibles, resultado.json, checks.json, f9.json, HTML de base/candidato/mutante, manifiestos de66+ entradas según bundle, locks y capturas. entrega.json vincula las huellas físicas del candidato con el commit efectivo final; las pruebas se ejecutaron sobre bytes candidatos idénticos, no se atribuye SHA base al producto cambiado. Base roja siempre d6fd51b7. evidencia.sha256.json sella expediente; intentos.md conserva errores y cambios del instrumento. resultados previos conservados por separado.

Banco focal serial offline con Sidebar, Topbar, GlobalSearchModal, useDialogA11y, DrawerShell y ShipmentDataPanel reales. WiringProvider es frontera doblada de contexto (useDTDWiring sin operaciones); no se ejecuta su provider, red, servidor ni sesión auténtica. NotificationBell, ConversationsIndicator, AparienciaMenu, signOut, next/navigation/link/image y acciones de datos/búsqueda son dobles sin servicios. Los mecanismos de modal y atajos de los tres consumidores bajo prueba son fuentes reales, sin doble del conflicto. Mismo host de ficha anterior, sin repetir batería ordinaria20+2.

PASÓ:

- Rojo en base390: Ctrl+K monta dos capas y foco no llega a input. Escape las cierra; evidencia en resultado.json/base.
- Candidato390/640/641: Ctrl+K y Meta+K, con menú donde aplica y sin él, cinco repeticiones rápidas por caso, input dueño del foco, Shift+Tab y12Tab dentro, un Escape cierra búsqueda sin reabrir menú, devuelve foco visible y conserva borrador real del input Tracking.
- Traspaso instrumentado en cada appendChild/insertBefore/removeChild/replaceChild, showModal/close, focusin y MutationObserver. Ninguna muestra candidata registra dos diálogos modales visibles. El control negativo demora20ms el cierre y sí registra coexistencia: el oráculo distingue abrir antes de cerrar, aunque el estado final pudiera estabilizarse.
- Cruce641 con búsqueda activa devuelve foco visible al cierre; cruce con menú abierto libera scroll, desmonta y enfoca control útil de escritorio. DrawerShell ordinario con menú cerrado recibe foco/Tab/Escape y restaura su trigger. Sin focos fantasmas ni overflow bloqueado observado.
- Tipos focales Sidebar/Topbar y grafo real, ESLint focal tres rutas sin warnings, docs:check, governance capsule y diff --check, status0 en checks.json. Sin generador de componentes ni mutación de derivados.

Preflight RAM libre aproximada7.9GB en primera inspección; preflight.txt registra procesos/RAM antes de cada lanzamiento. Proveedor existente solo lectura; tres locks iguales y browserExe hash comprobado. Un banco serial, un Chromium por corrida con finally/close y red externa abortada. Repeticiones únicamente por cambios del candidato/instrumento; no procesos competidores de pruebas DTD identificados. Cierre físico y PIDs en entrega.json.

NO EJECUTADO: sesión autenticada, WiringProvider completo, otras acciones/atajos/portales ajenos, consultas reales de búsqueda, lector de pantalla, zoom nativo, otros motores y dispositivo físico. No verify global, DB, servicios, instalación, push, PR, main ni publicación. Límites anteriores ordinarios permanecen; no se repiten ni se certifican filas41/45/47.

### Delta F9

Scanner canónico scripts/qa/higiene-estilos.mjs copiado byte por byte fuera de Git; analizar/introducciones frente a d6fd51b7 en f9.json. Sidebar TSX31→31, CSS8→8, Topbar22→22, helper0→0: cero altas y cero bajas en las cuatro rutas. Las siete firmas TSX reidentificadas y las siete altas CSS informadas por task_749886d8d86d conservan sus firmas; este seguimiento no las renombra ni cancela. Sin crédito, cuotas, autoridad, sello, catálogo, scanner o baseline modificados. El scanner tiene los límites ya documentados para min()/dvh.

## COMMITS

Commits locales selectivos del seguimiento; SHA efectivo final y equivalencia de bytes probados en entrega.json. Sin publicación de rama.

## PR / BRANCH

Sin PR; rama propia indicada arriba. Revisión independiente pendiente.

## PENDIENTES DE ESTA TAREA

Nueva revisión de Dirección sobre SHA final. No cierra SDD/F9 ni límites globales de accesibilidad.

## FUERA DE ALCANCE DETECTADO

dtd-cerebro pull --ff-only falla por divergencia; árbol preservado. Sin nota/push por prohibición del encargo. Plugin policy-registry desactualizado es hallazgo previo conservado, no se regeneró ni se usa como aprobación.

## HANDOFF AL DIRECTOR

Adenda SDD y handoff propio actualizados. Banco anterior20+2 y expediente task_749886d8d86d intactos; recibo externo coteja sus huellas. Recursos propios cerrados, junction de staging retirado, claim liberado y árbol limpio comprobados en cierre. No hay otros escritores ni nuevos servicios.
