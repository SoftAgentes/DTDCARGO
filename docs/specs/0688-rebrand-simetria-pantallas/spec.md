---
sdd: "0688"
title: "Simetría de pantallas: un encabezado, tres anchos de panel, una escala de texto y botones con las mismas reglas"
status: proposed
author: "Claude Worker (Sam)"
created: 2026-11-20
updated: 2026-11-22
supersedes: null
superseded_by: null
related: ["0603", "0628", "0678", "0686", "0687"]
confidencialidad: interno
---

# SDD-0688 — Simetría de pantallas

> Cada módulo arma a mano su encabezado, su panel lateral, su tabla y sus espacios. Por eso el ERP no se ve igual de una sección a otra.
> Sin migraciones, sin datos de producción y sin PII. Etiquetas: **C** código leído · **M** medido · **I** inferencia · **NV** sin verificar.

## Objetivos de Sam (2026-11-20)

Estos tres objetivos dicen qué se considera terminado. Cada decisión de esta spec se mide contra ellos. Sam los pidió en el chat de la sesión «Rebrand Design» y cerró con «Ok, avanzamos»:

1. **Homogéneo.** «Que el sistema se vea homogéneo, que todo lo que cargamos y lo que estamos construyendo salga igual.» Lo que ya existe y lo que se construya después usan el mismo encabezado, los mismos paneles, las mismas tablas y los mismos espacios.
2. **Botones con lógica y con feedback.** «Que los botones tengan lógica, que tengan feedback… que si un guardado me tiene que indicar que está guardando, no me deje oprimirlo cinco veces.» Cada botón muestra que está trabajando y no acepta un segundo clic mientras tanto (SDD-0678, BTN-01 v1.3).
3. **Simétrico y fácil de usar.** «Que sea simétrico… fácil para el usuario final (UI/UX).» Las secciones se ven iguales y la persona que lo usa no tiene que aprender cada pantalla por separado.

## Estado (2026-11-20)

Spec propuesta. **Nada implementado.** Número asignado por el Director General (reserva `codex/sdd-reserve-0688`, `0bf583338`). Va **al final**, después de SDD-0686 (color) y SDD-0687 (cifras), sobre tokens ya estabilizados.

## 1. Problema

**Pedido de Sam, 2026-11-20, literal, en el chat de la sesión «Rebrand Design»:**

- «hay cosas que en nuestro ERP (en nuestro ERP Studio) no se ven tan bien; no está como simétrico en todas las secciones.»
- «Me interesa mucho el tipo de botones, qué hacen los botones y el tema de las reglas. La separación entre títulos, cómo se diferencian los títulos de los mensajes, lo guardado y la experiencia del usuario.»
- Sobre qué pantallas: «Tú tienes que revisar con calma, tómate el tiempo necesario; todas las vamos a cambiar.»

**Lo medido** en `app/studio/(app)/` (55 módulos, 96 páginas, 606 archivos TSX; **M**):

| Qué | Lo medido |
|---|---|
| Título de página | 91 `<h1>` a mano en 87 archivos: 7 tamaños (30 px en 60), 20 combinaciones de margen, 10 clases. Solo una página tiene un componente de encabezado, y es local (`calendario/page.tsx:83`) |
| Panel lateral | 117 `DrawerShell` con 13 anchos (de 480 a 760 px). Uno usa el ancho por defecto y 116 reciben un número libre (`drawer/DrawerShell.tsx:39`) |
| Pie del panel | 45 archivos usan `DrawerShell` sin `DrawerFooter` |
| Tablas | 73 `<table>` crudas en 50 archivos; `TableFrame` se usa 10 veces en 8 archivos |
| Tamaños de letra | 22 tamaños escritos en línea, de 9 a 34 px |
| Espacios | 1.506 rellenos y 1.762 separaciones con número suelto, frente a 354 y 712 con token |
| Esquinas | 245 radios con número suelto en 15 valores |
| Rastro al guardar | `useToast` en 132 archivos; `useRowHighlight` en 14 |
| Botones | 244 de 1.044 fuera del sistema; 20 con alto fijo menor a 32 px; 23 de Noticias Web con el estilo de la web pública; 11 sin `type` |

El detalle por módulo y la lista de archivos están en `docs/design/rebrand-erp/` (evaluación, mejoras adaptables y borrador).

## 2. Qué ya está decidido y esta spec solo adopta

No se inventan reglas donde ya hay política aprobada. Esta spec **las lleva al código**:

| Política aprobada | Qué exige | Estado hoy |
|---|---|---|
| **VIS-02 §3** | Once roles de texto (display, título de pantalla, de sección, de tarjeta, cuerpo, cuerpo compacto, label, eyebrow, caption, dato, feedback); un título principal por pantalla; encabezados en orden lógico | Los roles no existen como estilos con nombre: 22 tamaños sueltos |
| **TBL-01** («adopción pendiente») | Tabla semántica, orden que comunica dirección, vacío que distingue «sin datos» de «sin coincidencias», selección con cantidad, acciones por fila en posición fija | `TableFrame` en 8 archivos; `aria-sort` en 1 |
| **BTN-01 §2, §4, §5 y §7** | Una primaria por contexto, orden por contexto, estados obligatorios, 32 px mínimo, `type` declarado | 244 botones fuera del sistema |
| **BD-037 / SDD-0603** | Qué se oprime, qué avisa y qué solo se lee | Adoptado; quedan los pendientes listados en la SDD-0603 |
| **LOD-01** | Carga, espera y feedback | SDD-0678 trabaja «Guardando…»; no hay esqueletos ni `loading.tsx` |
| **ERR-01** | El error aparece cerca de su causa; no se depende de un toast que expira | Sin lugar fijo para el aviso del formulario |
| **FRM-01** | Obligatorio y opcional se comunican igual; cambios sin guardar se conservan o se advierten | Ayudantes de campo solo en un módulo (`tms/_components/TruckDrawer.tsx:187-311`); no hay aviso de cambios sin guardar |
| **AVS-01** | Avisos y confirmaciones (registro: «verificada») | Su texto canónico es la spec SDD-0165 (no hay `policies/avs-01.md`); la enmienda v1.1 va en su §17 (fase 1) |
| **CMP-01** | Toda pieza nueva entra como `proposed` y se promueve con evidencia | Aplica a cada pieza de §4 |

## 3. Reglas nuevas (cambian políticas; aprobadas por Sam el 2026-11-20, §11)

> **Salvedad · regla 4.** Sam aprobó las seis reglas de botones, pero no se le mostró que la 4 contradice `BRAND.md:360`. La regla 4 estuvo **pendiente de BRAND-CHECK**. **Cerrado el 2026-11-22:** Sam eligió la opción A dibujada («regla a») y la excepción consta en BD-077 (`BRAND-DECISIONS.md`). Las seis reglas están vigentes.

Tomadas de la guía de botones y de notificaciones de Carbon, verificadas en su código y en su documentación pública (ver `docs/design/rebrand-erp/evaluacion-carbon.md` §4). **No se instala ninguna librería.**

**Para BTN-01 (pasaría a v1.3; la v1.2 la tomó SDD-0686 para el color de `primary`):**

1. Etiqueta de **verbo + sustantivo** («Guardar cambios», «Crear embarque»), salvo los comunes («Guardar», «Cancelar», «Cerrar», «Eliminar»). El verbo sale siempre del vocabulario de BTN-01 §3. La regla no lo cambia: le agrega el objeto cuando sin él la acción queda ambigua. «Guardar» a secas sigue siendo válido en el pie de un formulario de un solo objeto (**I**: así se concilia con `btn-01.md:60`). Lo que Sam vio como «así no» fueron «OK» y «Aceptar».
2. **Máximo tres acciones visibles por grupo de botones** (encabezado, pie de panel, barra de herramientas); la cuarta va al menú de acciones. **No relaja la fila de tabla:** ahí sigue el máximo de dos acciones de bajo énfasis de BTN-01 §4 (`btn-01.md:92`).
3. **Un solo tamaño dentro de un grupo** de botones.
4. **Destructivo en tres énfasis** (relleno, contorno, texto) según el riesgo; nunca icono solo. **Vigente** desde el 2026-11-22: el BRAND-CHECK (abajo) se cerró con BD-077.
5. **Posición fija del icono** respecto del texto. Hoy va a la izquierda (`ActionButton.tsx:213-214`); se fija así.
6. **La etiqueta no se corta**: si no cabe, baja de línea.

> 🛑 **BRAND-CHECK · regla 4**
>
> - **Lo que se pide:** un botón destructivo en tres énfasis (relleno, contorno, texto).
> - **Regla que toca:** `BRAND.md:360` («6 variantes oficiales… No inventes») y la regla de `BRAND.md:11` de avisar antes de una variante nueva. Hoy existe un solo `danger`, con relleno.
> - **Estado: cerrado el 2026-11-22 (BD-077, «regla a»). Texto original:** Sam aprobó la regla viéndola dibujada («Reglas de botones: aprobadas las seis»), pero no se le mostró como excepción de marca.
> - **Cómo se cierra:** Sam confirma la excepción con sus palabras. Se lo pregunta el Director General. Si la confirma, se registra en `BRAND-DECISIONS.md`. Si no, la regla 4 se retira o se reduce a variantes que ya existen.
> - **Resultado:** cerrado con BD-077; la pieza de §4 y la parte de la fase 4 ya pueden implementarse. (Texto previo: en BTN-01 v1.3 se escribe como «pendiente de BRAND-CHECK», no como vigente. La pieza de §4 y su parte de la fase 4 no se implementan.)

