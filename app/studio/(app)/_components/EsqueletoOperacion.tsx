import styles from "./OperacionCargando.module.css";

export type FormaCarga = "list" | "board" | "detail" | "document" | "form" | "dashboard" | "warehouse" | "pairs";

/** Composición privada de fallbacks de ruta; no lee datos ni reemplaza el shell. */
export function EsqueletoOperacion({ forma }: { forma: FormaCarga }) {
  const cards = forma === "dashboard" ? 4 : forma === "warehouse" ? 3 : forma === "list" ? 3 : 0;
  return (
    <section className={styles.root} aria-label="Contenido en carga" aria-busy="true" data-loading-shape={forma}>
      <span className={styles.srOnly} role="status">Cargando contenido…</span>
      <div aria-hidden="true" className={styles.structure}>
        <div className={styles.heading}><Block /><Block /></div>
        {cards > 0 && <div className={styles.cards}>{Array.from({ length: cards }, (_, i) => <div className={styles.card} key={i}><Block /><Block /></div>)}</div>}
        {(forma === "list" || forma === "warehouse" || forma === "document") && <>
          {forma !== "document" && <div className={styles.toolbar}><Block /><Block /></div>}
          <div className={styles.table}>{Array.from({ length: 6 }, (_, row) => <div className={styles.row} key={row}>{Array.from({ length: 4 }, (_, col) => <Block key={col} />)}</div>)}</div>
        </>}
        {forma === "board" && <div className={styles.board}>{[0, 1, 2, 3].map(i => <div className={styles.column} key={i}><Block />{[0, 1, 2].map(j => <div className={styles.card} key={j}><Block /><Block /></div>)}</div>)}</div>}
        {(forma === "detail" || forma === "form" || forma === "pairs") && <div className={styles.fields}>{Array.from({ length: forma === "pairs" ? 4 : 6 }, (_, i) => <div className={styles.card} key={i}><Block /><Block /></div>)}</div>}
        {forma === "dashboard" && <div className={styles.fields}>{[0, 1, 2, 3].map(i => <div className={styles.widget} key={i}><Block /><Block /><Block /></div>)}</div>}
      </div>
    </section>
  );
}

function Block() { return <div className={styles.block} />; }
