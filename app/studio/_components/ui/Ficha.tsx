import type { CSSProperties } from "react";
import styles from "./Ficha.module.css";

export interface ParFicha {
  etiqueta: string;
  valor: string;
  /** Conserva saltos de línea de notas y otros textos ya autorizados. */
  multilinea?: boolean;
  monoespaciado?: boolean;
}

/** SDD-0688 F8 · propuesta CMP-01: solo texto ya filtrado por el consumidor.
 * No recibe registros, permisos, nombres de formulario ni controles arbitrarios.
 * El consumidor decide el formato, la unidad y el texto para datos ausentes.
 */
export function Ficha({ nombre, pares }: { nombre: string; pares: readonly ParFicha[] }) {
  return (
    <dl aria-label={nombre} className={styles.lecturas}>
      {pares.map(({ etiqueta, valor, multilinea, monoespaciado }) => {
        const estilo: CSSProperties = { margin: 0 };
        if (multilinea) estilo.whiteSpace = "pre-wrap";
        if (monoespaciado) estilo.fontFamily = "var(--f-mono)";
        return (
          <div key={etiqueta}>
            <dt className="studio-label">{etiqueta}</dt>
            <dd className="t-dato" style={estilo}>{valor}</dd>
          </div>
        );
      })}
    </dl>
  );
}
