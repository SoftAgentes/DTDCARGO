# Handoff · SDD-0687 §19 · detalles del recorrido visual

- Owner: Worker (subagente) · Rama: `SoftAgentes/0687-detalles-recorrido` · Base: `origin/main` 21f9618f4
- Objetivo: cuatro detalles menores (tasa con 4 decimales, etiqueta de la tasa por fuente, texto «cuenta 4.5», cinta de prueba a 390 px). Carril con revisión previa (el check «Carril (informativo)» la clasifica así).
- Alcance y archivos: ver spec §19. Sin migraciones, RLS ni cálculos.

## Resultado

1. Tasa vigente en Administración › Tasas de cambio: `36,5000`.
2. Factura (Studio y Portal): etiqueta por `fx_rate_source` (bcv / manual / operación / «Tasa aplicada» sin fuente). No hay columnas nuevas.
3. Dirección: «cuenta 4.5 (facturas): …».
4. Cinta de prueba: franja bajo 640 px, texto solo para lectores de pantalla.

## Límites

- La cinta a 390 px se verificó por contrato de CSS, no con captura real; conviene una mirada de Sam en prueba.
- La factura del Studio se prueba por contrato de fuente (página de servidor).

## Impacto documental

Spec 0687 §19. Sin otros documentos.

## FUERA DE ALCANCE DETECTADO

Ninguno.
