# SDD-0687 · fase 6b, web pública y enlace de proveedores — handoff

- Owner: Worker (subagente asignado por el Director). Fecha: 2026-12-01.
- Rama: `SoftAgentes/0687-fase6b-web-proveedores`, desde `SoftAgentes/0687-fase4-cierre` (PR #851, sin fusionar).
- SDD: spec 0687 §5 fila 6, §5.1, §5.3, §9 decisión 10, §16 y §17.1.
- Permisos: push de la rama y PR a `main`. Sin merge ni publicación.

## OBJETIVO ORIGINAL

Calculadoras, `/tarifas`, cotizadores públicos, importador de documentos y
enlace de proveedores a `1.234,50`, con la decisión 10 en A (el enlace conserva
el idioma del proveedor).

## COMPLETADO

Ver spec §17.1 (cambios, criterio de `PackingListFormSection`, allowlist). El
contrato bajó de 30 a 25 archivos, de 29 a 17 `en-US` y de 29 a 20 `$${`.

## VALIDACIÓN

| Comprobación | Resultado |
|---|---|
| Vitest: contrato, `calculadora*`, guía Alibaba, `components/`, `app/p/[token]`, `kpi-cifra-en-tinta-contract` | PASÓ, tras actualizar los literales de 2 pruebas (`$8,50`, `+$41,50`, `US$1.700,00`) |
| `provider-format.test.ts` (nuevo) | PASÓ, 3 pruebas |
| eslint sobre lo tocado | PASÓ (0 errores; avisos preexistentes de react-hooks) |
| `tsc --noEmit`, `docs:check` | ver la PR |
| `pnpm verify` | NO EJECUTADO por orden del Director |

## PENDIENTES DE ESTA TAREA

- Traer `main` con merge cuando #851 entre.
- Revisión visual de `/tarifas` y la calculadora por Sam (decide viendo).

## FUERA DE ALCANCE DETECTADO

- `lib/public/cotizador-flete.ts` (otro Worker) sigue en la lista del contrato.
- El texto de WhatsApp de `lib/public/estimado-web` no se midió aquí; revisarlo en la fase 5.

## Impacto documental

Spec §17.1. Sin otro documento canónico afectado.
