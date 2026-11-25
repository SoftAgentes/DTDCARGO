# Texto permanente de Studio: comparación para elegir

Muestra local del task `task_7f5347313ace`, desde `76e1566cdbf4eb888d2a1e35f90b26b26890b38c`. **No hay elección aplicada ni cambio de producto.**

Abre con doble clic `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_7f5347313ace/comparar.html`. Es un HTML autónomo de aproximadamente 2,8 MB: lleva componentes compilados, CSS, fuentes y logo incrustados. Permite cambiar vista, tema y ancho por muestra, comparar A/B lado a lado y ver sus valores efectivos. A 1280 px, desplázate horizontalmente para ver ambas muestras completas; cada una conserva su viewport y escala real. No conecta cuentas ni servicios. Los enlaces están interceptados y el buscador no consulta datos.

## ¿Ya estaba decidido?

No se encontró una decisión posterior que cierre este pendiente en las fuentes comprobadas:

- SDD-0688 fase 2, `docs/specs/0688-rebrand-simetria-pantallas/spec.md:164`, deja explícitamente el menú lateral y la barra superior sin migrar hasta que Sam vea los valores.
- `origin/main` actualizado por fetch, `a2c031a22`, conserva el mismo pendiente. No contiene un cambio de escala en Sidebar/Topbar frente a la base de esta muestra.
- SDD-0714 y los commits de apariencia `a1d21c0bc`, `46f62a0c0` y `73bf03b23` resuelven ubicación, persistencia y errores del selector de vista, no esta escala del texto. Los historiales de todas las refs locales de Sidebar/Topbar y la spec se revisaron; no se infiere autorización de los nombres de las ramas.
- El Norte `_norte/HANDOFF.md` se identifica como v4.6; el CHANGELOG aclara que la carga parcial v5 no reemplazó ese prototipo. VIS-02 define los roles; los valores de SDD-0688 viven en `tokens.css`.

La revisión histórica de PR 802 sirvió para localizar la persistencia; las conclusiones anteriores están verificadas con código y refs actuales, no copiadas de aquel dictamen.

## A: valores actuales / B: propuesta de mapeo

Cada celda contiene **Normal / Compacta / Súper compacta**, en px efectivos medidos con `getComputedStyle`, tras cargar las fuentes locales. Los dos temas dan los mismos tamaños.

| Texto permanente | A actual | B propuesta | Clase de B |
|---|---|---|---|
| Enlace y control principal del lateral | 14 / 14 / 14 | 13 / 12 / 12 | `t-label` |
| Hijo con sangría, cuando se abre | 13,5 fijo en la fuente | 13 / 12 / 12 | `t-cuerpo-compacto` (mapeo del arnés; no medido en cada grupo) |
| Grupo (Operación, Comercial…) | 12 / 12 / 12 | 12 / 12 / 12 | `t-eyebrow` |
| Módulo de la barra (Embarques) | 16 / 16 / 16 | 16 / 15 / 14 | `t-tarjeta` |
| Rótulo MÓDULO | 11 / 11 / 11 | 12 / 12 / 12 | `t-eyebrow` |
| Buscar | 14 / 14 / 14 | 14 / 13 / 12 | `t-cuerpo` |
| Nombre del usuario | 12,5 / 12,5 / 12,5 | 13 / 12 / 12 | `t-label` |
| Atajo Ctrl K | 10 / 10 / 10 | 12 / 12 / 12 | `t-caption` |

**B cambia más que los números.** Los enlaces activos pasan de peso 800 a 600 (la píldora activa permanece); el buscador de 500 a 400; los grupos de 800 a 600. El módulo pasa de **Sora, peso CSS 900** a **Nunito Sans, 700**, porque `t-tarjeta` usa Nunito: no se presenta como una migración neutra de tamaño. El atajo pasa de JetBrains Mono 600 a Nunito 400. Sora local tiene eje hasta 800: 900 es el valor solicitado/computado del CSS actual, no un corte adicional descargado.

