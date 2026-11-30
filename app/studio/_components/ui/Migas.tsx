import Link from "next/link";
import styles from "./Migas.module.css";

/** F16 · proposed: el consumidor resuelve autorización y contexto del padre. */
export function Migas({ padre, actual }: {
  padre: Readonly<{ etiqueta: string; href: string }>;
  actual: string;
}) {
  return (
    <nav aria-label="Ruta de navegación" className={styles.ruta}>
      <ol className={styles.lista}>
        <li className={styles.item}>
          <Link href={padre.href} className={styles.enlace}>{padre.etiqueta}</Link>
        </li>
        <li className={styles.actual}>
          <span aria-hidden="true" className={styles.separador}>/</span>
          <span aria-current="page" className={styles.texto}>{actual}</span>
        </li>
      </ol>
    </nav>
  );
}
