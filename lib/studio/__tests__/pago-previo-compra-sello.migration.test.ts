// @vitest-environment node
/**
 * 0584_pago_previo_compra · cierre de la espera tras la publicación de 541fc0209.
 *
 * La migración ya está aplicada y sellada; el `.sql` no se toca (el ledger
 * guarda sus bytes exactos). Este contrato comprueba que no vuelva a quedar
 * declarada como espera ni con degradación declarada.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const NOMBRE = "0584_pago_previo_compra";

describe("0584_pago_previo_compra · cierre de espera", () => {
  it("aplicada en producción: sin espera, sellada con identidad exacta y sin degradación declarada", () => {
    const lock = JSON.parse(
      readFileSync(resolve(ROOT, "supabase/migrations.lock.json"), "utf8"),
    ) as { selladas: Record<string, unknown> };
    const baseline = JSON.parse(
      readFileSync(resolve(ROOT, "supabase/migrations-baseline.json"), "utf8"),
    ) as { pendingBelowCutoff: Record<string, string> };
    const declarations = JSON.parse(
      readFileSync(resolve(ROOT, "supabase/pending-migration-symbol-declarations.json"), "utf8"),
    ) as { degradations?: Array<{ migration?: string }> };
    const bytes = readFileSync(resolve(ROOT, `supabase/migrations/${NOMBRE}.sql`)).length;

    expect(baseline.pendingBelowCutoff).not.toHaveProperty(NOMBRE);
    expect(lock.selladas[NOMBRE]).toMatchObject({
      bytes,
      md5: "c1379a49dd4bae74c326a29a0faed5bb",
      ledger: { forma: "exacta" },
    });
    expect((declarations.degradations ?? []).some((d) => d.migration === NOMBRE)).toBe(false);
  });
});
