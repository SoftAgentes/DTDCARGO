"use client";

import Link from "next/link";
import { EncabezadoPagina } from "./_components/ui/EncabezadoPagina";

/** El límite padre cubre el layout (app); no representa el error ni sus datos. */
export default function ErrorDeStudio({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" aria-labelledby="studio-error-titulo" style={{ maxWidth: "var(--panel-md)", background: "var(--bg-surface)", color: "var(--ink)", margin: "var(--s-8) auto", padding: "var(--s-5)", overflowWrap: "anywhere" }}>
      <EncabezadoPagina
        titulo={<span id="studio-error-titulo">No pudimos cargar el Studio</span>}
        subtitulo="Puedes volver a intentar o ir al inicio del Studio para continuar."
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-3)" }}>
        <button type="button" onClick={() => { reset(); window.location.reload(); }} className="studio-btn studio-btn-primary">Reintentar</button>
        <Link href="/studio" prefetch={false} className="studio-btn studio-btn-ghost">Volver al Studio</Link>
      </div>
    </section>
  );
}
