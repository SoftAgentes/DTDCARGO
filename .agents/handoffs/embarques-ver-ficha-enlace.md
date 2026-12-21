# Embarques: «Ver ficha» pasa a ser el Shipping Mark como enlace

Fecha: 2026-12-01 · Rama: `SoftAgentes/ui-embarque-ver-ficha` · Base: `main` 21f9618f4

## Qué se hizo

Sam pidió que «Ver ficha» dentro del embarque fuera sutil y quedara alineado.
Aprobó la opción A de la maqueta: el Shipping Mark del cliente es el enlace.

- Detalle por cliente del contenedor: se quitó el botón con borde. El Shipping
  Mark sale del botón del nombre y va a la derecha de la celda, como enlace a
  la ficha, con una flecha pequeña y azul de acción al pasar el cursor.
- Vista agrupada por cliente: se quitó «Ver ficha de cliente» que iba debajo
  del encabezado. El Shipping Mark sale del botón del acordeón y va al final
  de la fila, con el mismo enlace. El fondo al pasar el cursor pasó del botón
  a la fila (`.emb-group-fila`).
- Mismo destino, mismo `aria-label` y mismo comportamiento de foco que antes.
  El enlace mide 32 px de alto (antes 44).

Archivos: `app/studio/(app)/embarques/_components/EmbarquesClient.tsx` y
`app/studio/(app)/clientes/__tests__/panel-routes.test.tsx`.

## Evidencia

- `tsc --noEmit`: PASÓ.
- `eslint` del archivo: PASÓ.
- `vitest` de `embarques`, `panel-routes` y contratos de `app/studio/_components`: PASÓ (62 archivos, 814 pruebas).
- `pnpm verify` completo: NO EJECUTADO.
- Revisión visual en la app real (claro, oscuro, móvil): NO EJECUTADO; el
  worktree no tiene `.env.local`.

## Clasificación

Cambio de presentación sin SDD nuevo: no cambia destino, permisos ni datos.
Queda a criterio del Director si pide SDD por tocar el Studio.

## Pendiente de esta tarea

- Mirar la pantalla real antes de publicar, sobre todo el encabezado de grupo
  en móvil (el enlace baja a una segunda línea).
- PR #858 abierta, con revisión previa (el carril la marca por datos
  personales). Fusionar y publicar son del Director.

## Revisión independiente (2026-12-01)

CHANGES_REQUESTED sobre 0129ded14; atendido en el commit siguiente:

- BD-076 regla 6: el enlace va en azul (`--accion-text`) con subrayado fino,
  no en tinta con color solo al pasar el cursor.
- Área táctil: 44 px de alto hasta 640 px de ancho; 32 px en escritorio.
- Pruebas: el enlace en el detalle por cliente del contenedor y que el
  Shipping Mark ya no está dentro del botón del acordeón; se prueba href,
  nombre accesible y texto, no la clase.

## FUERA DE ALCANCE DETECTADO

Nada.
