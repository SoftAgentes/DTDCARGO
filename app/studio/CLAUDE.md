# CLAUDE.md — app/studio (DTD Studio ERP)

Contexto focalizado del ERP interno. Carga esto cuando trabajes dentro de
`app/studio/`. El CLAUDE.md de raíz tiene el contexto general del repo
(dualidad sitio público vs Studio, comandos, brand).

Antes de cambiar comportamiento o componentes, sigue la cápsula operativa en
[`docs/governance/AGENT-BRIEF.md`](../../docs/governance/AGENT-BRIEF.md).
El Norte define apariencia; el registro de gobernanza define comportamiento y
madurez CMP. Ambos se validan en el mismo SDD, sin copiar reglas localmente.

## Estructura de un módulo

Cada módulo del Studio vive en `app/studio/(app)/<modulo>/` y sigue este shape:

```
<modulo>/
├── page.tsx                # Server component · fetcha data, render <ModuloClient>
├── actions.ts              # Server actions ("use server") · mutaciones
├── _components/
│   ├── <Modulo>Client.tsx  # Orquestador client ("use client") con filtros + drawer
│   ├── <Entidad>Drawer.tsx # Crear/editar (usa DrawerShell compartido)
│   └── ...                 # Tabla, KPIs, badges específicos
└── [id]/                   # Detalle opcional
    └── page.tsx
```

Tipos + queries + validators del módulo viven en `lib/studio/<entidad>-*.ts`:

- `<entidad>-types.ts` — enums, types, `validate<Entidad>Input()` + helpers
  (`tierLabel`, `tierBadgeTone`, etc.)
- `<entidad>-queries.ts` — funciones puras `(supabase: SupabaseClient) => Promise<T>`
  consumidas desde `page.tsx`.

## Server Actions — patrón obligatorio

**Sin Zod.** Validación con función propia que devuelve `{ input, fieldErrors }`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { validateXInput, type XActionState } from "@/lib/studio/x-types";

export async function createXAction(
  _prev: XActionState,
  formData: FormData,
): Promise<XActionState> {
  const supabase = await createClient();

  const partial = inputFromFormData(formData);          // parse FormData → Partial<Input>
  const { input, fieldErrors } = validateXInput(partial);
  if (fieldErrors) return { fieldErrors };

  // Resolver tenant del usuario logueado (RLS)
  const { data: link } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .maybeSingle<{ tenant_id: string }>();
  if (!link?.tenant_id) return { error: "No se pudo resolver el tenant." };

  const { error } = await supabase.from("xs").insert({
    tenant_id: link.tenant_id,
    ...input,
  });
  if (error) return { error: `No se pudo crear: ${error.message}` };

  revalidatePath("/studio/x");
  return { ok: true };
}
```

Desde el client component se llama con `useActionState(createXAction, initialState)`.

## Drawers — usar DrawerShell compartido

Todos los drawers usan el shell en
`app/studio/_components/ui/drawer/DrawerShell.tsx`:

```tsx
import { DrawerShell, DrawerFooter } from "@/app/studio/_components/ui/drawer/DrawerShell";

<DrawerShell title="Nuevo X" subtitle="…" onClose={onClose} pending={isPending} width={620}>
  <form id="x-drawer-form" action={formAction} style={{ flex: 1, overflow: "auto", ... }}>
    {/* fields */}
  </form>
  <DrawerFooter
    formId="x-drawer-form"
    onClose={onClose}
    isPending={isPending}
    canSubmit={canSubmit}
    submitLabel="Crear X"
  />
