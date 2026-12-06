/** Traspaso síncrono del menú móvil a la búsqueda del mismo shell.
 * El cierre termina (incluidos foco y scroll) antes de montar la búsqueda.
 */
let cerrarMenu: (() => void) | undefined;

export function registrarCierreMenuMovil(cerrar: () => void) {
  cerrarMenu = cerrar;
  return () => { if (cerrarMenu === cerrar) cerrarMenu = undefined; };
}

export function cerrarMenuMovilAntesDeBuscar() {
  cerrarMenu?.();
}
