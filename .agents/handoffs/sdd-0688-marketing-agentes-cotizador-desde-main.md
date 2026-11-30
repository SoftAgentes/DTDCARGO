# Handoff — SDD-0688 corte 16: Marketing, Agentes y Cotizador

Rama `SoftAgentes/0688-marketing-agentes-cotizador-desde-main`, base `8d9e834f7`. Sin push ni PR.

## Hecho
- Noticias Web: botones al sistema (`studio-btn-*`), `NoticiasActions.css`, `aria-busy`, `data-accion`, `className` en `SegmentedControl`/`Aviso`, rol de diálogo movido al panel en `ManualPromptModal`, `sr-only` «Completado» en `StepIndicator`.
- Cotizador `[code]/page.tsx`: `Migas` y `overflowWrap`.
- Agentes: la cadena no trae cambios de la 0688.

## Lógica que cambia (revisar)
- `PublishModal.handlePublish` pasa a devolver `{ error }` con `try/finally` y `flushSync`; `ActionButton` ya acepta ese retorno.

## Dejado como en main
- Colores de `MarkdownLite`, `RouteIdeaPanel`, `StepIndicator`, `Step3Article` (0686 fase 4, #821) y el color del botón «copiar» de `ManualPromptModal`.
- Cifras 0687 del Cotizador: `CotizadorClient`, `QuoteDrawer`, `fmtUsd`/`fmtNumeroPantalla` en la página y `cifras-humanas.test.tsx`.

## Correcciones de la revisión independiente
- Cotizador `[code]/page.tsx`: la miga dice «Estimados», el nombre del módulo (`lib/studio/modules.ts`, `fase-c-rename.test.ts`). Literal, sin importar `MODULES`: la página no lo usaba y el cambio queda en una línea.
- `PublishModal.handlePublish`: `onPublished` corre después del `finally` (`setPublishing(false)`) y en su propio `try/catch` (lo registra con `console.error`); un fallo del padre ya no se muestra como «No se pudo publicar» sobre una noticia publicada. El resto de la lógica, igual.
- `Step3Article.tsx`: `aria-busy={loading}` queda solo en «Regenerar artículo» (su `loading` es el de generar); se quitó de «Copiar artículo» y «Publicar artículo».
- Pruebas nuevas en `noticias-web/__tests__/`: `PublishModal.test.tsx` (error con `ok=false` sin `onPublished`; `publishPost` que lanza muestra el error y rehabilita Cancelar; éxito llama una vez a `onPublished`; fallo de `onPublished` no muestra «No se pudo publicar») y `noticias-web-botones-contrato.test.ts` (todo `<button` del corte con `type=` y `studio-btn`, con excepciones nombradas y casos mutantes).

## Cambios de comportamiento y visuales declarados
- `PublishModal`: ancho del popover de firma `min(320px, calc(100vw - 6rem))`.
- `ManualPromptModal`: el rol de diálogo pasó del contenedor al panel.
- `Step3Article.css` y el bloque de variables del contenedor: tokens de color para que los botones se vean claros en tema oscuro; es cambio de color de hecho.
- Enlace «Publicado · Ver en /noticias/…» de `Step3Article`: toma el color de texto y el borde de `--color-accion`/`--color-on-accion` por `Step3Article.css`; cambio de color de hecho.

## Validación
NO EJECUTADO en local (PC con poca memoria, sin turno, sin `node_modules`): ni las pruebas nuevas ni `pnpm verify`. Validación: el CI.

## FUERA DE ALCANCE DETECTADO
- `Step3Article.tsx` conserva el bloque de variables CSS del contenedor (`--warning`, `--accion`...) y `Step3Article.css` de la cadena, necesarios para que `studio-btn` se vea claro en tema oscuro; pueden solaparse con #821 al fusionar.
