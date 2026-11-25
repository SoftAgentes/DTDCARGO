# Back: delta de hover en controles exactos

Owner worker-06929347-back-hover; sesión 06929347-64e8-4e83-b9fa-881bacde1d8c.
Rama SoftAgentes/rebrand-0686-back-colores, base e1450908a.

## OBJETIVO ORIGINAL / allowlist exacta antes de editar

- `app/back/(app)/_components/BackSidebar.tsx`: retirar solo background inline
  de back-signout, conservando acción, tipo, texto y estilos restantes.
- `app/back/(auth)/login/page.tsx`: retirar solo background inline de back-reveal.
- `app/back/back.css`: reposo transparente explícito en esas dos clases.
- `.agents/handoffs/task_fdf9087defcd.md`: evidencia de comparación y cierre.
- `docs/specs/0686-rebrand-color-accion-azul/spec.md`: trazabilidad del ajuste.

Hallazgo reproducible por cascada: ambos background inline anulaban el hover
del CSS; el banco anterior midió navegación en sidebar y no exigió que esos
dos fondos cambiaran respecto al reposo. No se presume hover validado por un
contraste o una captura estática.

## Reserva

Edición estática autorizada ahora. Cualquier navegador esperará al relevo de
Costing zoom ctx_86f80d64d984 o hueco físico confirmado, sin desplazar Gastos
móviles ni QR. Estado de medición: NO EJECUTADO hasta recibir ese relevo.

## COMPLETADO

Producto 9b1f76b4b333237f8b94cf3428528da9629270c2: dos backgrounds inline
retirados y reposo transparente en CSS. Acción, tipo, texto y otros estilos intactos.

## VALIDACIÓN

Tras relevo físico Costing msg_47557fe4cbdd, banco de componentes reales SSR y
CSS real heredado de Back frente a e1450908a: 16 estados en 1280/390 px, reveal
normal/mostrando/disabled y signout. Seis pares habilitados y dos disabled.

- PASÓ reposo exacto transparente en ambos controles.
- PASÓ defecto de base reproducido: el inline conserva fondo transparente
  incluso al activar el pseudoestado CSS sobre el control exacto.
- PASÓ candidato: hover computado rgba(255,255,255,0.08) distinto del reposo.
- PASÓ reveal disabled=true: conserva fondo transparente, color y opacidad;
  :not(:disabled) excluye el relleno. Cursor pointer previo sin cambios.
- PASÓ igualdad de texto, geometría, color/opacidad/cursor de reposo,
  disabled, aria-label y type. Mínimo contraste en hover habilitado 5,0066:1.
- PASÓ cero red, sin cuentas/credenciales/acciones. diff --check pasó.
  Sin verify/build ni corridas globales.

## Límite explícito del instrumento

Chromium headless no activó :hover por puntero: hover() y mouse al centro
llegaban al SVG por elementFromPoint, pero matches(':hover') seguía false.
Se usó CDP CSS.forcePseudoState sobre el nodeId exacto de cada botón. No se
declara transición nativa de puntero medida. El assert fuerte exige el fondo
computado y, en disabled, su invariancia; no se usa nav como sustituto.
El motor CSS aplica el pseudoestado forzado aunque matches(':hover') siga false;
el recibo conserva ambos datos. No se modificó CSS ni se añadieron clases de
prueba al producto. Puntero nativo queda NO VERIFICADO; cascada y disabled medidos.

## Evidencia y recursos

`%LOCALAPPDATA%/DTD-rebrand-evidencia/0686-back-hover-worker/`: hover.cjs,
recibo.json con reposo/nativeHover/hover, resumen.json, hashes.json SHA-256 y
16 capturas. Producto medido 9b1f76b4b333237f8b94cf3428528da9629270c2.
Navegador/contexto cerrados por finally, sin servidor, puertos o procesos propios
pendientes. Avisos de cesión: integrador msg_d747c1c0cab9, Admin msg_c55953baac8f
y Costing msg_3cfbb93c9338. Orden actualizado respetado: Back/Calendario portable,
verify exclusivo, suplemento Costing y Admin. Después solo cierre estático.

## COMMITS / PR / BRANCH

Producto y cierre documental selectivos en la rama hija de Back. Sin push,
PR, merge ni publicación. El cierre documental no cambia el producto medido.

## PENDIENTES DE ESTA TAREA

Relectura del Director. Si requiere puntero nativo en otro navegador, coordinar
un control separado sin ocupar de nuevo la ventana cedida ni ocultar el límite.

## FUERA DE ALCANCE DETECTADO

Ninguno absorbido; no se editan controles o estilos disabled ajenos.

## HANDOFF AL DIRECTOR

Comparar contra e1450908a; recibo prueba seis deltas y dos exclusiones disabled
en el motor CSS, no auth ni la transición nativa que no activó este instrumento.