**Para los mensajes (enmienda de AVS-01; no contradice ERR-01, que ya pide el error cerca de su causa):**

7. **Cuatro tipos con nombre:** en línea, toast, accionable y llamada.
8. **Persistencia escrita:** en línea, hasta cerrarla o resolver · toast, breve y con la información disponible en otro lado · accionable, se queda · llamada, no se cierra y no es para éxito ni error.
9. **Lugar fijo del aviso de formulario:** encima de la fila de botones del pie.

**Medidas (aprobadas por Sam, §11.2):**

10. **Tres anchos de panel lateral** en vez de 13: `sm` 520, `md` 640 y `lg` 760 px. Es la opción A que eligió Sam (§11.2). Hoy hay 520 en 19 paneles, 560 en 37, 640 en 12 y 720/760 en 8 (**M**, sobre `main` `2daee8546`). Se leyó la etiqueta `<DrawerShell …>` completa de los TSX de producción: 117 paneles, de los cuales 116 tienen `width` numérico. La primera versión de esta spec decía 560 en 36 y 720/760 en 7, porque contaba con una búsqueda por líneas que perdía las etiquetas largas. Corregido aquí.
11. **Un solo tamaño y un solo margen para el título de página.**

## 4. Piezas compartidas

Cada una entra por CMP-01 como `proposed`, con su ficha en `docs/governance/components/` y sus pruebas, y se promueve a `canonical` con al menos un consumidor verificado.

| Pieza | Qué resuelve | Base que ya existe |
|---|---|---|
| `EncabezadoPagina` | Eyebrow, título, subtítulo y acciones, con una medida | `.studio-display`, `.studio-eyebrow` |
| `DrawerShell` con `tamano` | De un número libre a `sm \| md \| lg` | `drawer/DrawerShell.tsx` |
| `DrawerFooter` obligatorio con orden | Secundario a la izquierda, principal a la derecha, destructivo aparte (BTN-01 §4) | `DrawerFooter` |
| Estilos de texto con nombre | Los once roles de VIS-02 §3 como clases de `studio.css` | `tokens.css` |
| `Titulo` y `Seccion` | Nivel de encabezado calculado por anidación | — |
| `Pila` | Separación solo con tokens `--s-*` | — |
| `Ficha` | Pares etiqueta y valor para lo que solo se lee | — |
| `Campo` | Etiqueta, ayuda, error y marca de obligatorio iguales (FRM-01) | Ayudantes en `tms/_components/TruckDrawer.tsx` (deuda anotada en `app/studio/CLAUDE.md`, «Deuda técnica conocida») |
| `TableFrame` extendido | Densidad, cifras a la derecha, encabezado fijo, orden anunciado | `ui/DataTable.tsx` |
| Variante destructiva en tres énfasis (BRAND-CHECK de la regla 4 cerrado el 2026-11-22: BD-077) | Regla 4 | `.studio-btn-danger` |

## 5. Fases

Una fase, una rama, una PR. **Las 55 pantallas no entran juntas.** Cada fase fija su allowlist archivo por archivo al abrirse y la añade aquí.

| Fase | Qué | Tamaño |
|---|---|---|
| **1** | **Reglas:** BTN-01 v1.3, política de mensajes, medidas (§3), con Sam. La regla 4 entró pendiente de BRAND-CHECK y quedó vigente el 2026-11-22 (BD-077) | S |
| **2** | **Estilos de texto con nombre** y `EncabezadoPagina`; se adopta en lo que se ve siempre y en tres módulos de muestra. Incluye las **tres vistas** (§11.5): Normal, Compacta y Súper compacta, montadas sobre esos estilos | M |
| **3** | **Paneles:** `tamano` y `DrawerFooter` obligatorio; migración de los 117 paneles por grupos | M-L |
| **4** | **Botones fuera del sistema:** Noticias Web (23), los 20 bajo 32 px y los 11 sin `type`. La variante destructiva en tres énfasis entra: el BRAND-CHECK de la regla 4 se cerró el 2026-11-22 (BD-077) | M |
| **5** | **Encabezados:** los 91 títulos, por grupos de módulos | L, varias PR |
| **6** | **Rastro de fila** (`useRowHighlight`) en todos los listados con acciones | M |
| **7** | **Tablas:** `TableFrame` extendido y adopción de TBL-01 por módulo | L, varias PR |
| **8** | **`Ficha`, `Campo` y `Pila`**, por módulo | L, varias PR |
| **9** | **Higiene con contrato:** radios, espacios y tamaños sueltos | M, continuo |
| **10** | **Portal · reglas 1 a 9 en el código** (§11.3, opción 2): botones y mensajes del Portal con las mismas reglas que el Studio. Las medidas (anchos, encabezado, escala de texto) **no** entran aquí: esperan al rediseño del Portal. Allowlist al abrirla | M |
| **11 a 18** | **Extras aprobados (§9, §11.4):** una fase por extra, en este orden (**I**): aviso de cambios sin guardar, esqueleto de carga, explicación del botón deshabilitado, barra de acciones por lote, páginas de error y «no encontrado», migas de pan, botón único de «Copiar» y paginación en servidor (TBL-01). Propuesta, fase aparte: cada una fija su allowlist al abrirse y va después de las piezas compartidas de §4 | S-M cada una |

**Portal en la fase 1 (I):** las reglas 1 a 9 se escriben en las políticas con alcance Studio y Portal. En la fase 1 es solo política, sin código; el código del Portal llega en la fase 10.

**Orden de los grupos de módulos** (el mismo en las fases 3, 5, 7 y 8):

1. Lo que se ve siempre: menú lateral, barra superior, inicio de sesión.
2. Operación diaria (**I**): `dashboard`, `embarques`, `tracking`, `clientes`, `cn`, `cobranzas`, `facturacion`, `crm`.
3. Los más inconsistentes por medición: `admin`, `marketing`, `academia`, `mailing`, `inspecciones`, `usuarios`, `bitacora`.
4. Dinero: `contabilidad`, `financiero-china`, `seniat`, `fiscal`, `cotizador`, `nomina`, `proveedores`, `tesoreria`, `gastos`.
5. El resto, en grupos de 5 a 8.

### Fase 1 · allowlist

- `docs/specs/0688-rebrand-simetria-pantallas/spec.md`, `docs/specs/README.md`
- `docs/governance/policies/btn-01.md`, el documento de AVS-01 (localizado: `docs/specs/0165-sistema-gobernanza-experiencia-erp-studio/spec.md`, §17), `docs/governance/README.md`, `docs/governance/generated/` y las fichas de `docs/governance/components/` que citan la versión de BTN-01 (`action-menu`, `confirm-dialog`, `segmented-control`)
- `app/studio/CLAUDE.md` (secciones «Estándar de botones» y «Drawers»), `docs/design/studio/_norte/BRAND-DECISIONS.md` (BD-077), `BRAND.md` (solo el puntero a BD-077 en la línea de botones)
- `.agents/handoffs/0688-rebrand-simetria-pantallas.md`

### Fase 2 · allowlist

Aprobada por el Director el 2026-11-23. Sin paneles, tablas, botones, Portal ni migraciones.

- **Base:** `app/studio/studio.css`, `app/studio/tokens.css`, `app/studio/layout.tsx` (script anti-FOUC), `app/studio/_components/appearance-prefs.ts`
- **Piezas nuevas:** `app/studio/_components/ui/EncabezadoPagina.tsx` (+ prueba), `docs/governance/components/encabezado-pagina.json` (CMP-01, `proposed`), `app/studio/_components/__tests__/estilos-texto-contract.test.ts`
- **Tres vistas:** `app/studio/(app)/_components/DensityToggle.tsx` (selector «Vista», con su prueba), `admin/_components/AppearanceSection.tsx` y `apariencia-predeterminada.test.ts`
- **Lo que se ve siempre:** el título del inicio de sesión (`app/studio/(auth)/login/LoginForm.tsx`). El menú lateral y la barra superior quedan sin migrar a los estilos nombrados: sus tamaños en píxeles (10 a 14) pasarían a seguir la vista y cambiarían la vista por defecto; eso lo decide Sam con los valores a la vista.
- **Muestras:** `calendario/page.tsx`, `tracking/page.tsx` y `dashboard/page.tsx`
- **Pruebas ajustadas por consecuencia, fuera de la allowlist aprobada** (la clase `.studio-densidad` ya no existe): `StudioSidebar-tooltip.test.tsx` y `claridad-controles-contract.test.ts`
- **Fuera de la allowlist aprobada, por consecuencia:** `docs/governance/generated/component-registry.json` (regenerado por `pnpm components:index`), `scripts/__tests__/component-registry.test.ts` y `.agents/plugins/plugins/erp-studio-governance/scripts/__tests__/policy-registry.test.mjs` (las cuentas pasan de 7 a 8 componentes), y una línea de `app/studio/CLAUDE.md` (vista en lugar de densidad `compact|spacious`)
- **Documentos:** esta spec y `.agents/handoffs/0688-rebrand-simetria-pantallas.md`

