// @vitest-environment node
/**
 * SDD-0687 (addendum OV) · La migración 0575 corrida de verdad sobre
 * PostgreSQL embebido.
 *
 * El contrato `supabase/tests/0575_ov_facturas_moneda_y_tasa.test.sql` corre en
 * `verify` con Docker, pero el CI de calidad no tiene Docker. PGlite corre ese
 * MISMO contrato con los `.sql` reales inlineados (0413 y encima la 0575): lo
 * que se prueba es el texto que el runbook aplicará, no un doble.
 *
 * CONTROL ROJO: sin la 0575 la RPC no trae moneda ni tasa.
 * MUTANTES: cada uno cambia la 0575 y tiene que morir con la aserción que lo
 * caza; si muriera por otra, la prueba falla.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const CONTRACT = resolve(ROOT, "supabase/tests/0575_ov_facturas_moneda_y_tasa.test.sql");
const M0575 = "0575_ov_facturas_moneda_y_tasa.sql";
const FILE_0575 = readFileSync(resolve(ROOT, "supabase/migrations", M0575), "utf8").replace(/\r\n/g, "\n");
const SLOW = 120_000;
const ASERCIONES = 21;

const TRUE = /^(t|true|on|y|yes|1)$/i;
const FALSE = /^(f|false|off|n|no|0)$/i;

/** psql → SQL plano: \set, \if :{?v} / :v, \else, \endif e \ir. */
function inline(file: string, vars: Record<string, string>, replace: Record<string, string> = {}): string {
  const state = { ...vars };
  const out: string[] = [];
  const read = (path: string) => {
    const key = Object.keys(replace).find((name) => path.endsWith(name));
    return key ? replace[key] : readFileSync(path, "utf8");
  };
  function run(path: string) {
    const stack: { active: boolean; taken: boolean }[] = [];
    const active = () => stack.every((frame) => frame.active);
    for (const line of read(path).split(/\r?\n/)) {
      const meta = line.match(/^\\(\w+)\s*(.*)$/);
      if (!meta) {
        if (active()) out.push(line);
        continue;
      }
      const [, command, rest] = meta;
      if (command === "if") {
        let taken = false;
        if (active()) {
          const defined = rest.match(/^:\{\?(\w+)\}$/);
          const text = defined ? String(defined[1] in state)
            : rest.trim().startsWith(":") ? String(state[rest.trim().slice(1)]) : rest.trim();
          if (!TRUE.test(text) && !FALSE.test(text)) throw new Error("\\if no booleano: " + rest);
          taken = TRUE.test(text);
        }
        stack.push({ active: taken, taken });
      } else if (command === "else") {
        const frame = stack[stack.length - 1];
        frame.active = !frame.taken;
      } else if (command === "endif") {
        stack.pop();
      } else if (!active()) {
        continue;
      } else if (command === "set") {
        const [name, value] = rest.trim().split(/\s+/);
        if (name !== "ON_ERROR_STOP") state[name] = value;
      } else if (command === "ir") {
        run(resolve(dirname(path), rest.trim()));
      } else {
        throw new Error("metaorden psql no soportada: \\" + command);
      }
    }
    if (stack.length > 0) throw new Error("\\if sin cerrar en " + path);
  }
  run(file);
  return out.join("\n");
}

async function contract(options: { applyFix?: boolean; migration?: string } = {}) {
  const sql = inline(CONTRACT, { apply_fix: String(options.applyFix ?? true) },
    options.migration ? { [M0575]: options.migration } : {});
  const db = await pgliteLimpio();
  try {
    const results = await db.exec(sql);
    const rows = results.flatMap((result) => result.rows as Record<string, unknown>[]);
    const green = rows.map((row) => String(row.resultado ?? "")).find((text) => text.startsWith("TEST 0575 GREEN"));
    return { error: null as string | null, green };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error), green: undefined };
  } finally {
    await db.close();
  }
}

/** 0575 con un cambio que tiene que aparecer exactamente `veces` veces. */
function mutant(from: string, to: string, veces = 1): string {
  expect(FILE_0575.split(from), `apariciones de: ${from.slice(0, 90)}`).toHaveLength(veces + 1);
  return FILE_0575.split(from).join(to);
}

describe("0575 · facturas de la OV con moneda y tasa (contrato en PGlite)", () => {
  it("verde: el contrato pasa entero con la 0575 real", async () => {
    const { error, green } = await contract();
    expect(error).toBeNull();
    expect(green).toBe(`TEST 0575 GREEN: ${ASERCIONES} aserciones`);
  }, SLOW);

  it("rojo: sin la 0575 la RPC no trae moneda ni tasa", async () => {
    const { error } = await contract({ applyFix: false });
    expect(error).toContain("la RPC debía devolver lo de la 0413 más currency y fx_rate al final");
  }, SLOW);

  const MUTANTES: [nombre: string, from: string, to: string, muere: string, veces?: number][] = [
    ["la tasa sale siempre vacía",
      "i.currency::text, i.fx_rate::numeric", "i.currency::text, null::numeric",
      "la factura VES debía traer su moneda y su tasa"],
    ["la moneda sale siempre USD",
      "i.currency::text, i.fx_rate::numeric", "'USD'::text, i.fx_rate::numeric",
      "la factura VES debía traer su moneda y su tasa"],
    ["se pierde el filtro de tenant en las facturas",
      "on i.sales_order_id = so.id and i.tenant_id = v_tenant", "on i.sales_order_id = so.id",
      "debían salir 3 facturas"],
    ["se pierde el filtro de tenant en las órdenes",
      "and so.tenant_id = v_tenant and so.deleted_at is null", "and so.deleted_at is null",
      "el tenant B no debía ver facturas colgadas de una orden del A"],
    ["las facturas borradas vuelven",
      "      and i.deleted_at is null\n", "\n",
      "debían salir 3 facturas"],
    ["soporte entra sin override",
      "), v_role in ('commercial', 'operations', 'accounting'))", "), v_role in ('commercial', 'operations', 'accounting', 'support'))",
      "una identidad sin acceso ejecutó la RPC"],
    ["el override de revocación se ignora",
      "select o.can_view from public.studio_role_module_overrides as o", "select true from public.studio_role_module_overrides as o",
      "la revocación explícita del override se ignoró"],
    ["deja de ser SECURITY DEFINER",
      "stable\nsecurity definer\nset search_path = ''\nas $$", "stable\nsecurity invoker\nset search_path = ''\nas $$",
      "0575: sales_order_invoice_refs perdió SECURITY DEFINER"],
    ["anon puede ejecutarla",
      "grant execute on function public.sales_order_invoice_refs(uuid[]) to authenticated;",
      "grant execute on function public.sales_order_invoice_refs(uuid[]) to authenticated, anon;",
      "0575: ACL de sales_order_invoice_refs inválida"],
    ["se acepta un lote sin tope",
      "if pg_catalog.cardinality(p_sales_order_ids) > 500 then", "if pg_catalog.cardinality(p_sales_order_ids) > 5000 then",
      "un lote de más de 500 debía rechazarse"],
  ];

  it.each(MUTANTES)("mutante: %s", async (_nombre, from, to, muere, veces = 1) => {
    const { error } = await contract({ migration: mutant(from, to, veces) });
    expect(error).toContain(muere);
  }, SLOW);
});
