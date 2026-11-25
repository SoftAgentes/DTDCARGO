import Link from "next/link";

/** SDD-0688 F15: estado local seguro; no recibe ni representa datos del recurso. */
export function EstadoNoDisponible() {
  return (
    <section aria-labelledby="studio-no-disponible-titulo" style={{ maxWidth: "var(--panel-md)", background: "var(--bg-surface)", color: "var(--ink)", margin: "var(--s-8) auto", padding: "var(--s-5)", overflowWrap: "anywhere" }}>
      <h1 id="studio-no-disponible-titulo" className="t-pantalla">Contenido no disponible</h1>
      <p style={{ color: "var(--ink-soft)", fontFamily: "var(--f-sans)" }}>
        No podemos mostrar este contenido. Puedes volver al inicio del Studio para continuar.
      </p>
      <Link href="/studio" prefetch={false} className="studio-btn studio-btn-ghost">Volver al Studio</Link>
    </section>
  );
}