En la muestra B no se cambian logo, iconos, medidas, colores ni rutas. El nombre ficticio es «Mariana Rojas de Prueba»; el correo usa `.invalid`. «Cliente Aurora» y «Operaciones de prueba» son ejemplos ficticios. Se mantiene el catálogo real de nombres de módulos (Embarques, Tracking, Naviera & Consolidación…), sin filas de negocio ni nombres de clientes reales.

## Once estilos nombrados, valores efectivos

| Clase | Normal | Compacta | Súper compacta | Familia real cargada |
|---|---:|---:|---:|---|
| `t-display` | 36 | 32 | 29 | Sora |
| `t-pantalla` | 30 | 26 | 24 | Sora |
| `t-seccion` | 20 | 18 | 16 | Sora |
| `t-tarjeta` | 16 | 15 | 14 | Nunito Sans |
| `t-cuerpo` | 14 | 13 | 12 | Nunito Sans |
| `t-cuerpo-compacto` | 13 | 12 | 12 | Nunito Sans |
| `t-label` | 13 | 12 | 12 | Nunito Sans |
| `t-eyebrow` | 12 | 12 | 12 | Nunito Sans |
| `t-caption` | 12 | 12 | 12 | Nunito Sans |
| `t-dato` | 14 | 13 | 12 | JetBrains Mono |
| `t-feedback` | 13 | 12 | 12 | Nunito Sans |

En el arnés la familia se declara como alias `Nunito`, apuntando al archivo real `nunito-sans-latin-wght.woff2`; no es una fuente sustituta. El logo sigue con Archivo Black y mide 30 px abierto / 28 px cerrado. Los iconos de enlace siguen a 18 × 18 px en las tres vistas. El JSON conserva familia, peso, interlineado, cajas y clases por elemento, además de tokens efectivos.

## Predicados medidos y efecto diario

1. **A mantiene lectura estable:** `enlace.size === 14` en las 18 combinaciones de A. La vista cambia espacios, no la letra permanente. B: `enlace.size === (Normal ? 13 : 12)` en sus 18 combinaciones.
2. **B no añade filas por sí sola:** en ambas opciones las filas medidas de Embarques miden **42 / 34 / 30 px**. El icono de 18 px y el padding siguen mandando. Para quien opera todo el día, B reduce el texto disponible para leer sin ganar más destinos visibles en esa fila.
3. **Barra de escritorio:** alto **60 / 52 / 44 px**, igual en A y B. B cambia la jerarquía del nombre del módulo y deja más ancho para los textos de búsqueda, pero no agranda el área de trabajo vertical.
4. **Teclado:** 36/36 estados con un enlace del lateral alcanzado mediante Tab real y `:focus-visible`, contorno sólido 2 px. En las mismas 36 combinaciones, buscar y pastilla de usuario también se alcanzaron con Tab y conservaron contorno sólido 2 px. Esto prueba presencia de foco y recorrido de esos controles, no lector de pantalla ni todos los overlays.
5. **Móvil:** el CSS real coloca la topbar en dos filas, oculta nombre del usuario, chevron y rótulo MÓDULO. Con lateral cerrado (64 px), a 320 y 390, todos los controles medidos de la barra quedan dentro del viewport (`chromeOverflow === false`), en ambos temas/opciones/vistas. Altos **103 / 99 / 97 px**, iguales en A/B. A 320 la búsqueda conserva **232 / 240 / 244 px** de ancho. Logo cerrado 28 px.
6. **Lateral móvil abierto:** el ancho fijo 248 px deja poco espacio a la barra; a 320 hay controles de topbar fuera del viewport en A y B. A 390 no se midió desborde de esos controles, aunque el contenido queda estrecho. El `scrollWidth` global incluye también los textos artificiales de la muestra y no se presenta como medida exclusiva del producto. Este problema previo no lo resuelve cambiar fuentes.
7. **Objetivos:** el botón de colapsar actual mide **26 × 26 px**; la fila Súper compacta queda en **30 px**. Ambos por debajo del estándar interno de 32 px, en A/B; la muestra no los agranda ni los aprueba. Los botones ficticios ajenos al producto no cuentan como conformidad del producto.
8. **Recorte del usuario:** `maxWidth:140px` conserva elipsis del nombre largo en escritorio y título existente; en móvil el nombre se oculta por CSS real. No se cambió ese contrato para hacer que B pareciera mejor.

