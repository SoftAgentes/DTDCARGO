import { StudioSidebar } from "../../app/studio/(app)/_components/StudioSidebar";
import { FEATURE_FLAG_DEFAULTS } from "../../lib/studio/feature-flags-types";

const params = new URLSearchParams(location.search);
localStorage.setItem("studio_sidebar_collapsed", params.get("collapsed") === "1" ? "1" : "0");
localStorage.setItem("studio_sb_w", params.get("width") ?? "248");
document.documentElement.dataset.theme = params.get("theme") ?? "light";
document.documentElement.dataset.density = params.get("density") ?? "comfortable";

export function ChromeBotonesFixture() {
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <StudioSidebar role="admin" featureFlags={FEATURE_FLAG_DEFAULTS} />
      <main style={{ padding: 24, flex: 1, minWidth: 0 }}>
        <h1>Banco local de botones del menú lateral</h1>
        <p>Solo datos ficticios. Sin conexiones ni acciones reales.</p>
        <button type="button" className="studio-btn studio-btn-ghost" style={{ maxWidth: "100%", whiteSpace: "normal" }}>Objetivo vecino de prueba</button>
      </main>
    </div>
  );
}