</DrawerShell>
```

**Anchos (SDD-0688, regla 10; política, aún sin código):** tres tamaños, `sm` 520, `md` 640 y `lg` 760 px (opción A de Sam), en lugar de un número libre en `width`. Cada panel va al más cercano; si al achicarse no caben campos, tabla o pie, sube al siguiente, nunca a un cuarto ancho. Hasta la fase 3, el código sigue con `width` numérico. Regla 11: un solo tamaño y un solo margen para el título de página (fase 2).

**Regla del submit:** SIEMPRE `<form id="X">` + `<button type="submit" form="X">`
HTML5 estándar. **Nunca** `closest("aside").querySelector("form")?.requestSubmit()`
— ese patrón está deprecado en este codebase (ver memoria
`studio-tech-debt-post-sprint3` item 2).

Los drawers viejos que usaban `requestSubmit()` ya fueron migrados
(ClientDrawer, QuoteDrawer en sesión DTD-ERPv1-DIA3).

## Tokens visuales — cero rgba inline

- Tokens en `app/studio/tokens.css` (light + dark + density modifiers
  `[data-density="compact|ultra"]`; Normal es sin atributo, SDD-0688).
- Acceso siempre con `var(--*)`, nunca hex inventado.
- Para texto sobre fondo navy (`background: var(--ink)`):
  - `var(--ink-inv)` — texto principal (paper white)
  - `var(--ink-inv-soft)` — texto secundario (75%)
  - `var(--ink-inv-mute)` — caption / labels uppercase (50%)
- Para texto sobre sidebar:
  - `var(--ink-side)` (88%) + `var(--ink-side-soft)` (55%)
- **Nunca** `color: "rgba(255,255,255,X)"` inline en JSX para texto.

## UI primitivas compartidas

Viven en `app/studio/_components/ui/`:

- `Avatar` · iniciales + color (`neutral` por defecto | `info` | `success` | `warning`); ya no admite `wine` (BD-076, decisión de Sam del 2026-11-21)
- `Badge` · tonos `success` / `warning` / `danger` / `info` / `wine` / `neutral`,
  sizes `xs` / `sm` / `md`. El tono `wine` se retira (BD-076 regla 7): `neutral` si informa, `success` si confirma, tinta si cuenta una selección. Antes estaba en revisión por BD-076
  (SDD-0686 §10): no lo uses en badges nuevos.
- `EmptyState` · eyebrow + título + descripción + action opcional
- `KpiCard` · número grande + label + sub
- `drawer/DrawerShell` · shell + footer compartidos
- `ActionButton` · anti-double-submit + feedback visual (ver sección debajo)
- `Aviso` · franja plana con icono para todo aviso (SDD-0628, BD-037): tonos
  `info` / `atencion` / `exito` / `error`, `titulo` y `accion` opcionales
  (la acción es el botón secundario existente), `urgente`, `compacto`. Error o
  urgente es `role="alert"`; el resto, `role="status"`. Color en `studio.css`
  (`.studio-aviso*`), nunca en línea. `ErrorAlert` ya lo usa. **Para un aviso
  nuevo usa `<Aviso>`**; no lo uses para pastillas de estado (`Badge`), toasts
  ni mensajes de campo. Lo vigila `avisos-contract.test.ts`. Acepta `tabIndex`
  y `ref`, para llevarle el foco por programa (SDD-0603, menores del Studio).

Icons en `app/studio/_components/icons.tsx` (objeto `Icon` con métodos por nombre).

## Anti-double-submit · usa `<ActionButton>`

`app/studio/_components/ui/ActionButton.tsx` es la convención del Studio para
**cualquier acción que no debe ejecutarse dos veces**. Resuelve 3 problemas en
uno: doble click humano (button disabled apenas se dispara), falta de feedback
visual (spinner durante loading + flash verde 2.5s post-éxito), y consistencia
visual (un solo componente para todo el Studio).

### Cuándo SÍ usarlo

- Mandar emails (welcome, factura, cotización, invitación, recovery)
- Convertir estados con side-effects (`draft→sent` dispara mail-rule-engine,
  `sent→accepted`, `accepted→shipment`, etc.)
- Crear asientos contables, facturas SENIAT, DIM
- Transferencias, payments, link de pago
- Marcar despachos / entregas (cambian timeline + cobros)
- Generar PDF / exportar (no idempotente si side-effect)

### Cuándo NO

- Filtros, búsquedas, navegación, ordenamientos
- Toggle UI (collapse, dark mode, expand row)
- Editar dentro de un drawer (form submit estándar)
- Links (`<a href>`)

### Patrón

```tsx
<ActionButton
  variant="primary"            // primary | dark | danger | ghost | warning
  size="sm"                    // sm | xs | default
  idleLabel="Enviar cotización"
  loadingLabel="Enviando…"
  successLabel="Enviado al cliente"  // null = no flash verde, vuelve directo
  idleIcon={Icon.mail(14)}
  successIcon={Icon.check(14)}
  successMs={2500}             // default 2500
  disabled={otherActionPending} // disabled externo (form inválido, etc.)
  onAction={async () => {
    setError(null);
    return markQuoteSent(quote.id);  // acepta `void` o `{ error }`
  }}
  onSuccess={() => {            // opcional · útil para liftear flag al padre
    setJustSent(true);
    setTimeout(() => setJustSent(false), 2500);
  }}
  onError={setError}
/>
```

### Convención `onAction`

Acepta los 2 patrones idiomáticos del Studio:

- **Server action que retorna `{ error }`** (lo más común) → el componente
  detecta el error automático y llama `onError(message)`.
- **Throw nativo** (`throw new Error("...")`) → también captura.

NO retornar `void` sin error es el caso happy → entra en flash verde.

### Extender visibilidad durante success flash

Si el padre desmonta el botón cuando cambia el estado del recurso (típico:
`{quote.status === "draft" && <ActionButton/>}`), el flash verde se corta antes
de que el usuario lo vea. Solución: liftear un flag `justSent` y extender
visibilidad:

```tsx
const [justSent, setJustSent] = useState(false);