**Lectura para decidir:** A protege la familiaridad y los 14 px del menú. B unifica los roles, eleva el atajo y el rótulo de 10/11 a 12 px, pero reduce enlaces en la vista Compacta predeterminada y cambia el título de Sora a Nunito. Recomiendo mantener A para el texto permanente si la prioridad es lectura diaria; si se elige B, conviene aprobar explícitamente su mapeo de roles, fuente y peso, además del tamaño. Esta recomendación no aplica ningún cambio.

## Dos recortes de igual escala

- [Compacta, oscuro, escritorio: A/B](evidencia/compacta-oscura.png): cada iframe tiene viewport 1280 px; se recortan los mismos 610 px de la izquierda, sin zoom, `deviceScaleFactor=1`. Permite comparar logo, grupos, enlaces y comienzo de topbar. El usuario de la derecha se ve completo en el HTML autónomo a 1280, no en ese recorte.
- [Súper compacta, claro, 320 px: A/B](evidencia/movil320-clara.png): cada iframe tiene viewport 320 px, lateral cerrado mediante su botón real, sin reducir la imagen. Muestra la barra móvil y el buscador; el nombre oculto es comportamiento actual.

Ambos recortes contienen A y B juntos, a la misma escala. Las capturas fueron abiertas e inspeccionadas. No se hicieron cambios a las imágenes.

## Procedencia y reproducción

- `crear.cjs`: compila StudioSidebar/StudioTopbar, BrandMark, iconos, módulos, i18n y CSS reales de este checkout; usa dependencias **ya instaladas** del worktree hermano `rebrand-0686-menu-portal`, sin instalación ni copiar `.env`. Ejecuta `node docs/design/studio-densidad-comparacion/crear.cjs --build-only` para regenerar el HTML autónomo; omite el flag para servir también en loopback 8781.
- `medir.cjs`: Chromium aislado con foco de documento, 36 casos seriales, 24 comprobaciones adicionales de móvil cerrado, 2 recortes. Solo permite red loopback. Borra únicamente storage del origen ficticio al cargar cada caso para que la elección de colapso de un caso no contamine el siguiente.
- [Mediciones completas](evidencia/mediciones.json): 36 casos; cero errores de página; todos los predicados de tamaño, fuentes, logo y foco del arnés pasaron. No es un gate global ni conformidad total de accesibilidad.
- El comparador autónomo también se abrió en Orca desde `file://`, y se cambió Normal/Compacta con sus controles; tabla efectiva y muestras funcionaron sin servidor. Su archivo externo queda fuera del código versionado por incluir el bundle compilado.
- Adaptadores explícitos: Next Link/navigation/image, acciones de cuenta sin efecto, WiringProvider sin acciones reales, notificaciones ficticias y sin Realtime; no se monta AparienciaUsuario ni Supabase. `AparienciaMenu` y buscador global no forman parte de esta comparación permanente. Ninguna prueba autentica, guarda en cuenta ni valida backend.
- B agrega las clases a un DOM de muestra y retira allí el shorthand `font`; **no** modifica las fuentes TSX ni CSS. No se afirma que sea una implementación definitiva ni una hidratación SSR de Next; es CSR con los componentes reales.
- Primer arnés detectó un falso mapeo por leer `style.fontSize` de un shorthand con `var()`; se corrigió a `getComputedStyle` antes de la evidencia final. También se aisló el localStorage entre casos. Las mediciones finales son las adjuntas, no aquellos intentos.

No se ejecutaron instalación, build de Next, `verify` ni barridos generales: es un entregable de comparación, sin cambios de producto. Comprobaciones aplicables: generación, sintaxis Node, medición en navegador y diff/allowlist.
