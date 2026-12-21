# Handoff · SDD-0688 corte 10 · menú lateral y barra superior

Rama `SoftAgentes/0688-sidebar-topbar-desde-main` desde `8d9e834f7` (PR #822, piezas compartidas, sin fusionar). Dueño: Worker (subagente de Dir_DTD). Sin push ni PR.

## Hecho
- Producto: `StudioSidebar` (+ `.module.css`), `StudioTopbar`, `NotificationBell`, `mobile-navigation-dialog.ts`, clave `chrome.sidebar.open_menu` (es-VE y zh-CN).
- Prueba nueva: `__tests__/chrome-botones-type.test.tsx`, recortada (ver abajo).
- Conciliación con SDD-0709/0714: `git diff 8d9e834f7 5227e7bb2` sobre estos archivos contiene solo los cambios de 0688; main no los tocó desde la base de la cadena, por lo que se trajeron con `checkout` y se leyó cada hunk. Se conservan flotante cerrado y menú de usuario.
- Ajuste propio: guarda `typeof window.matchMedia !== "function"` en `StudioSidebar` (jsdom no lo define y las pruebas existentes del menú habrían fallado).
- Prueba: el conteo de grupos usa `GROUP_ORDER.length` en vez de 5; el tercer caso se redujo al botón del buscador porque chips y recientes necesitan `type="button"` de `GlobalSearchModal` (corte del buscador).

## Validación
NO EJECUTADO en local (PC con poca memoria, sin turno). Validación: CI de la PR.

## Riesgos para el CI
- Pruebas existentes `StudioSidebar-*` y `StudioTopbar-menu-usuario`: ahora hay un botón extra «Abrir menú» (oculto por CSS solo en móvil, presente en el DOM) y un `<>` fragmento; si alguna cuenta botones, puede fallar.
- `useDialogA11y` con `enabled` solo en móvil; no ejercitado en jsdom.

## Impacto documental
Adenda §15 de la spec 0688. Sin cambios en gobernanza de componentes.

## Correcciones de la revisión independiente
- `.mobileDialog` (CSS): se anulan `margin` y `padding` por defecto de `<dialog>`, se ancla a `inset-block-start/inset-inline-start: 0`, `height: 100dvh` y `box-sizing: border-box`; el panel queda pegado a la izquierda y sin segunda barra de desplazamiento.
- `StudioSidebar.tsx`: se quita `autoFocus` del botón «Cerrar» del diálogo móvil; `useDialogA11y` ya enfoca el `<dialog>` (`tabIndex={-1}`) al abrir, así que el foco queda dentro.

## Pendientes de esta tarea
- Recorrido móvil real (375 px) sin hacer.
- El botón «Abrir menú» no lleva `aria-controls` porque el diálogo no existe en el DOM mientras está cerrado.

## FUERA DE ALCANCE DETECTADO
- `GlobalSearchModal`: `type="button"` y manejo de error (cadena) pendientes en su corte.
- `claridad-t5e-contract`: cambio de Migas/Facturación, va con piezas o Facturación.
- `scripts/chrome-botones-fixture.mjs` y su fixture: banco manual, no traído.
- `PortalSidebar`/`PortalTopbar`/`BackSidebar`: cortes de Portal y Back.