**Cómo quedó la vista (§11.5):** `data-density` vale `normal` (sin atributo; los valores de `:root`), `compact` (por defecto) o `ultra`. «Amplia» (`spacious`) se retira y lo guardado como `spacious` se lee como Normal. Los once tamaños de texto son variables `--t-*` en `tokens.css`, con los valores que Sam aprobó el 2026-11-23.

**Decisiones cerradas por Sam el 2026-11-23** (cita textual, que relayó el Director): «0688: la vista Compacta queda por defecto y apruebo los tamaños propuestos». Cubre cuatro puntos:
- **A · tamaños** de los once roles: los de `tokens.css` (Normal, Compacta y Súper compacta).
- **B · piso de 12 px**: eyebrow y caption a 12 px en las tres vistas.
- **C · «Normal» nueva**: 14 px y filas de 44 px, distinta de la «normal» anterior.
- **D · Súper compacta** comprime espacios y títulos, no el cuerpo; con **Compacta por defecto**.

## 6. Aceptación

Cada regla se vigila con un contrato que mide comportamiento o estructura, con piso y con mutante (`docs/engineering/project-rules.md`, «Contratos que miden el comportamiento»).

- **Encabezado:** toda `page.tsx` de módulo usa `EncabezadoPagina`; lista congelada de pendientes que solo baja. Un solo `<h1>` por pantalla.
- **Paneles:** ningún `DrawerShell` recibe `width` numérico; todo panel con formulario usa `DrawerFooter`. En el pie, el principal es el último en el orden del documento y el destructivo no es adyacente al principal.
- **Texto:** lista congelada de archivos con `fontSize` numérico en línea, que solo baja.
- **Botones:** ningún `<button>` declara alto menor a 32 px; todo `<button>` declara `type`; ningún archivo del Studio usa clases de la web pública para pintar un botón.
- **Rastro:** todo listado con acciones que mutan usa `useRowHighlight`.
- **Tablas:** las tablas adoptadas anuncian el orden (`aria-sort`) y distinguen «sin datos» de «sin coincidencias».
- **Sin regresión:** siguen pasando los contratos de SDD-0603, SDD-0628 y SDD-0678.
- Ningún texto visible cambia salvo las etiquetas de botón que la regla 1 obligue a completar; esas se listan en la PR, una por una, para aprobación.
- **Portal (fase 10):** los contratos de botones (alto mínimo, `type`, etiqueta con verbo del vocabulario, un tamaño por grupo, a lo sumo tres a la vista) y de mensajes (tipo con nombre, persistencia, aviso del formulario encima del pie) corren también sobre `app/portal/`, con su propia lista congelada que solo baja. Las medidas del Portal no se miden en esta fase.
- **Extras (fases 11 a 18):** cada uno trae su contrato con piso y mutante antes de cerrar su fase. Por ejemplo:
  - cerrar un panel con cambios pregunta antes de perderlos;
  - toda ruta del grupo 2 tiene `loading.tsx`;
  - un botón deshabilitado expone su motivo con `aria-describedby`;
  - la barra por lote solo aparece con selección y dice cuántas filas;
  - las páginas de error y «no encontrado» ofrecen cómo volver;
  - las migas de pan reflejan la ruta;
  - hay un solo componente de «Copiar»;
  - la lista paginada no carga más de una página (TBL-01).

  El criterio exacto se fija al abrir cada fase (**I**).

## 7. Gate VIS-01

| Punto | Clasificación |
|---|---|
| Presupuesto de énfasis | Cumple: se retiran primarios repetidos (Noticias Web) |
| Acción dominante | Cumple: una por contexto; se vigila en el pie de los paneles |
| Semántica de color | No cambia aquí: la fija SDD-0686 |
| Contraste | Hereda de los contratos existentes |
| Tokens | Sin colores nuevos. Tokens de medida para los tres anchos de panel y, si hace falta, de tiempo para la confirmación |
| Estados sin color | Cumple |
| Light/dark | Recorrido en pantalla pendiente por fase |
| Móvil | **No conformidad previa sin resolver** (SDD-0603: a 375 px el menú lateral ocupa casi toda la pantalla). Esta spec no la empeora; un panel `lg` se limita a `96vw` como hoy |
| Movimiento reducido | No aplica |

## 8. Verificación y publicación

- `/ui-check` por PR; `/ui-pro` en las pantallas del grupo 2 al cierre.
- Recorrido en la imagen de prueba por fase, en claro, oscuro y compacto, con datos tapados.
- `pnpm verify` con turno del Director; CI verde; revisión independiente que lanza el Director General.
- Fusionar y publicar piden cada uno su autorización.

## 9. Extras (los ocho aprobados por Sam el 2026-11-20, §11 punto 4)

Faltan hoy y mejoran la experiencia. Cada uno es una fase propia (fases 11 a 18 de §5): aviso de cambios sin guardar, esqueleto de carga y `loading.tsx`, explicación accesible del botón deshabilitado, páginas de error y de «no encontrado», migas de pan, botón único de «Copiar», barra de acciones por lote, paginación en servidor (TBL-01). Detalle en `docs/design/rebrand-erp/checklist-y-color.md` §3.

## 10. Lo que esta spec no cubre

Color (SDD-0686), formato de cifras (SDD-0687), las **medidas** en el Portal (anchos, encabezado y escala de texto esperan a su rediseño; las reglas 1 a 9 sí entran, en la fase 10, por la decisión de Sam en §11.3), la web pública, los siete archivos detenidos por la PR #318 (SDD-0603) y cualquier cambio de datos.

## 11. Pendientes de decisión (Sam)

1. ~~Reglas de botones 1 a 6 de §3.~~ **Aprobadas el 2026-11-20.** Sam vio las seis dibujadas, cada una con su «así no» y su «así sí», y respondió: «Reglas de botones: aprobadas las seis». Entran en BTN-01 v1.3.
   Las reglas 7 a 9 (mensajes) quedaron **aprobadas el 2026-11-20**. Sam vio dibujados los cuatro tipos (en línea, toast, accionable y llamada), cada uno con su persistencia, y el lugar fijo del aviso del formulario encima de la fila de botones del pie. Respondió: «Reglas de mensajes: aprobadas las tres». Se escriben como enmienda de AVS-01.
2. ~~Los tres anchos de panel (regla 10).~~ **Decidido el 2026-11-20: opción A, `sm` 520, `md` 640 y `lg` 760 px.** Sam comparó dos opciones dibujadas sobre una pantalla de 1.400 px:
   - **A** (520 · 640 · 760): no cambian 32 de los 116 paneles con ancho numérico y se achican unos 49, sobre todo los 37 que hoy miden 560 y pasan a 520.
   - **B** (560 · 640 · 720, la recomendada): no cambian 56 y se achica 1.

   Respondió: «Anchos de panel: opción A, 520, 640 y 760». **Cómo se aplica (M, conteo de `width={N}` en `<DrawerShell>`):**
   - Cada panel va al ancho más cercano (**I**).
   - Todo panel que se achica se revisa en pantalla. Si un campo, una tabla o el pie no caben en el ancho nuevo, sube al siguiente (520 → 640), nunca a un cuarto ancho (**I**: Sam solo eligió «opción A»; esto es cómo se aplica sin cortar contenido).
   - Esa revisión es parte de la aceptación de la fase que toque cada módulo (**I**).
3. ~~Si la simetría se extiende al Portal.~~ **Decidido el 2026-11-20, opción 2 de tres** (Sam: «la 2»):
   - **Entran ahora al Portal:** las reglas de botones (1 a 6) y las de mensajes (7 a 9). Son reglas de comportamiento, así que el cliente las ve igual que la oficina (**I**: el motivo es el de la propuesta que Sam eligió, no palabras suyas). Se hacen en la fase 10.
   - **Esperan al rediseño del Portal:** las medidas (anchos de panel, encabezado y escala de texto), para no rehacerlas cuando llegue el portal nuevo.
