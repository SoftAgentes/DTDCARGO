# CBM — banco local de color (SDD-0686)

Base2dc010e08683de31a78f9cd2cecef619cf7b5dde, rama SoftAgentes/cbm-0686-color.
Inventario y allowlist fijados en handoff task_f00c43711a76 y spec0686 antes del cierre. No se abre la ruta protegida ni se usa credencial. Ninguna cifra, contenido o script de negocio se sirve o captura.

| Uso encontrado | Clasificación BD-076 | Cambio |
|---|---|---|
| a / a:hover de contenido | Acción | Azul aprobado1F4FA8/183E86, subrayado conservado |
| a en navy / denied | Acción sobre oscuro | Azul7FAAF0/9BBDF4, subrayado y foco |
| Menú activo sobre navy | Selección | Tinta sobre blanco, borde lateral y peso700; foco azul interior, claro sobre navy e intenso sobre el activo blanco |
| Pestaña activa / estrella chosen | Selección y marca de elección | Tinta, borde inferior3px; estrella conservada, foco azul interior para no recortarse por overflow |
| Hover de pestaña | Acción disponible | Azul más subrayado; la activa conserva tinta y borde |
| Total .val / control .v / template JS | Cifras | Tinta sobre la superficie clara; respeta tamaños, datos y cálculo |
| Eyebrow, números, bordes, tarjetas | Lectura/estructura | Tinta o su inverso sobre navy; sin vino decorativo |
| Rol admin | Información | Tinta y gris neutro; mismo texto/clase |
| .note.red | Peligro | dangerA8323E independiente de identidad; mensaje/iconografía/contenido intactos |
| Wordmark y badge DTD de denied | Identidad | Conservados |
| Impresión | Documento | Enlaces en tinta o blanco inverso sobre tarjeta navy; pestañas/menú ocultos como antes, cover eyebrow vuelve a tinta |

Los tokens se declaran localmente: el HTML standalone y denied no heredan globals.css del Portal. Son valores aprobados por BD-076, no una paleta nueva. El HTML conserva sus variables wine; solo el wordmark las consume en CSS. Una mención textual histórica de wine dentro del estudio permanece porque el contrato exige conservar su contenido; no es estilo aplicado.

## Contratos y fixture

`qa.cjs` compara el HTML no visual contra la base después de retirar el bloque CSS y normalizar exclusivamente los literales wine→ink autorizados. Compara scripts, handler completo fuera del template, markup denied e identidad. Las cinco comprobaciones deben dar IGUAL; cambios de entradas, funciones, contenido, cálculos, anclas, descarga, auth, CSP, headers o status las rompen. No se ejecuta GET ni se configura token.

El fixture tiene datos inventados y un único CSS copiado literalmente de cada fuente, con fuentes Archivo/Archivo Black locales. Extrae solo las declaraciones inline de las dos cifras de la fuente; crea el total dinámico con JS sintético. No ejecuta renderResult/calcular ni ningún script del estudio y no afirma cobertura de su lógica. Se comprueba el estado pintado de las clases, superficies y overrides; la selección de pestañas se simula mediante clase active igual a la usada por el estudio.

```powershell
node docs/design/cbm-0686-color/qa.cjs --mode build --out C:/evidencia/cbm-nuevo --deps-root C:/checkouts/dependencias-frozen
# Solo con turno de navegador concedido y mismo directorio:
node docs/design/cbm-0686-color/qa.cjs --mode serve --out C:/evidencia/cbm-nuevo --deps-root C:/checkouts/dependencias-frozen
node docs/design/cbm-0686-color/qa.cjs --mode verify --out C:/evidencia/cbm-nuevo --deps-root C:/checkouts/dependencias-frozen
```

Dependencias propias por defecto, alternativa explícita con lock idéntico al checkout y al lock instalado. Build rechaza directorio ocupado; verify no sobrescribe runtime previo. Servidor127.0.0.1:8796, navegador Chromium aislado con deny externo, sin copiar .env. No se ejecuta verify global.

Estado previo al turno: sintaxis y cinco contratos PASÓ; navegador pendiente de cesión física F12. Se medirán320/390/1280, Tab/Enter, hover, active/chosen, foco, total estático y dinámico, denied y media print. Contraste se calcula con colores computados de superficies sólidas opacas; no certifica composiciones translúcidas o el documento entero. No prueba endpoint, CSP en ejecución, auth, descarga HTTP, lógica del estudio, lector de pantalla ni impresión física.

## Resultado del turno físico

F12 entregó mediante msg_8f407015eae3. PASÓ banco final exit0: seis combinaciones (fixture/denied ×320/390/1280), cinco contratos IGUAL, cero errores de página y solicitudes externas. Chromium159.0.8154.6 en win32, localees-VE; contexto efímero y escala1. Capturas de320 y denied390 inspeccionadas: el total y la cifra insertada quedan en tinta, selección con relleno/borde y foco visible; pestañas conservan scroll interno, sin overflow horizontal de la página. No equivale a reflujo de todo el estudio interno.

| Estado medido, mínimo entre anchos | Ratio |
|---|---:|
| Enlace sobre paper | 7,34:1 |
| Enlace sobre navy y enlace denied | 7,00:1 |
| Selección de menú/pestaña y total fijo/dinámico sobre blanco | 16,49:1 |
| Cifra junto a control sobre gris | 14,75:1 |
| Mensaje danger sobre su superficie clara | 5,68:1 |

Tab real alcanzó menú y primera pestaña; Tab/Enter activó la segunda. Se comprobó :focus-visible sólido y hover con contraste suficiente. Las lecturas de outline en elementos con transition:all pueden ser intermedias durante180ms; no se presentan como el color final exacto. El CSS final fija azul intenso sobre blanco y claro sobre navy, con anillo interior en navegación/pestañas para evitar recorte; la captura muestra el foco asentado de la segunda pestaña. No se afirma navegación exhaustiva por todas las pestañas del estudio.

Media print comprobó enlace en tinta y menú/pestañas ocultos; conserva los selectores existentes de contenido documental y añade lectura en tinta al eyebrow claro. No se generó PDF ni se certifica todo texto del documento. Fuentes Archivo y Archivo Black locales observadas por clase; no tipografía del Portal heredada.

Evidencia definitiva externa: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_f00c43711a76-final-browser/` contiene manifest, runtime, navegador.log y seis PNG. La primera ejecución en `task_f00c43711a76-browser/` falló por comillas en el JS sintético que insertaba el total; no llegó a la matriz ni cuenta como cobertura aprobada. Se corrigió el arnés con JSON.stringify; producto sin cambios entre intento fallido y final. Director recibió msg_17bb905e1cf2; cesión directa a zoom Costing ctx_86f80d64d984 mediante msg_e1612dc9c006. Chromium cerrado en finally, servidores32784 y76776 detenidos con identidad cotejada, puerto8796 libre. Sin nuevas corridas previstas.

NO EJECUTADO verify/tipos/build Next o acceso real: solo contratos y banco local autorizado; sin instalación, credenciales, lectura de filas ni publicación. Revisión independiente y cierre del tren quedan al Director.