{(quote.status === "draft" || justSent) && (
  <ActionButton
    ...
    onSuccess={() => {
      setJustSent(true);
      setTimeout(() => setJustSent(false), 2500);
    }}
  />
)}
```

### Accesibilidad

El componente ya incluye `aria-busy={isPending}` + `<span role="status"
aria-live="polite">` oculto para anunciar transiciones de estado a screen
readers. No necesitas agregar nada en el caller.

### Estilos

Variants oficiales (`studio-btn-primary | dark | ghost | danger | warning`)
+ el override automático `studio-btn-success` cuando entra en flash. Spinner
inline via `.studio-spin` (keyframe `studio-spin` definido en `studio.css`).

## Clases CSS reusables (`studio.css`)

- `.studio-btn` + variantes: `studio-btn-primary` / `-ghost` / `-danger` /
  `-sm` / `-xs`
- `.studio-input` + `.studio-input-mono` (JetBrains Mono para códigos)
- `.studio-label` · label estándar de form
- `.studio-display` · Archivo Black para títulos
- `.studio-eyebrow` · uppercase tracking-wide
- `.studio-aviso` + `data-tono` · la franja de `<Aviso>`; no se pone a mano
- `.studio-row-flash` · highlight transitorio de row tras mutación (ver
  sección "Trazabilidad visual" debajo)

## Trazabilidad visual · principio de UX del Studio

> El operador típico de DTD trabaja en el Studio mientras lo interrumpen
> por WhatsApp, teléfono o cliente presencial. Cuando vuelve a la pantalla,
> tiene que poder retomar el contexto en 1-2 segundos. **Cualquier acción
> que muta datos debe dejar un rastro visual persistente** que sobreviva
> a la interrupción.

Esto no es opcional ni decorativo. Es **estándar del Studio aplicado a
todos los módulos** (Cotizador, Tracking, Clientes, CN, Expenses, Bugs,
Usuarios, TMS, Mailing, etc.). En la industria se llama "affordance
trails" / "motion-aware feedback".

### Las 3 reglas

1. **Crear → navegar al listado + highlight warm 4s + toast**.
   Toda acción que crea una nueva row en un listado (`+ Nueva cotización`,
   `+ Nuevo cliente`, `+ Nuevo embarque`, etc.) debe:
   - Navegar al listado con `?highlight=<id>&hl-tone=warm`.
   - Disparar `toast.success(...)` con link opcional al detalle.
   - La row aparece con fondo cálido (amarillo) durante 4s con fade-out.
   - Es el ÚNICO caso donde se navega automático.
   - Implementación: `useRowHighlight()` hook + clase
     `.studio-row-flash-warm`.

2. **Transición de state (sin moverse) → highlight success + toast**.
   Toda acción que cambia el state de una entidad pero el operador queda
   en la misma vista (`enviar`, `aceptar`, `tomar bug`, etc.) debe disparar:
   - Highlight verde de la row durante 4s (si el listado está visible),
     vía clase `.studio-row-flash-success`.
   - `<ActionToast>` con resumen + link al filtro nuevo
     (`?status=sent&highlight=...&hl-tone=success`).
   - NO navegamos al operador · él decide si clickea el link.

3. **Acción saca la row de la vista actual → toast con link es la traza**.
   Si la acción mueve la entidad a un filtro/vista donde el operador NO
   está mirando (ej: filtro actual = "Borrador" y la cotización pasó a
   "Enviada" — ya no aparece en la lista visible), el toast es la
   **ÚNICA** forma de trazabilidad disponible. **No navegamos automático**.
   El toast debe:
   - Decir qué pasó y dónde quedó (`"Cotización Q-... enviada · Ver en
     Enviadas"`).
   - El link al nuevo destino debe incluir `?highlight=<id>&hl-tone=success`
     para que al llegar el operador vea la row resaltada.

### Componentes que implementan esto

- `app/studio/_components/ui/useRowHighlight.ts` · hook que lee
  `?highlight=<id>` y `?hl-tone=warm|success` del URL. Devuelve
  `(id) => string` con la clase CSS que corresponde:
  ```tsx
  const flashClassFor = useRowHighlight();
  <tr data-row-id={q.code} className={`base ${flashClassFor(q.code)}`} />
  ```
  Hace scroll-into-view condicional (solo si la row no está visible) +
  respeta `prefers-reduced-motion`. Tras N ms hace `router.replace` para
  limpiar los params.

- `app/studio/_components/ui/ToastProvider.tsx` · context provider que
  va en el layout. Expone hook `useToast()` con `success/info/error/warning`.
  Renderiza portal en bottom-right (con offset a la izquierda del BugFAB).
  Cola max 3 visibles. Pausa al hover · cleanup automático en unmount.

