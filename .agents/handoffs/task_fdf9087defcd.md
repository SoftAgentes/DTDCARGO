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
