// @vitest-environment node
/**
 * SDD-0762 — contrato SQL formal de la 0606 (Reportes Memorizados en servidor)
 * corrido sobre PostgreSQL embebido (PGlite) con la migración REAL inlineada.
 *
 * CONTROL ROJO: sin la 0606 (reemplazada por SQL vacío) el contrato falla al
 * no existir las tablas/funciones. La 0606 NO está aplicada a producción.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const CONTRACT = resolve(ROOT, "supabase/tests/0606_reportes_memorizados.test.sql");
const MIGRATION = "0606_reportes_memorizados_servidor.sql";
function inline(file: string, replace: Record<string, string> = {}): string {
  const out: string[] = [];
  const source = (path: string) => {
    const key = Object.keys(replace).find((name) => path.replace(/\\/g, "/").endsWith(name));
    return key !== undefined ? replace[key] : readFileSync(path, "utf8");
  };
  function run(path: string) {
    for (const line of source(path).split(/\r?\n/)) {
      const meta = line.match(/^\\(\w+)\s*(.*)$/);
      if (!meta) {
        out.push(line);
      } else if (meta[1] === "ir") {
        run(resolve(dirname(path), meta[2].trim()));
      } else if (meta[1] !== "set") {
        throw new Error("metaorden psql no soportada: \\" + meta[1]);
      }
    }
  }
  run(file);
  return out.join("\n");
}

async function correr(replace: Record<string, string> = {}) {
  const db = await pgliteLimpio();
  try {
    const results = await db.exec(inline(CONTRACT, replace));
    const rows = results.flatMap((r) => r.rows as Record<string, unknown>[]);
    const green = rows.map((row) => String(row.resultado ?? "")).find((t) => t.startsWith("TEST 0606"));
    return { error: null as string | null, green };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error), green: undefined };
  } finally {
    await db.close();
  }
}

describe("contrato SQL 0606 · persistencia de Reportes Memorizados", () => {
  it("pasa con la migración real (tablas, RLS, triggers, helpers y revocación fail-closed)", async () => {
    const r = await correr();
    expect(r.error).toBeNull();
    expect(r.green).toMatch(/^TEST 0606 GREEN: \d+ aserciones$/);
    const aserciones = Number(r.green!.match(/(\d+)/)?.[1] ?? 0);
    expect(aserciones).toBeGreaterThanOrEqual(30);
  }, 120_000);

  it("control rojo: sin la 0606 el contrato falla", async () => {
    const r = await correr({ [MIGRATION]: "-- ausente\n" });
    expect(r.error).toBeTruthy();
    expect(r.green).toBeUndefined();
  }, 120_000);
});