4. ~~Cuáles extras de §9 entran.~~ **Decidido el 2026-11-20: entran los ocho.** Sam marcó en una lista con casillas: «Aviso de cambios sin guardar, Esqueleto de carga, Explicación del botón deshabilitado, Barra de acciones por lote, Páginas de error y no encontrado, Migas de pan, Botón único de Copiar, Paginación en servidor». Cada uno va en su propia fase (fases 11 a 18 de §5). Que vayan después de las piezas compartidas (§4) y que la paginación siga TBL-01 es **I**, no palabras de Sam.
5. **Tres vistas para compactar el Studio (pedido de Sam del 2026-11-21).**
   - **El pedido:** «una opción de tres vistas de zoom, o más bien de compactar»: la original, «Compactar» y «Súper compactar». Sirve para que nadie oprima Control Menos en Chrome, «que lo hace ver mal». Sam quiere que la opción venga incorporada.
   - **La propuesta que vio dibujada:**
     - un selector «Vista» de tres opciones en la barra superior, que reemplaza el botón «Compacto»; también en Administración › Apariencia, donde «Amplio» sale;
     - por defecto, «Compacta», como hoy.
     - Las tres vistas:
       - **Normal:** texto de 14 px y filas de 44 px;
       - **Compacta:** la densidad actual, filas de 36 px;
       - **Súper compacta:** texto un 10 % más chico y filas de 32 px.
     - Piso en todas: texto de 12 px y nada que se oprima bajo 32 px (SDD-0603). El zoom del navegador no se bloquea. El color y el contraste no cambian.
   - **Opciones de construcción:**
     - bien hecha: medidas propias del Studio, montada sobre los estilos de texto con nombre de la fase 2;
     - rápida: `zoom` de CSS. Rompe el piso de 32 px y obliga a revisar arrastres y posiciones calculadas.
   - **Decisión de Sam del 2026-11-21: «Bien hecha, con la 0688».** Entra en la fase 2.
   - **Dónde se guarda la preferencia: decidido el 2026-11-21, «Por navegador».** Sam eligió esa opción sabiendo que la otra guardaba la última elección en el perfil de cada usuario. Se guarda en el navegador, como hoy el tema y la densidad, y no lleva migración. En el chat de la sesión «Rebrand Design», el mismo día, Sam respondió además «Navegador, luego perfil». La fase 2 la guarda en el navegador. Pasarla después al perfil de cada usuario es un paso aparte, con su migración y su OK nominal, que no entra en esta spec.

Con esto, todos los pendientes de decisión de esta spec quedan cerrados.

## 12. Límites

Las cifras son conteos de código; no se abrió ninguna pantalla. Un número suelto puede coincidir con el token y verse bien. El orden por «operación diaria» es inferencia: no se midió el uso real de cada módulo.

## 13. Corte local independiente: foco de Rutas (2026-11-28)

