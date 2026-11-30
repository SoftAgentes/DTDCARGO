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

## Validación
NO EJECUTADO en local (PC con poca memoria, sin turno). Validación: el CI.

## FUERA DE ALCANCE DETECTADO
- `Step3Article.tsx` conserva el bloque de variables CSS del contenedor (`--warning`, `--accion`...) y `Step3Article.css` de la cadena, necesarios para que `studio-btn` se vea claro en tema oscuro; pueden solaparse con #821 al fusionar.