- `.studio-row-flash-warm` · creación (amarillo suave, regla 1).
- `.studio-row-flash-success` · cambio de state (verde, reglas 2 y 3).

### Patrón del lado del caller

```tsx
// CREAR (regla 1) · navegamos + highlight warm + toast.
const result = await createQuoteAction(formData);
if (result.ok) {
  toast.success(`Cotización ${result.quoteCode} creada`, {
    link: { href: `/studio/cotizador/${result.quoteCode}`, label: "Abrir detalle" },
  });
  router.push(`/studio/cotizador?highlight=${result.quoteCode}&hl-tone=warm`);
}

// TRANSICIÓN DE STATE (reglas 2 y 3) · no navegamos · toast con link.
onSuccess={() => {
  toast.success(`Cotización ${quote.code} enviada al cliente`, {
    link: {
      href: `/studio/cotizador?status=sent&highlight=${quote.code}&hl-tone=success`,
      label: "Ver en Enviadas",
    },
  });
}}

// En el LISTADO:
const flashClassFor = useRowHighlight();
{quotes.map(q => (
  <tr
    key={q.id}
    data-row-id={q.code}
    className={`base-row ${flashClassFor(q.code)}`.trim()}
  >...</tr>
))}
```

### Cuándo NO aplicar

- Filtros y búsquedas (no mutan datos).
- Navegación pura (links sin acción).
- Operaciones puramente de lectura.
- Toggle de UI (collapse, dark mode, expand row).
- Acciones puramente client-side optimistic (likes, toggles que rebotan
  al server — el highlight ya pasó cuando el server responde).