Base asignada `d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c`; task `task_79d60e57ce56`.
Allowlist exacta de este corte:
- `app/studio/(app)/admin/rutas/_components/CityPicker.tsx`
- `app/studio/(app)/admin/rutas/__tests__/city-picker-focus.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (esta adenda)
- `.agents/handoffs/task_79d60e57ce56.md`

Recuperar únicamente el foco del disparador de la instancia al escoger una ciudad existente, reutilizando el hunk de `df18bf5424`; conservar alta inline y cierres externos. No incluye el rebrand ni CityDrawer de calculadora. Aceptación: demostrar base roja y candidato verde con dos selectores controlados, Tab al siguiente control, clic externo sin robo de foco y una llamada por selección. A11Y-01: cumplimiento focal por comprobar; semántica BTN-01 y filtro BUS-01 conservados. No aplica cambio de permisos, persistencia, componentes nuevos ni catálogos. No equivale a cerrar la SDD completa.

### Recuperación focal de edición de Tracking sobre main · 2026-11-28

[Candidata local, contrato, diagnóstico y allowlist](tracking-edicion-desde-main.md). Base d26a2e787; sin cierre global del rebrand ni créditos F9.

Adendas del corte de Tracking:
- [Foco tras la relectura](tracking-foco-relectura.md): el error bloqueante de relectura recibe foco, el reintento conserva el borrador y el foco se lleva al grupo de lectura vigente al cambiar la key del editor.
- [Permiso efectivo](tracking-permiso-efectivo.md): la página usa una sola resolución de `moduleEditGate` para Datos, Plan y Grupo, y la capacidad `correct_shipment_measures` gobierna el botón de Carga y la ayuda del editor de Datos.
- [Inventario RBAC recuperado](rbac-inventario-recuperado.md): recupera solo el blob `487cd426c` de `lib/studio/rbac-actions-guard.test.ts` (89 a 90 archivos, 506 a 507 acciones) por la acción añadida `leerDatosEnvio`.

Entran también en este corte `.env.example` y `scripts/tests/tracking-evidence-dir.node.mjs`, según lo justifica el handoff `task_291efe3b7f37`.

## 14. Corte 9 desde main: piezas compartidas (2026-11-30)

Rescate de la cadena del rebrand (punta `5227e7bb2`, base `fc36b40c5`), traído sobre `main` `89f2694dc`. Las piezas entran por CMP-01 como `proposed` y **sin consumidores**: ninguna pantalla las adopta en este corte. Las adopciones (Tracking, Facturación, Clientes, Embarques, TMS, Academia, `loading.tsx` por módulo) van con el corte de cada módulo. No sustituye las adendas de la cadena; solo fija esta allowlist.

Allowlist exacta:
- **Piezas (§4, fases 8, 16 y 17):** `app/studio/_components/ui/{Ficha.tsx, Ficha.module.css, Campo.tsx, Pila.tsx, Migas.tsx, Migas.module.css, CopiarCodigo.tsx}` con sus pruebas `{Ficha, Campo, Pila, Migas, CopiarCodigo}.test.tsx`. `Campo.test.tsx` es nueva: la de la cadena vivía en TMS.
- **Botón deshabilitado explicado (fase 13):** `ActionButton.tsx` acepta `aria-describedby` y lo pasa al botón nativo; `SplitActionButton.tsx` marca su menú con `data-escape-owner="split-action"` (inerte hasta que llegue `DrawerShell`). Cada uno con su prueba.
- **Esqueleto de carga (fase 12):** `app/studio/(app)/_components/{EsqueletoOperacion.tsx, OperacionCargando.tsx, OperacionCargando.module.css, PresentacionCarga.tsx, PresentacionCarga.test.tsx}`. Sin montar en el layout ni en `loading.tsx`: `CargaVisible` queda oculto fuera de `PresentacionCarga`, así que el corte que lo adopte debe envolver `(app)/layout.tsx` en el mismo cambio.
- **Error y «no encontrado» (fase 15):** `app/studio/_components/EstadoNoDisponible.tsx`, `app/studio/error.tsx`, `app/studio/not-found.tsx` y `app/studio/(app)/not-found.tsx`: un `notFound()` del Studio muestra un estado propio con salida, sin datos del recurso.
- **Token:** `--panel-md: 640px` en `app/studio/tokens.css` (§3, regla 10); `--panel-sm` y `--panel-lg` llegan con los paneles.
- **Gobernanza:** fichas `docs/governance/components/{campo, copiar-codigo, ficha, migas, pila}.json`, `docs/governance/generated/component-registry.json` y `scripts/__tests__/component-registry.test.ts` (8 → 13 componentes).
- **Documentos:** esta adenda y `.agents/handoffs/sdd-0688-piezas-compartidas-desde-main.md`.

Quedan fuera, aunque la cadena los tocaba junto a estas piezas: la ruta comodín `(app)/[...rutaNoDisponible]` (haría pasar cualquier enlace roto en el contrato `dashboard-enlaces-existen`, que es de Dashboard y la cadena adaptó con un script de `scripts/qa/`), el envoltorio de `(app)/layout.tsx`, `studio.css` (`.studio-panel-medido` y Academia son de los paneles y de Academia), la clave `chrome.sidebar.open_menu` de `lib/i18n` (es del menú lateral) y la línea de ESLint de `(app)/error.tsx`. Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en las pruebas DOM; contraste y recorrido visual pendientes hasta la primera adopción.

## 15. Corte 10 desde main: menú lateral y barra superior (2026-11-30)

Rescate de la cadena del rebrand (punta `5227e7bb2`), traído sobre `8d9e834f7` (piezas compartidas). En estos archivos `main` no cambió desde `fc36b40c5`, así que se conserva todo lo de SDD-0709 (menú cerrado flotante) y SDD-0714 (Vista y Tema en el menú del usuario). Fase 2, «lo que se ve siempre».

Allowlist exacta:
- `app/studio/(app)/_components/{StudioSidebar.tsx, StudioSidebar.module.css, StudioTopbar.tsx, NotificationBell.tsx, mobile-navigation-dialog.ts}`: menú móvil como diálogo modal con foco recuperado (`useDialogA11y`), objetivos táctiles de 44 px (BTN-01), tira de ancho que no roba toques, traspaso síncrono menú → buscador, `type="button"` en la campana y en el buscador. `StudioSidebar` ignora el menú móvil si el entorno no tiene `matchMedia` (jsdom).
- `lib/i18n/{es-VE,zh-CN}/chrome.ts`: clave `chrome.sidebar.open_menu`.
- `app/studio/(app)/_components/__tests__/chrome-botones-type.test.tsx`: nueva; versión recortada al alcance (campana, controles del menú y botón del buscador). Los chips y recientes del buscador global dependen de `GlobalSearchModal`, que va con el corte del buscador.
- Esta adenda y `.agents/handoffs/sdd-0688-sidebar-topbar-desde-main.md`.

Quedan fuera: `DrawerShell`, `useDialogA11y` (ya en la base), `GlobalSearchModal`, `claridad-t5e-contract` (es de Migas), `scripts/chrome-botones-fixture.mjs` y `scripts/fixtures/chrome-botones.tsx` (banco manual que ninguna prueba usa), y `PortalSidebar`/`PortalTopbar`/`BackSidebar`. Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en las pruebas DOM; recorrido móvil real pendiente.

## 16. Corte 16 desde main: Marketing (Noticias Web), Agentes y Cotizador (2026-11-30)

Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre `8d9e834f7`. Solo UI: botones del sistema (`studio-btn-*`), `aria-busy`, tamaños táctiles, `type`, migas y ajuste de línea. Agentes no tiene cambios de la 0688 en la cadena. Los colores de `MarkdownLite`, `RouteIdeaPanel`, `StepIndicator` y `Step3Article` son de la 0686 fase 4 (#821) y las cifras del Cotizador (`fmtUsd`, `fmtNumeroPantalla`, `cifras-humanas.test.tsx`) de la 0687; quedan como en main.

Allowlist exacta (bajo `app/studio/(app)/`):
- `marketing/noticias-web/_components/{CategoryDetector, KeywordPanel, ManualPromptModal, NoticiasWebClient, PublishModal, Step0Brief, Step1Headlines, Step2Outlines, Step3Article, StepIndicator}.tsx`
- `marketing/noticias-web/_components/{NoticiasActions, Step3Article}.css`
- `marketing/noticias-web/publicadas/_components/EditarNoticiaForm.tsx`
- `cotizador/[code]/page.tsx` (solo `Migas` y `overflowWrap`)
- Esta adenda y `.agents/handoffs/sdd-0688-marketing-agentes-cotizador-desde-main.md`.

Aceptación: CI verde en la cabeza de la PR. A11Y-01: foco visible y piso táctil de 44 px en `NoticiasActions.css`; recorrido visual pendiente.

## 17. Corte 11 desde main: base de paneles (2026-11-30)

Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre el corte 9 (`8d9e834f7`) más #817 (`27d762aea`). Primer grupo de la fase 3: `tamano` y `DrawerFooter` en Administración y Rutas. Donde #817 o #815 ya reimplementaron algo, manda su versión.

Allowlist exacta:
- **Piezas compartidas:** `app/studio/_components/ui/drawer/DrawerShell.tsx` (`DrawerFooter` acepta `primaryAction`, `destructiveAction` y `className`; el pie con `formId` no cambia; se conservan `tamano` e `initialFocusRef` de #817) y `useDialogA11y.ts` (exporta `isTopmostDialog`; cede Escape solo al menú `data-escape-owner="split-action"` enfocado). Pruebas: `useDialogA11y.test.tsx`, `__tests__/footer-composicion.test.tsx` y `__tests__/qa-conjunto-escape.test.tsx`.
- **Administración:** `app/studio/(app)/admin/_components/{BankAccountDrawer.tsx, CalendarEventDrawer.tsx, CalendarEventDrawer.module.css, OfficeDrawer.tsx, WebhookDrawer.tsx}`, `calculator/{BulkPriceDrawer.tsx, CityDrawer.tsx, TariffDrawer.tsx}` y `admin/agentes/_components/InstallSkillDrawer.tsx`. Pruebas: `__tests__/paneles-f3.test.tsx` con su fixture `scripts/fixtures/{admin-paneles.tsx, admin-paneles-datos.ts}` y `calculator/__tests__/CityDrawer.test.tsx` (foco al confirmar la eliminación, de la punta).
- **Rutas:** `app/studio/(app)/admin/rutas/_components/{CityDrawer.tsx, CityPicker.tsx, RouteDrawer.tsx, RouteDrawer.module.css}`. `CityPicker` conserva el foco de #815 y su prueba `city-picker-focus.test.tsx`; solo añade la ciudad completa en las opciones.
- **Academia:** `app/studio/(app)/academia/_components/CourseEditorDrawer.tsx` (vigencia de carga y foco de respaldo, `019d9fdcb` y `57bfd3374`) con la prueba nueva `__tests__/course-editor-vigencia.test.tsx`.
- **Documentos:** esta adenda y `.agents/handoffs/sdd-0688-paneles-base-desde-main.md`.

Quedan fuera: `AdminNav.tsx`, `admin/layout.tsx` y `AdminFrame.module.css` (SDD-0708); `CompanySection.tsx`, `ExchangeRatesSection.tsx`, `NumericInput.tsx`, `agent-types.ts` y `company-types.ts` (SDD-0687); la cesión de Escape a `shipping-mark` en `useDialogA11y` (su consumidor es Clientes, corte 12); los bancos de navegador `scripts/academia-paneles-*`, handoffs, evidencias y PNG de la cadena. Cambio de comportamiento a revisar: siete paneles pasan a despachar el envío a mano (`preventDefault` + `startTransition`, con el submitter) para que React no borre el borrador ante un error; los tres del calculador ya lo hacían y solo suman el submitter. Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en las pruebas DOM; recorrido visual en claro y oscuro pendiente.

## 18. Corte 12 desde main: Clientes (2026-11-30)

Rescate de la cadena del rebrand (punta `5227e7bb2`, base `fc36b40c5`), sobre la base de las piezas compartidas (corte 9) y de `DrawerShell` con `tamano` (#817). Solo presentación: no cambia consultas, acciones de servidor, permisos ni qué campos se muestran. Main no tocó `clientes/` después de `fc36b40c5`, así que 0669 (pestañas), 0712 (fusión manual) y 0715 (asignar cliente en el panel) se conservan intactas.

Allowlist exacta, bajo `app/studio/(app)/clientes/`:
- **Listado (fases 5 y 6, TBL-01):** `_components/ClientsClient.tsx` usa `EncabezadoPagina`, `TableFrame` con tabla semántica, orden anunciado (`aria-sort`) y rastro de fila con `useRowHighlight`; `_components/clientes-tabla.css`.
- **Paneles (fase 3):** `ClientDetailPanel.tsx` (`tamano="lg"`), `FusionPanel.tsx` (`tamano="md"`) y `ClientDrawer.tsx` (`tamano="sm"`) con reflujo en `_components/clientes-paneles.css`.
- **Ficha (fase 8):** `ClientDetailContent.tsx` (+ `.module.css`) añade `CopiarCodigo` al Shipping Mark y deja que las acciones de Configuración continúen en varias líneas; `ClientAccountHeader.tsx` (+ `.module.css`) adapta las tarjetas al ancho; `ShippingMarkChip.tsx` devuelve el foco al cancelar la edición (el Escape del chip queda como en main hasta el corte de base de paneles, `useDialogA11y`).
- **Pruebas:** `ClientsClient.test.tsx` (TBL-01), `ClientsClient.adjuntos.test.tsx` y `ClientsClient.contador.test.tsx` (mock de `usePathname`).

Quedan fuera: los `loading.tsx` de Clientes (necesitan `PresentacionCarga` en `(app)/layout.tsx`, otro corte); el pie de `ClientDrawer.tsx` (`DrawerFooter` con `destructiveAction`/`primaryAction`/`className`), el aviso de alta con advertencia, el foco de apertura y el rastro con filtros, que dependen de la base de paneles; `FusionPanel` sin `className` en el pie; y las cifras de la 0687 en el estado de cuenta (`page.tsx` y sus pruebas, `ClientAccountHeader.test.tsx`), que conservan el formato de main.

## 19. Corte 13 desde main: Proveedores, CRM, Dashboard y Club (2026-11-30)

Rescate de la cadena del rebrand (punta `5227e7bb2`, base `fc36b40c5`), sobre `8d9e834f7` (piezas compartidas, #822) más `27d762aea` (`DrawerShell` con `tamano`, #817). Solo UI de las fases 3, 5 y 6 (paneles, encabezados, rastro de fila). Sin cambios de consultas, acciones de servidor, permisos ni cálculos.

Allowlist exacta (`app/studio/(app)/`):
- **proveedores/_components:** `OrderSignalDrawer`, `ServiceRequestDrawer`, `SupplierClaimDrawer` (`tamano="sm"`, formulario con `PanelesProveedor.module.css`, rejilla que baja de línea), `PackingListDrawer` (`tamano="lg"`, tabla con región desplazable y roles de tabla), `PanelesProveedor.module.css` (nuevo). Solo el `tamano` en `SupplierDrawer` (más clase y rejilla), `ProviderLinkDrawer` y `ScorecardTab`.
- **crm/_components:** `CrmPestanas` (usa `EncabezadoPagina`), `LeadDrawer`, `TarjetaFichaDrawer`, `ConvertLeadDrawer` (bloqueo inmediato, error visible si la acción rechaza, sin `autoFocus`), `PanelesFase3.module.css` (nuevo), pruebas `ConvertLeadDrawer.test.tsx` y `paneles-fase3.test.tsx`.
- **dashboard/_components:** `DashboardEditorDrawer`.
- **club/_components:** `ClubClient`, `ClubEventDrawer`, `EventRegistrationDrawer`, `EventsView` (rastro de fila: `tab` y `highlight` en la URL) con `ClubClient.rastro.test.tsx` y `Eventos.rastro.test.tsx`.

Quedan como en `main`: `proveedores/actions.ts` y el protocolo de guardado incierto de `SupplierDrawer` (con sus pruebas `borrador` y `transporte`, que dependen de `actions.ts`); `DrawerFooter` con `primaryAction` en `ProviderLinkDrawer` y `ScorecardTab` (esa prop no existe en esta base); las cifras de la 0687 en `DireccionTab`, `KommoBoardView`, `KommoClient` y sus pruebas `annual-billing`; `crm/loading.tsx` y `dashboard/loading.tsx` (el layout aún no envuelve `PresentacionCarga`); `dashboard-enlaces-existen.test.ts`. Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en pruebas DOM; recorrido visual pendiente.

## 20. Corte de Operación desde main: Embarques, CN, Cola QR y Despacho (2026-11-30)

Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre el corte 11 (`095d65206`). Entre `fc36b40c5` y la base, `main` no tocó ningún archivo de estos cuatro módulos (#811-#813 de la SDD-0713 viven en `app/studio/practica/` y `lib/studio/practica/`), así que no hay conciliación con el modo de práctica. Solo presentación: ni consultas, ni `actions.ts`, ni permisos, ni cifras.

Allowlist exacta:
- **Embarques:** `app/studio/(app)/embarques/_components/{EmbarquesClient.tsx, ShipmentDetailDrawer.tsx, AsistenteBorrado.tsx, embarques-grupos.css}`: `EncabezadoPagina`, «Copiar contenedor» (`CopiarCodigo`), grupos por cliente como `<table>` nativa en `TableFrame` con `aria-expanded`/`aria-controls`, reflujo móvil de la cabecera del contenedor, paneles con `tamano="sm"` y pie con `DrawerFooter`. Pruebas: `__tests__/EmbarquesClient.{abrir, adjuntos, contenedores, peso, cajas-monto, facturar}.test.tsx` (solo la estructura de tabla; los montos siguen con el formato de `main`) y las nuevas `EmbarquesClient.{copia-contenedor, grupos-semantica}.test.tsx`.
- **CN:** `app/studio/(app)/cn/_components/{EncabezadoCn.tsx, NewReceiptDrawer.tsx, RateSnapshotDrawer.tsx, cn-paneles.css}`: encabezado con `EncabezadoPagina`, recepción con `tamano="md"`, `DrawerFooter` y reflujo por contenedor, y el cierre bloqueado mientras el registro está en curso; tarifa con `tamano="sm"`. Pruebas: `NewReceiptDrawer.test.tsx` (mock de `DrawerFooter`) y la nueva `NewReceiptDrawer.cierre.test.tsx`.
- **Cola QR:** `app/studio/(app)/cola-qr/_components/{QrQueueTable.tsx, QrQueueClient.tsx}`: nombres accesibles de casillas y filtros, casilla «todas» en estado mixto, estado de la selección en `role="status"`, barra que envuelve y foco al limpiar.
- **Despacho:** `app/studio/(app)/despacho/page.tsx` y `_components/CreateOdDrawer.tsx` (enlaces internos con `Link`), `_components/DispatchQueueTable.tsx` (nombres accesibles de casilla y cantidad).
- **Documentos:** esta adenda y `.agents/handoffs/sdd-0688-operacion-desde-main.md`.

Quedan fuera, para un corte con revisión previa porque cambian sobre qué filas corre una acción o el envío: la selección por lote acotada a lo visible y el resultado que sobrevive al filtro en `AlmacenCnClient.tsx` (`BulkBar`), en `QrQueueClient.tsx` (alcance por filtros, cierre del panel) y en `DispatchClient.tsx`/`CreateOdDrawer.tsx` (la acción sube al cliente, valida el payload contra la selección y recorta las cajas a `boxes_total`), con sus pruebas `AlmacenCnClient.test.ts`, `__tests__/AlmacenCnClient.seleccion.test.tsx`, `__tests__/seleccion-lote.test.tsx` y `__tests__/DispatchClient.seleccion.test.tsx`; la guarda de reentrada de `createWithPostAction` en la recepción. Fuera por SDD-0687: `WarehouseKpis.tsx`, los montos `1.234,56` de `EmbarquesClient.encabezado-cliente`, `RateSnapshotDrawer.test`, `ReceiptRateCell.test` y `facturar-exc0674-action.test.ts`. Fuera por esperar a `PresentacionCarga`: los `loading.tsx` de Embarques y CN. Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en las pruebas DOM; recorrido visual en claro y oscuro pendiente.

## 21. Corte de Nómina, TMS y Calendario (2026-11-30)

Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre la base de paneles (`095d65206`, #828). Solo presentación de la 0688: encabezados con `EncabezadoPagina`, `Campo` en los formularios de TMS, `tamano` en los paneles de Nómina, pie compuesto del acta de amonestación y radios con token en Calendario. Ningún cambio en cálculos, parseo o formato de cifras, reglas de nómina, consultas, acciones de servidor, permisos ni en los campos que se muestran de un empleado.

Allowlist exacta:
- **Nómina:** `app/studio/(app)/nomina/page.tsx` (encabezado) y `_components/{AmonestacionDrawer, AsistenciaDrawer, CuotaPrestamoDrawer, EditarEmpleadoDrawer, EmpleadoDrawer, EnviarComunicacionDrawer, FeriadoDrawer, GenerarCorteDrawer, GenerarFiniquitoDrawer, GenerarInvitacionDrawer, PagoPrestadorDrawer, PrestadorDrawer, PrestamoDrawer, PuestoDrawer, ReglasDrawer, RevisarSolicitudDrawer}.tsx` (`width` pasa a `tamano`; el pie del acta usa `DrawerFooter`; el pie de éxito de `EmpleadoDrawer` es `<footer>`), con la prueba `_components/__tests__/paneles-tamanos-pies.test.tsx` y el fixture ficticio `scripts/fixtures/nomina-paneles-datos.ts`.
- **TMS:** `app/studio/(app)/tms/page.tsx` (encabezado) y `_components/{DriverDrawer, RouteDrawer, TruckDrawer}.tsx` (`Campo`, grupo accesible de paradas, `submitKeepingDraft`), con `__tests__/Campo.tms.test.tsx` y `__tests__/TruckDrawer.campos.test.tsx`.
- **Calendario:** `_components/{AgendaView, CalendarClient, CalendarLegend, EventChip, MonthView, UpcomingHolidaysCard}.tsx` (radios con `--r-lg` y `--r-xs`).
- **Encabezados:** `app/studio/_components/ui/nomina-tms-encabezados.test.tsx` y `scripts/fixtures/nomina-tms-encabezados-source.ts`.

Quedan fuera: de la 0687, `type="number"` a texto decimal, ayuda decimal y `max` en `form-bits.tsx`, `ReglasDrawer`, `AsistenciaDrawer`, `CuotaPrestamoDrawer`, `EmpleadoDrawer`, `PagoPrestadorDrawer`, `PrestadorDrawer`, `PrestamoDrawer` y `RevisarSolicitudDrawer`, `actions.ts` y las pruebas que solo cambian expectativas de cifras (`entrada-humana*`, `ReglasDrawer.test`, `PrestamoDrawer.foco`, `conservar-lo-escrito`); de la fase 11, `useNominaDraftGuard`, su uso en `FeriadoDrawer` y `PuestoDrawer` y `borradores-piloto.test.tsx` (cambian cuándo se descarta un formulario: corte propio); `loading.tsx`, handoffs, evidencia y bancos de navegador.

## 22. Aviso de cambios sin guardar, piloto en Nómina (2026-11-30)

Rescate del piloto de la fase 11 (cadena `5227e7bb2`, commit `59c16c0ba`) que el corte de Nómina (§21) dejó fuera. Es el primero de los extras aprobados por Sam el 2026-11-20 (§9 y §11.4). Si el panel de Feriado o de Puesto tiene cambios sin guardar y la persona intenta cerrarlo (X, Cancelar, Escape o clic en el fondo), aparece una confirmación con «Seguir editando» (foco inicial) y «Descartar cambios»; sin cambios, cierra como hoy. Un guardado con éxito cierra sin preguntar, y mientras se guarda el cierre sigue bloqueado como antes. Se reutiliza `ConfirmDialog`; `DrawerShell` y `useDialogA11y` no se tocan: la confirmación es la capa modal superior (`isTopmostDialog`), así que Escape la cierra a ella y no al panel, y el foco vuelve al control que pidió el cierre.

Allowlist exacta:
- `app/studio/(app)/nomina/_components/useNominaDraftGuard.tsx` (hook local de Nómina; no entra al registro CMP-01, así que no hay que correr `pnpm components:index`).
- `app/studio/(app)/nomina/_components/FeriadoDrawer.tsx` y `PuestoDrawer.tsx` (solo el cableado del hook).
- `app/studio/(app)/nomina/_components/borradores-piloto.test.tsx`.
- Esta spec y `.agents/handoffs/sdd-0688-aviso-sin-guardar-desde-main.md`.

No cambia qué se guarda, las acciones de servidor, la validación ni los campos. Límite: solo intercepta cierres que pasan por el `onClose` del panel; no cubre atrás del navegador, recarga ni cambio de ruta. Los demás paneles de Nómina y el de proveedor (`c6da60c02`) quedan fuera.

## 23. Tracking, presentación restante (2026-11-30)

Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre `main` `c985dabc7`, después de #816. Solo presentación de las fases 8, 13, 16 y 17: la lógica de Tracking (edición explícita, lector con permiso efectivo, foco de relectura, privacidad CN) queda como la dejó #816. Ningún campo que hoy se oculta pasa a verse, ni a `title`, `aria-*`, `data-*` o portapapeles: `Ficha` recibe los mismos pares ya filtrados y «Copiar» solo copia el código del envío, que ya se ve.

Allowlist exacta, bajo `app/studio/(app)/tracking/[id]/`:
- **Ficha (fase 8):** `_components/{ShipmentDataPanel, ShipmentPlanPanel}.tsx` cambian la lectura local por `Ficha`; `_components/ShipmentEditing.module.css` pierde `.reading`.
- **Ejemplos dentro de campos (fase 8):** `_components/ShipmentExamples.module.css` (nuevo) y su clase en los campos de `ShipmentDataPanel`, `ShipmentPlanPanel`, `ChangeDestinationModal`, `FooterActions`, `ReassignClientPanel`, `StateActionsPanel` y `CargaDelEmbarque`. Cambian siete textos de ejemplo (`placeholder`) por otros cortos y genéricos; ninguno es etiqueta ni dato.
- **Botón deshabilitado explicado (fase 13):** razones visibles con `aria-describedby` en `CargaDelEmbarque` (corregir y partir), `FooterActions` (cancelar y eliminar), `ReassignClientPanel` (pasar) y la clase de la razón de Guardar en `ShipmentDataPanel`; `Aviso` con `id` para asociarlo. `FooterActions` enfoca el motivo con `initialFocusRef` en vez de `autoFocus`.
- **Reflujo:** `_components/CargaDelEmbarque.module.css` (nuevo) en los modales de carga.
- **Migas y Copiar (fases 16 y 17):** `_components/ShipmentHeader.tsx` usa `Migas` y `CopiarCodigo`.
- **Pruebas:** nuevas `__tests__/{ficha-consumidores, shipment-form-states, tracking-labels, tracking-encabezados-render, carga-razones, tracking-razones-resto, footer-retorno-foco}.test.tsx` (de la cadena; `puedeCorregir` del panel pasa a `puedeCorregirMedidas` y el registro ficticio sale de `scripts/fixtures/tracking-edicion-registro.ts`, ya en `main`) y el bloque de medidas en contenedor de `shipment-data-panel-cifras.test.tsx`.
- **Documentos:** esta adenda y `.agents/handoffs/sdd-0688-tracking-residuo-desde-main.md`.

Quedan fuera por ser lógica, y mandan los de `main`: el retiro de `AccessReadingBoundary` y del foco al error de relectura; el cambio de nombre `puedeCorregirMedidas` → `puedeCorregir` y el orden de imports de `page.tsx`; `cliente-identidad.ts` con «Sin cliente asignado» y «Nombre no registrado» y el nuevo texto de ayuda de identidad; en `ReassignClientPanel`, la guarda de solicitudes concurrentes, el reinicio del motivo, el botón «Revisar el cliente» y el manejo de la escritura que llega tarde. Con ellos, las pruebas `reasignar-orden`, `tracking-permiso-efectivo`, los cambios de `ocultar-nombres-cn`, `datos-reservados-actions`, `datos-lectura-actions`, `shipment-edicion-explicita`, `permiso-ficha-page` y el bloque de identidad de `shipment-data-panel-cifras`. Fuera por SDD-0687: `fmtNumeroPantalla` en `CargaDelEmbarque`. Fuera por esperar a `PresentacionCarga`: los tres `loading.tsx`. Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en pruebas DOM; recorrido visual en claro y oscuro pendiente.

## 24. Barra de acciones por lote: CN, Cola QR y Despacho (2026-11-30)

Fase 14 (§9, §11.4). Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre `main` `c985dabc7`, con lo que el corte de Operación (§20) dejó fuera. Regla única: **la acción por lote corre solo sobre las filas marcadas que la tabla muestra ahora**, y la barra cuenta solo esas. La selección efectiva es siempre la intersección «marcadas ∩ filas recibidas del servidor»: nunca suma filas, solo puede quitarlas. Sin cambios en `actions.ts`, consultas, permisos, cifras ni migraciones.

Comportamiento, antes → después:
- **CN (`BulkBar`).** Antes, un refresco con los mismos filtros (por ejemplo, otra persona consolida WR-A y sale de «En almacén») dejaba WR-A marcada aunque ya no se viera: la barra decía «2 seleccionadas» y «Marcar pagados» enviaba `[A, B]`. Ahora la barra dice «1 seleccionadas», el aviso de confirmación nombra solo WR-B y la acción recibe `["B"]`. Cambiar un filtro sigue vaciando la selección (alcance = query). Un lote en curso conserva sus ids y muestra «Procesando… WR-A»; su resultado (éxito o error, con los códigos enviados) sobrevive al cambio de filtro y no borra una selección nueva. Las cinco acciones, «Congelar tarifas pendientes» y «Eliminar…» quedan deshabilitadas mientras hay un envío (`useTransition`, mismo patrón que `ActionButton`) y con guarda de reentrada.
- **Cola QR.** Antes, marcar A y cambiar almacén o prioridad no limpiaba: con solo B a la vista, «Asignar impresora» abría el panel con A. Ahora cambiar pestaña, almacén o prioridad limpia y cierra el panel; un refresco que retira A o la saca de «pendiente» la quita también del panel abierto («1 orden a procesar»). El envío sigue con `useActionState` y el pie de `DrawerShell` deshabilitado en curso.
- **Despacho.** Antes, el panel ya recibía solo los paquetes visibles, pero la barra contaba también los ocultos y la cantidad tecleada podía superar `boxes_total` (el servidor la recortaba). Ahora la cuenta es la visible, la cantidad se acota en pantalla a `1..boxes_total` (igual que ya hace el servidor; `createDispatchOrderAction` y `validateCreateDispatchOrderInput` no cambian) y los paquetes con `boxes_total = 0` no se pueden marcar. `useActionState` sube a `DispatchClient` para que el resultado sobreviva al cierre del panel; antes de llamar a la acción de servidor, el cliente compara el payload del formulario con la selección vigente y, si difiere, no la llama («La selección cambió…»). Es un control adicional, no reemplaza ninguno del servidor.

Allowlist exacta:
- `app/studio/(app)/cn/_components/AlmacenCnClient.tsx` (con guarda si falta `ResizeObserver`), `AlmacenCnClient.test.ts`, `__tests__/AlmacenCnClient.seleccion.test.tsx` (nueva).
- `app/studio/(app)/cola-qr/_components/{QrQueueClient.tsx, BatchPrintDrawer.tsx}`, `__tests__/seleccion-lote.test.tsx` (nueva, con un caso añadido de doble envío).
- `app/studio/(app)/despacho/_components/{DispatchClient.tsx, CreateOdDrawer.tsx}`, `__tests__/DispatchClient.seleccion.test.tsx` (nueva).
- `lib/i18n/es-VE/warehouse.ts` y `lib/i18n/zh-CN/warehouse.ts` (textos de la barra por lote, corrección `b0fbc52bc`).
- Esta adenda y `.agents/handoffs/sdd-0688-barra-lote-desde-main.md`.

Correcciones de la revisión (`b0fbc52bc`):
- Despacho muestra solo el resultado del envío actual (clave de envío).
- CN tiene botón «Cerrar aviso» y el aviso se borra al empezar otra selección, nunca por tiempo.
- Cola QR: la acción de imprimir se movió del panel a `QrQueueClient`; mientras imprime no se recorta la selección ni se cierra el panel.
- Despacho: si falla la lectura de la selección, el aviso dice que no se envió nada.

Quedan fuera: la guarda de reentrada de `createWithPostAction` en `NewReceiptDrawer.tsx` (es la recepción, no el lote); `WarehouseKpis.tsx`, `RateSnapshotDrawer.test.tsx` y `ReceiptRateCell.test.tsx` (SDD-0687); `cn/loading.tsx` (espera `PresentacionCarga`) y el cambio de `cn-paneles.css` (solo une dos líneas). Carril: revisión previa (cambia sobre qué filas corren escrituras de Operación). Aceptación: CI verde en la cabeza de la PR y revisión independiente.

## 25. Fase 10 · Portal, botones y mensajes (2026-11-30)

Sobre `main` `c985dabc7`. Solo reglas 1 a 9 (§11.3, opción 2); las medidas del Portal no entran. De la cadena (`fc36b40c5..5227e7bb2`) se rescata `49c5f6c19` (Copiar código y Marcar lección), sin el BOM y sin cambiar los errores que ya devuelve la acción de la lección; `94420370e` (foco del cajón móvil) no es de botones ni mensajes y queda fuera. Ninguna acción de servidor, validación, monto, sesión, ruta ni permiso cambia; en Reportar pago solo se agrega una prueba.

**Inventario medido** (125 TSX de producto, 132 `<button>` en 46 archivos): `<button>` sin `type`, 0 (el único hallazgo era un `<button` dentro de un comentario de `PrintButton.tsx`); envíos que se deshabilitan sin `aria-busy`, 4 (Quitar foto, Quitar empresa, Cancelar solicitud, Borrar proveedor); doble clic sin candado o sin aviso de espera, 2 (Copiar código, Marcar lección); aviso de formulario fuera de su lugar (regla 9), 6 (empresa, cotización, avanzar estimado, eliminar dirección, quitar empresa, cancelar solicitud); «OK» o «Aceptar», 0. Reportar pago y Cancelar reporte ya cumplían.

Allowlist exacta:
- **Perfil:** `app/portal/(app)/perfil/{AvatarEditor, BillingIdentityCard, CopyCodeButton, DataChangeEditor, PortalAddresses}.tsx` y `perfil/empresa/BillingIdentityForm.tsx`.
- **Inicio y otras:** `app/portal/_components/{PortalPushOptIn, AdvanceToCotizacionButton, PortalFieldError}.tsx` (este último, solo el comentario), `app/portal/(app)/cotizaciones/CotizacionRequestForm.tsx`, `app/portal/(app)/proveedores/SuppliersClient.tsx` (`aria-busy`) y `app/portal/(app)/academia/_components/MarkLessonButton.tsx`.
- **Pruebas:** `app/portal/__tests__/botones-portal-contract.test.ts` (todo `<button>` con `type`, envío deshabilitado con `aria-busy`, sin «OK» ni «Aceptar» y aviso encima del pie; piso de 40 archivos y 120 botones, nueve mutantes) y `app/portal/botones-doble-clic-0688.test.tsx` (doble clic en Perfil, Academia y Reportar pago).
- Esta adenda y `.agents/handoffs/sdd-0688-fase10-portal-desde-main.md`.

**Textos que cambian (para Sam):**

| Pantalla | Antes | Después | Motivo |
|---|---|---|---|
| Perfil › Direcciones | «+ Agregar» | «+ Agregar dirección» | Regla 1 |
| Inicio y Soporte › notificaciones activas | «Desactivar» | «Desactivar notificaciones» | Regla 1, par de «Activar notificaciones» |
| Perfil › Quitar foto (mientras trabaja) | «Sí, quitar» | «Quitando…» | BTN-01 §5 |
| Perfil › Copiar código (mientras copia; sin portapapeles) | — | «Copiando…»; «No pudimos copiar el código. Selecciona el código y usa Ctrl+C o la opción Copiar de tu dispositivo.» y el campo «Código para copiar manualmente» | Rescate de `49c5f6c19` |
| Academia › lección (corte de red) | pantalla de error | «No pudimos guardar el cambio de esta lección. Intenta de nuevo.» | Rescate de `49c5f6c19` |

**Pendiente (no entra en esta PR):**
- Regla 1: «Borrar» y «Sí, borrar» de Proveedores no son del vocabulario (§3 dice «Eliminar»); «Nuevo caso» (Reclamos), «Reintentar» (`error.tsx`), «Comparar» (selector de vista) y «Volver» (Perfil). Cambiar el verbo lo decide Sam.
- Regla 2: la fila de dirección muestra tres acciones (Editar, Predeterminar, Eliminar). Hace falta decidir la pieza para la fila.
- Regla 5: unas doce acciones llevan la flecha o el visto después del texto (Registrar compra, Pedir cotización, Guardar dirección, etc.). Moverlas cambia la vista: va con el rediseño o con OK de Sam.
- Regla 6: `truncate` o `whitespace-nowrap` en botones del menú lateral, la barra superior, el menú de cuenta, el selector de vista, `BloqueProveedor` y «Predeterminar». Son del cromo del Portal (medidas).
- Reglas 7 y 8: los avisos de Copiado de Etiquetas, Referidos y la calculadora son toasts con la información a la vista; no se midió su duración.

Aceptación: CI verde en la cabeza de la PR. A11Y-01: cumplimiento focal en pruebas DOM; recorrido visual en claro y oscuro pendiente.

### Etiquetas de la compra · PR #884

Resuelve en Etiquetas el verbo y la agrupación pendientes. En escritorio, el encabezado muestra «Más acciones», «Copiar código» e «Imprimir etiquetas» de izquierda a derecha. En móvil conserva «Imprimir etiquetas», «Copiar código» y «Más acciones» de arriba abajo. El DOM y Tab siguen el orden visible de cada presentación, con el chevrón a la izquierda de «Más acciones».

El desplegable de la variante con documento confirmado contiene «Descargar Packing List + Factura (PDF)» y «Descargar etiquetas (PDF)». Ambos conservan su superficie, nombre y revisión. La variante clásica conserva impresión y copia. Se mantienen los controles de acceso, las guardas, las acciones, los endpoints y el contenido de los PDF.

Allowlist exacta de la PR:

- `app/portal/(app)/compras/[code]/etiquetas/LabelsClient.tsx`
- `app/portal/(app)/compras/[code]/etiquetas/LabelsClient.test.tsx`
- `.agents/handoffs/task_335cfb9e168b.md`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (§25)

Aceptación focal: probar jerarquía, orden DOM y Tab, Esc con retorno del foco, ambos PDF con la revisión vigente y los bloqueos existentes. Verificar con datos sintéticos escritorio y móvil de 390 px, temas claro y oscuro y reflujo. La integración requiere CI verde y revisión independiente en la cabeza de la PR.

## 26. Facturación, Cobranzas y Estimados (2026-11-30)

Rescate de la cadena (punta `5227e7bb2`, base `fc36b40c5`) sobre `main` `04fb54a58`. Solo presentación de las fases 16 y 17 en el detalle de factura. `main` no cambió Facturación ni Cobranzas después de `fc36b40c5`; en Estimados ya trae la miga «Estimados» (#826) y el reflujo del nombre y del valor Cliente, así que no queda nada por traer allí.

Allowlist exacta:
- `app/studio/(app)/facturacion/[code]/page.tsx`: `Migas` («Facturación / código») en vez de «Volver al listado» (F16); `CopiarCodigo` del código de la factura, que ya se ve, y `overflowWrap: "anywhere"` en ese código (F17). No cambia qué datos se muestran ni ningún monto.
- `app/studio/_components/__tests__/claridad-t5e-contract.test.ts`: el contrato de «volver» comprueba la miga de la factura y su objetivo de 44 px en `Migas.module.css`, como en la cadena; Reportes conserva su comprobación.
- Esta adenda y `.agents/handoffs/sdd-0688-facturacion-cobranzas-estimados-desde-main.md`.

Quedan fuera:
- **SDD-0687 (cifras):** todo `CobranzasClient`, `CobranzaDrawer`, `IdentifyPaymentDrawer`, `PendingReportsNotice`, `RecordatoriosDrawer`, `cobranzas/actions.ts` y `page.tsx`; en Facturación `FacturacionClient` (filas y KPI), `InvoiceDetailClient`, `InvoiceDrawer`, `StudioInvoicePaymentReports`, `InvoiceDetailPresentation.module.css` y el resto de `[code]/page.tsx`; sus pruebas (`*.cifras`, `*.bs`, `*.sin-tasa`, `*.abrir`, `*.moneda`, `hoy-caracas`, `factura-congela-la-tasa`, `PendingReportsNotice`). También dos commits que la cadena rotuló 0688 pero son formato de cifras: `ee5141c83` (IVA y tasa FX con `fmtNumeroPantalla`, con `detalle-cifras.test.tsx`) y `ba222c747` (`fmtUsd` en Estimados, con `cifras-humanas.test.tsx`).
- **Fase 18 (paginación en servidor):** `62b01c266`, `90f6b0109` y `6e10647eb` en `FacturacionClient.tsx` y `facturacion/page.tsx` (orden, páginas, exportar página, intención de búsqueda pendiente, `invoice-list-page`, `listInvoicePage`) con `FacturacionClient.{paginacion,intencion}.test.tsx`. Dependen de la migración `0573_facturacion_pagina_y_conteos` y piden el OK nominal de Sam.
- **Carga:** los cuatro `loading.tsx` (esperan `PresentacionCarga`); los `layout.tsx` de Cobranzas y Facturación quedan iguales (la cadena los cambió y los devolvió).

Cobranzas no recibe nada: sus tres commits de la 0688 eran `loading.tsx` y el ida y vuelta de `layout.tsx`. Carril: revisión previa (`scripts/carril.mjs` marca toda ruta `facturacion/`), aunque no cambian acciones, consultas, permisos, montos ni migraciones. Aceptación: CI verde en la cabeza de la PR y revisión independiente.

## F18 · aplicación de 0573 en producción · 2026-12-07

La migración `0573_facturacion_pagina_y_conteos` se confirmó en producción `dtd-cargo` a las 04:12:53 UTC. La verificación del servidor encontró una entrada con versión `20261207041253`, MD5 `60e55d128cc2f5d2620a5e7855b64d53` y 7271 bytes. El registro tenía 570 entradas en ese momento. El cuerpo de `studio_invoice_page` coincidió con el archivo. La función usa los permisos del invocador, con ejecución para `authenticated` y sin ejecución para `anon`.

A las 04:13:17 UTC se fusionó la [PR #882](https://github.com/SoftAgentes/DTDCARGO/pull/882) en `9efc6883d8876d1697ce9560da89b8936e5c8189`. El comprobante de la transacción y la verificación se conserva en `/srv/ops/evidencias/apply-0573-dtd-cargo-20261207T041253Z/`.

> Autorizo aplicar 0573 en producción dtd-cargo y fusionar la #882 después de verificarla.

Este cierre retira la espera de 0573 y sella sus huellas. La incorporación de la pantalla de Facturación y la publicación web son etapas posteriores.
