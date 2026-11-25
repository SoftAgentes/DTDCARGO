"use client";

import Link from "next/link";

/** El límite padre cubre el layout (app); no representa el error ni sus datos. */
export default function ErrorDeStudio({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" aria-labelledby="studio-error-titulo" style={{ maxWidth: "var(--panel-md)", background: "var(--bg-surface)", color: "var(--ink)", margin: "var(--s-8) auto", padding: "var(--s-5)", overflowWrap: "anywhere" }}>
      <h1 id="studio-error-titulo" className="t-pantalla">No pudimos cargar el Studio</h1>
      <p className="t-cuerpo">Puedes volver a intentar o ir al inicio del Studio para continuar.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-3)" }}>
        <button type="button" onClick={() => { reset(); window.location.reload(); }} className="studio-btn studio-btn-primary">Reintentar</button>
        <Link href="/studio" prefetch={false} className="studio-btn studio-btn-ghost">Volver al Studio</Link>
      </div>
    </section>
  );
}
