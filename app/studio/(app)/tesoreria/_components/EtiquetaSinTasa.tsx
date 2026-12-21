import { ETIQUETA_SIN_TASA } from "./monto-en-usd";

/**
 * «Sin tasa» debajo de un monto que va en su moneda original porque el
 * documento no tiene tasa guardada (decisión de Sam del 2026-12-01).
 */
export function EtiquetaSinTasa() {
  return (
    <span
      data-sin-tasa
      style={{
        display: "block",
        font: "600 9.5px/1 var(--f-sans)",
        color: "var(--warning)",
        marginTop: 2,
      }}
    >
      {ETIQUETA_SIN_TASA}
    </span>
  );
}