- **Bulk operations**: un toast por item es spam. Usar **un solo toast
  resumen** ("12 cotizaciones marcadas como vencidas · Ver en
  Vencidas →").
- **Auto-saves de formularios** mientras el operador tipea — sería ruido
  visual constante.

### Para nuevos módulos

Al crear un módulo nuevo en el Studio, considerar de entrada cómo cumplir
las 3 reglas. Si el módulo tiene listado + acciones, debe usar
`useRowHighlight` y `useToast`. Esto se valida en el UI/UX review pre-merge.

## Estándar de botones del Studio · 8 reglas

Decisión arquitectónica del founder: TODOS los botones del Studio se
comportan según estas reglas. Aplican cross-módulo y se validan en el
UI/UX review pre-merge. Si una pantalla nueva tiene botones, debe
cumplirlas todas.

### Regla 1 · Variantes visuales (cuándo usar qué tono)

| Variante | Cuándo | Ejemplo |
|---|---|---|
| `primary` (azul de acción, `--accion`; BD-076) | Acción principal de la pantalla. **Una sola** por contexto. | "Enviar cotización", "Crear cliente", "Convertir a embarque" |
| `dark` (navy) | Acción secundaria importante pero no destructive. | "Marcar despachado", "Asignar ruta" |
| `ghost` (contorno de tinta) | Acciones secundarias, cancelar, navegación. | "Editar", "Cancelar", "Cerrar" |
| `danger` (red) | Acciones destructivas o de rechazo. | "Eliminar", "Rechazar", "Cancelar embarque" |
| `warning` (gold) | Requiere atención · no destructiva pero significativa. | "Marcar excepción", "On hold" |
| `success` (green) | **NUNCA como idle** · solo flash transitorio post-éxito. | (estado interno de ActionButton) |

**Color de acción (BD-076, SDD-0686, 2026-11-20).** Azul = acción; rojo = peligro; vino = solo identidad (logo, wordmark); tinta = selección y cifras. El cambio llega por fases: la fase 1 de SDD-0686 ya pasó `.studio-btn-primary` y los tokens `--accion*` a `studio.css` y `tokens.css`, y la fase 2 lleva el resto a cada pantalla. **Código nuevo:** enlaces y acentos de acción con `var(--accion-text)` / `var(--accion)`, nunca `var(--wine…)`; saldos, KPI y montos en `var(--ink)`. No migres usos viejos del vino fuera de la allowlist de su fase.

**Elevación (SDD-0603, enmienda del 2026-11-12).** La sombra de `.studio-btn` sale de dos piezas: `--btn-lift` (el nivel) y `--btn-edge` (el borde propio en oscuro). Una variante cambia esas piezas, nunca `box-shadow` entero. Niveles: `primary` `--shadow-md` (hover `--shadow-lg`); `dark`, `warning` y `danger` `--shadow-sm`; `ghost` `--shadow-xs` con contorno de 1,5 px en `--ctl-border`. Los rellenos llevan `--btn-edge: var(--ctl-edge-hi)`. Deshabilitado y `success` van planos. Verbos en peso 700 o más. Lo vigila `claridad-controles-contract.test.ts`.

### Regla 2 · Tamaños y proporciones

- `default` (40 px, 36 en compacto) · botones primarios del header de página.
- `sm` (36 px, 32 en compacto) · botones en drawers, modals, tablas, listados.
- `xs` (32 px) · chips, badges interactivas, micro-acciones en cells.
- `min-width: max-content` para evitar reflow entre estados.
- `gap: var(--s-2)` entre icono y label.
- Vista: el Studio abre en Compacta y oscuro por defecto; «Vista» (Normal, Compacta,
  Súper compacta) y «Tema» (Claro, Oscuro, Automático) viven en el menú del usuario
  (`AparienciaMenu`) y se guardan en su cuenta (SDD-0714), con respaldo local.
  Nada que se oprima baja de 32 px (SDD-0603).

### Regla 3 · Estados (anti-doble-submit + feedback)

Todo botón crítico (mutación de datos) usa `<ActionButton>` que garantiza:

```
idle → loading (disabled, spinner inline)
     → success (verde, flash 2.5s) → desmonte por revalidate
     → error (vuelve a idle, error en banner separado)
```

Disabled durante loading **y** success → segundo click es no-op.

### Regla 4 · Trazabilidad visual (rastro de la acción)

Toda acción crítica debe dejar rastro visible al operador para el caso
"alguien me interrumpió mientras la disparé". Ver sección "Trazabilidad
visual" arriba. Mínimo:

1. Botón cambia a verde 2.5s ("Enviado al cliente") · vía ActionButton.
2. Toast en bottom-right con resumen + link al destino · vía useToast.
3. Highlight de row en el listado destino · vía useRowHighlight.

### Regla 5 · Patrones avanzados disponibles

| Patrón | Cuándo |
|---|---|
| `<ActionButton>` | Default · acción única con anti-doble-submit |
| `<SplitActionButton>` | Cuando hay 2-4 variantes de la misma acción (ej: "Crear y cerrar" vs "Crear y dejar abierta") · con **memoria** de última opción usada |
| Confirm inline | "Convertir a embarque → ¿Sí/No?" · para acciones que dispararían algo grande sin doble-check |
| Modal de confirmación | Para destructivos irreversibles · "¿Eliminar definitivamente?" |

### Regla 6 · Accesibilidad

- `aria-busy={isPending}` durante loading.
- `role="status"` + `aria-live="polite"` para anuncios de cambio de estado.
- `outline` visible al focus (auto vía `.studio-btn:focus-visible`).
- Tamaño mínimo touch target: 32×32px.
- Teclado: `Enter`/`Space` activa · `Esc` cancela menús abiertos.
- En menús desplegables: click afuera cierra · `Tab` navega entre items.

### Regla 7 · Copy

- **Sentence case**, no UPPERCASE: "Enviar cotización" ✓ · "ENVIAR" ✗.
- Verbos directos: "Enviar", "Crear", "Aceptar", "Marcar despachado".
- **Cero emojis decorativos** en CTAs. (✓ check icon vía Icon.check sí.)
- Castellano venezolano neutro — TUTEO, cero voseo: "Envía", "Marca",
  "Acepta" (nunca "Enviá/Marcá/Aceptá"; el voseo es argentino, no se habla
  en Venezuela).
- Estado loading: gerundio + ellipsis: "Enviando…", "Procesando…",
  "Marcando…".
- Estado success: participio pasado: "Enviado al cliente",
  "Marcado despachado", "Aceptada".

### Regla 8 · Posicionamiento en el footer/header

- **Primary a la derecha** del bloque de botones.
- **Cancelar/secundarios a la izquierda**.
- **Destructive separado** del bloque principal (no al lado de positive)
  · evita clicks accidentales.
- Si hay split button con memoria, el botón principal va a la derecha
  (siguiendo la regla anterior) y el chevron va al lado derecho del
  principal.

### Reglas de simetría (BTN-01 v1.3 · SDD-0688) — política, aún sin código

Se suman a las 8 reglas y rigen en Studio y Portal. Texto normativo en
`docs/governance/policies/btn-01.md`. Las fases 3 y 4 de la SDD-0688 las llevan al código.

1. Etiqueta de verbo + sustantivo («Guardar cambios», «Crear embarque»); excepto «Guardar», «Cancelar», «Cerrar», «Eliminar».
2. Máximo tres acciones visibles por grupo; la cuarta va al menú. En la fila de tabla siguen siendo dos.
3. Un solo tamaño dentro de un grupo.
4. Destructivo en tres énfasis (relleno, contorno, texto): vigente por BD-077; se implementa en la fase 4.
5. Icono siempre a la izquierda de la etiqueta.
6. La etiqueta no se corta: baja de línea.

**Mensajes (AVS-01 v1.1, texto en SDD-0165 §17):** cuatro tipos (en línea, toast, accionable, llamada); en línea se queda hasta cerrarla o resolver, toast es breve y su información existe en otro lado, accionable se queda, llamada no se cierra y no es para éxito ni error; el aviso del formulario va encima de la fila de botones del pie.

### Componentes que implementan estas 8 reglas

- `app/studio/_components/ui/ActionButton.tsx` · Reglas 1-3, 4 (parcial), 6, 7.
- `app/studio/_components/ui/SplitActionButton.tsx` · Reglas 1-7 + memoria.
- `app/studio/_components/ui/ToastProvider.tsx` · Regla 4.
- `app/studio/_components/ui/useRowHighlight.ts` · Regla 4.
- `app/studio/_components/ui/NumericInput.tsx` · Inputs numéricos con
  expresiones + adornment + preview (sección "Inputs numéricos" abajo).

Si vas a usar `<button>` HTML crudo en lugar de estos componentes, debés
justificar por qué en el PR description y validar las 8 reglas a mano
en el UI/UX review.

## Columnas configurables · usa `useColumnConfig` + `<ColumnManager>`

**Regla del founder (2026-07-03):** toda tabla de listado de módulo debe ofrecer
**columnas configurables por usuario** (mostrar/ocultar + reordenar) — cada
operador la ve a su manera y su configuración **queda grabada**. La metodología
viene del handoff del Norte "Almacén CN → columnas configurables"
(`docs/design/studio/_norte/erp/modules/cn.jsx` · `CNColumnManager`).

Primitiva transversal: `app/studio/_components/ui/columns/ColumnConfig.tsx`.
Primer módulo consumidor: PreAlertas de servicios (`proveedores/`).

### Contrato

- El **array maestro** de columnas (`{ key, label, width, align?, sort?, render }`)
  vive en el módulo y NO se persiste. El `key` es el contrato estable.
- Lo persistido es `{ key, visible }[]` (orden + visibilidad) en localStorage
  bajo clave propia del módulo (`dtd-<modulo>-cols-v1`), vía
  `useColumnConfig(key, DEFAULTS)`. La carga **reconcilia**: descarta keys
  muertos, agrega al final los keys nuevos del default (una columna nueva llega
  sola a usuarios con config vieja) y cae al default ante parse inválido.
- `visibleColumns` se deriva SIEMPRE con `.filter(Boolean)` (red de seguridad).
- `<ColumnManager cfg setCfg defaults labels />` = botón "Columnas N" + popover:
  ▲▼ reordena (swap con el adyacente, NO drag), checkbox muestra/oculta,
  Restablecer.
- **Orden clickeable**: si la columna define `sort: [primerClick, siguiente]`,
  el header es un botón que alterna con flecha ▲/▼; el sort elegido también se
  persiste (`dtd-<modulo>-sort-v1`).
- **Agregar una columna nueva** = tocar DOS lugares: el array maestro + el
  default de visibilidad. Nada más.
- El export CSV (si el módulo tiene) es **independiente** de las columnas
  visibles: header fijo, salvo decisión explícita.
- Pendiente evolutivo: persistir además en preferencias de usuario vía API
  (hoy es por navegador).

### Cuándo NO aplica

- Tablas cortas de detalle (líneas de un asiento, items de un drawer).
- Kanbans, calendarios, timelines — no son tablas de columnas.
- Tablas de configuración chicas (< 4 columnas) donde no hay nada que ocultar.

### Ancho ajustable · `useColumnWidths` + `<ColumnResizeHandle>` (SDD-0520)

Para tablas en grilla (`display: grid`) donde el usuario necesita ajustar el
ancho de las columnas. Vive en `app/studio/_components/ui/columns/ColumnResize.tsx`;
la lógica pura (rango, lectura de lo guardado, reset, template) en
`column-widths.ts`, con sus pruebas. Primer consumidor: Operarios.

- El módulo declara `{ key, label, defaultWidth, minWidth, maxWidth, resizable?, grow? }`
  en px **medidos** con la tipografía real (ver `/ui-check`).
- `useColumnWidths("dtd-<modulo>-col-widths-v1", COLUMNAS)` devuelve UN
  `template` para el encabezado y las filas: nunca se desalinean.
- La primera columna `grow` sin ajustar toma `minmax(<ancho>px, 1fr)`: absorbe
  el espacio libre y su ancho es el piso; si el usuario la ajusta, el espacio
  pasa a la siguiente `grow` (típicamente acciones, al final y sin asa).
- El contenedor de encabezado + filas lleva `minWidth` = `totalWidth` + gaps +
  padding, dentro de un `overflowX: auto`: si no cabe, scroll horizontal en vez
  de aplastar columnas.
- `<ColumnResizeHandle controller columnKey gap insetBlock />` va dentro de la
  celda del encabezado (`position: relative`): arrastre con captura del
  puntero, `role="separator"` con flechas/Home/End, doble clic restablece.
  Estilos en `.studio-col-resize` (`studio.css`).
- Se guarda sólo lo que el usuario fijó, al soltar; lo corrupto o fuera de
  rango se ignora y se limpia. Lectura diferida y cancelable como
  `useColumnConfig` (sin diferencias de hidratación).
- Pendiente: alternativa de puntero sin arrastre (A11Y-01, contrato punto 8);
  hoy la alternativa es el teclado.

## Inputs numéricos · usa `<NumericInput>`

Todos los inputs numéricos del Studio (kg, CBM, USD, cajas, montos) deben
usar `app/studio/_components/ui/NumericInput.tsx` en vez de `<input
type="number">` HTML crudo. Razones:

1. **Expresiones aritméticas inline**: el operador puede escribir
   `233+2` o `0.45 + 0.32 + 0.18` y ver el resultado en vivo · ahorra
   sacar la calculadora cuando suma peso/CBM de varias cajas.
2. **Adornment lateral fijo**: el símbolo de moneda (`$` izquierda) o
   unidad (`kg` derecha) queda siempre visible · el operador SABE en qué
   campo está sin leer el label cada vez.
3. **Preview formateado debajo**: muestra el número parseado con
   punto de miles y coma decimal (`= 12.323,00`, `= 235,00 kg`, `= 15`) ·
   confirma visualmente el valor sin reformatear el input en vivo (que
   rompería la posición del cursor).
4. **Form submission limpia**: el hidden input con el value canónico
   (number) va al form, no la expresión raw. La server action recibe
   `cbm=0.95` aunque el operador escribió `0.45+0.32+0.18`.
5. **Parser seguro**: whitelist regex de operadores permitidos
   (`+ − × ÷ ( )`) · NO usa `eval()` crudo.
6. **Entrada en formato 1.234,50 por modo (SDD-0687, fases 1 y 2)**: cada
   campo tiene un modo (dinero, tasa, porcentaje o medida; `type="decimal"`
   obliga a declararlo con `modo`). En dinero, `1.234` y `1,234` se rechazan y
   se pide aclarar; `12.50` se acepta como 12,50. En CBM y peso (medida) el
   punto o la coma son decimales: `2.500` es 2,5 y `2.500,5` es 2500,5.
   `1,234.50` se rechaza. Un texto rechazado vacía el valor del campo; no
   deja vivo el anterior. Reglas en `lib/shared/cifras.ts` y NUM-01 v1.2.

### Tipos disponibles

| `type` | Adornment | Preview |
|---|---|---|
| `currency` | `$` (o `€`/`Bs.`) prefijo | `= 12.323,00` |
| `weight` | `kg` sufijo | `= 235,00 kg` |
| `volume` | `m³` sufijo | `= 0,95 m³` |
| `count` | (sin sufijo o custom, ej `cajas`) | `= 15` o `= 15 cajas` |
| `decimal` | (ninguno; exige `modo`) | `= 12.323,50` |

### Patrón del caller

```tsx
<NumericInput
  id="qd-cbm"
  name="cbm"
  type="volume"
  required
  min={0}
  placeholder="3.40"
  value={cbm === "" ? null : Number(cbm)}
  onChange={(v) => setCbm(v != null ? String(v) : "")}
/>
```

### Convención de formato (V1)

- Decimal: `.` (punto)
- Thousand separator: `,` (coma)
- Símbolo moneda: `$` prefijo + `USD` en preview
- Unidad peso: `kg` (no g/t en V1)

Esto se hace configurable en SDD-0037 Sistema de Preferencias (futuro)
donde el user podrá elegir formato VE (`12.323,50`) vs US
(`12,323.50`).

### Cuándo NO usar `<NumericInput>`

- Inputs de fecha o mes (usar `<DateField>`, sección siguiente).
- Inputs de tracking codes / MARKBOX / RIF (alfanuméricos · no son
  numéricos puros).
- Counters de UI internos (paginación, etc.) · ahí está bien
  `<input type="number">` simple.

## Fechas · usa `<DateField>` (SDD-0660)

Todo campo de fecha o de mes del Studio usa
`app/studio/_components/ui/DateField.tsx`, nunca `<input type="date">`,
`type="month"` ni `type="datetime-local"` (cada navegador los pinta distinto).
Lo vigila `fechas-contract.test.ts`, con la lista de pendientes congelada: al
migrar un archivo, bórralo de la lista.

- Se ve `dd/mm/aaaa` (meses `mm/aaaa`) en gris y se escribe con los números
  seguidos. Atajos estilo QuickBooks (SDD-0737): T = hoy en Caracas, M = primer
  día del mes, Y = primer día del año, H = último día del mes, L = último día
  del año; + y − = un día (o un mes), y Ctrl/Cmd + ←/→ = mes anterior/siguiente,
  Ctrl/Cmd + ↑/↓ = año siguiente/anterior (ambos solo con una fecha válida: con
  el campo vacío o inválido no cambian el valor). Alt+↓ o el icono abren el
  calendario.
  El doble clic selecciona el texto, no abre nada.
- Al formulario viaja ISO (`AAAA-MM-DD` / `AAAA-MM`) en un oculto con el `name`:
  validadores y server actions no cambian. `onChange` entrega ISO, o `""` al
  vaciar o con una fecha imposible; a medio escribir no avisa. `form.reset()`
  lo devuelve a `defaultValue`.
- Fecha imposible (31/02) no se corrige sola: se explica y bloquea el envío.
- Fuera de un `<form>` nada bloquea una fecha a medio escribir y el padre se
  queda con la última válida: la acción que usa el valor espera a
  `onValidityChange` (ver Activos fijos, Fiscal y Gastos).
- La etiqueta va con `htmlFor` + `id`, no envolviendo el campo: dentro de un
  `<label>` la ayuda del formato se sumaría al nombre del campo.

```tsx
<label className="studio-label" htmlFor="pay-date">Fecha de pago</label>
<DateField id="pay-date" name="paid_at" defaultValue={hoy} required />
<DateField mode="month" value={period} onChange={setPeriod} aria-label="Período" />
```

Fecha y hora todavía no tiene componente (tanda 3 de la SDD-0660).

## Convenciones operativas

- **MARKBOX** = ID estable de cliente, formato `DTD-NNNN`. Autogenerado por
  `supabase.rpc("next_markbox", { p_tenant_id })` — nunca lo asignas manual.
  De cara al usuario el nombre visible es **"Shipping Mark"** (SDD-0065);
  `markbox` queda SOLO como identificador interno (columnas, RPCs, props).
- **Multi-tenant**: todas las tablas tienen `tenant_id` con RLS. Resolver
  siempre desde `user_tenants` en cada server action.
- **Soft delete**: nunca `DELETE`. Setear `deleted_at = now()` (acción
  `softDelete*Action`).
- **Códigos correlativos** (shipment `S-2026-NNNN`, route `R-2026-NNNN`, etc.):
  generados por RPCs en Supabase, no en código.
- **Sentence case** en CTAs: `+ Nueva cotización`, no `+ NUEVA COTIZACIÓN`
  (regla BRAND §Tono). El único uppercase válido es eyebrows con
  `text-transform: uppercase` vía CSS.
- **Idioma**: castellano venezolano neutro (tuteo, cero voseo; "embarque").
  Términos comerciales en mayúscula solo si son acrónimos (DDP, LCL, FCL,
  CBM, RIF, IGTF, IVA, SENIAT, MARKBOX, DUA, HS, ETA).

## SDD checklist al crear módulo nuevo

1. `docs/specs/NNNN-slug/spec.md` con frontmatter (`sdd`, `title`, `status`,
   `author`, `created`, `related`) — ver SDDs existentes como template.
2. Migración Supabase numerada en `supabase/migrations/` (enums + tablas con
   RLS por `tenant_id`).
3. RPC para correlativo si aplica.
4. `lib/studio/<entidad>-types.ts` + `-queries.ts`.
5. `app/studio/(app)/<modulo>/` con `page.tsx` + `actions.ts` + `_components/`.
6. Entry en sidebar (`app/studio/(app)/_components/StudioSidebar.tsx`).
7. UI/UX review por agente `ui-ux-designer` antes del commit (regla del
   founder).
8. Commit: `feat(studio): SDD-NNNN — título`.

## Deuda técnica conocida

Ver memoria `studio-tech-debt-post-sprint3`. Highlights:

- ~~`window.prompt()`/`window.confirm()` nativos~~ — **RESUELTO**: existe
  `app/studio/_components/ui/ConfirmDialog.tsx` (confirm + variante con motivo).
  Migrados VeRowActions (`PromptModal`), Fiscal (asentar/anular libro),
  Withholdings (anular comprobante), Noticias-web (descartar artículo). **Para
  cualquier confirmación/destructivo nuevo usar `<ConfirmDialog>`, nunca
  `window.confirm/prompt/alert`** (usar `useToast` para avisos).
- Field helpers (`FieldText`, `FieldSelect`, `FieldError`, `FormError`) viven
  en `tms/_components/TruckDrawer.tsx` con prefijo `tms-` hardcoded en IDs.
  Si vas a usarlos en otro módulo, parametrizá el prefijo primero.
