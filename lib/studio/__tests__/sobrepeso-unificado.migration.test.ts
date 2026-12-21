// @vitest-environment node
/**
 * SDD-0732 · Regla única de sobrepeso (1.000 kg/m³ incluidos y $2/kg de
 * exceso) en PostgreSQL embebido (PGlite), aplicando las migraciones REALES
 * 0496 y 0602.
 *
 * Comprueba:
 *  - las tarifas congeladas antes de la 0602 conservan included_kg_per_cbm,
 *    excess_weight_kg y amount_to_invoice (incluidos los contenedores 59 y 64,
 *    que son excel_yiwu y no se tocan);
 *  - las recepciones nuevas cobran el exceso a $2/kg con la fórmula
 *    greatest(round(cbm * per_cbm, 2) + exceso * 2, min_charge);
 *  - el mínimo sigue siendo piso también cuando hay exceso;
 *  - sin exceso el monto es solo CBM × tarifa (con piso);
 *  - 1.000 kg/m³ es la regla (ya no excepción) y 500 solo se acepta como
 *    parámetro legado normalizándose a 1000;
 *  - amount_to_invoice quedó protegida por el guardián;
 *  - los defaults de calculator_settings pasan a 1000 y 2 sin tocar filas.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SCHEMA = readFileSync(resolve(ROOT, "supabase/tests/_0496_tarifa_congelada_schema.sql"), "utf8");
const MIG_0496 = readFileSync(resolve(ROOT, "supabase/migrations/0496_tarifa_congelada_por_embarque.sql"), "utf8");
const MIG_0602 = readFileSync(resolve(ROOT, "supabase/migrations/0602_sobrepeso_unificado_0732.sql"), "utf8");
const CONTRACT = readFileSync(resolve(ROOT, "supabase/tests/0496_tarifa_congelada_por_embarque.test.sql"), "utf8");
const AUDIT_BEGIN = "-- SDD0571_AUDIT_FIXTURE_BEGIN";
const AUDIT_END = "-- SDD0571_AUDIT_FIXTURE_END";
if (CONTRACT.split(AUDIT_BEGIN).length !== 2 || CONTRACT.split(AUDIT_END).length !== 2) {
  throw new Error("Fixture de auditoría 0496 ausente o duplicada");
}
const AUDIT = CONTRACT.split(AUDIT_BEGIN)[1].split(AUDIT_END)[0];
const SLOW = 120_000;

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = U(1);
const ADMIN = U(2);
const WAREHOUSE = U(3);
const ACCOUNTING = U(4);
const CLIENT = U(10);
const HOUSE = U(20);
const RATE = U(30);

const RECEIPTS = {
  oldEstimado: U(100),
  cont59: U(101),
  cont64: U(102),
  oldExcepcion1000: U(103),
  nuevoExceso: U(110),
  nuevoMinimo: U(111),
  nuevoSinExceso: U(112),
  nuevoLegado500: U(113),
} as const;

const FIXTURE = `
insert into public.tenants (id, slug, display_name) values ('${T}', 't-0732', 'T 0732');
insert into auth.users (id) values ('${ADMIN}'), ('${WAREHOUSE}'), ('${ACCOUNTING}');
insert into public.user_tenants (user_id, tenant_id, role) values
  ('${ADMIN}', '${T}', 'admin'),
  ('${WAREHOUSE}', '${T}', 'warehouse'),
  ('${ACCOUNTING}', '${T}', 'accounting');
insert into public.price_books (id, tenant_id, aliado_id, name, is_house) values
  ('${HOUSE}', '${T}', null, 'Casa', true);
insert into public.rates (id, tenant_id, service, destination, per_cbm, min_charge, price_book_id) values
  ('${RATE}', '${T}', 'puerta_a_puerta_DDP', 'Valencia', 850, 50, '${HOUSE}');
insert into public.clients (id, tenant_id, markbox, name) values
  ('${CLIENT}', '${T}', 'DTD-0001', 'Cliente');
insert into public.warehouse_receipts_cn
  (id, tenant_id, receipt_code, client_markbox, is_orphan, total_cbm, total_weight_kg, destination_city)
values
  ('${RECEIPTS.oldEstimado}', '${T}', 'WR-OLD-EST', 'DTD-0001', false, 2.5, 1400, 'Valencia'),
  ('${RECEIPTS.cont59}', '${T}', 'C-59', 'DTD-0001', false, 10, 12000, 'Valencia'),
  ('${RECEIPTS.cont64}', '${T}', 'C-64', 'DTD-0001', false, 8.5, 9100.25, 'Valencia'),
  ('${RECEIPTS.oldExcepcion1000}', '${T}', 'WR-OLD-1000', 'DTD-0001', false, 2, 2600, 'Valencia'),
  ('${RECEIPTS.nuevoExceso}', '${T}', 'WR-NEW-EXCESO', 'DTD-0001', false, 2.5, 2900, 'Valencia'),
  ('${RECEIPTS.nuevoMinimo}', '${T}', 'WR-NEW-MIN', 'DTD-0001', false, 0.01, 20, 'Valencia'),
  ('${RECEIPTS.nuevoSinExceso}', '${T}', 'WR-NEW-SIN', 'DTD-0001', false, 2, 2000, 'Valencia'),
  ('${RECEIPTS.nuevoLegado500}', '${T}', 'WR-NEW-500', 'DTD-0001', false, 2, 2400, 'Valencia');

-- Tabla mínima del calculador para comprobar sus defaults (no toca filas).
create table public.calculator_settings (
  tenant_id uuid primary key,
  peso_incluido_kg numeric(10,2) not null default 500,
  recargo_excedente_kg numeric(10,2) not null default 1
);
insert into public.calculator_settings (tenant_id, peso_incluido_kg, recargo_excedente_kg)
values ('${T}', 777, 9);
`;

type Row = Record<string, unknown>;

async function asRole<T>(db: PGlite, role: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}

async function congelar(
  db: PGlite,
  actor: string,
  args: {
    receipt: string;
    source: string;
    rate?: string;
    quote?: string;
    perCbm?: number;
    minCharge?: number;
    service?: string;
    includedKg?: number;
    reason?: string;
    dryRun?: boolean;
  },
): Promise<Row> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [actor]);
  return asRole(db, "authenticated", async () => {
    const result = await db.query<Row>(
      `select * from public.congelar_tarifa_recepcion(
         p_receipt_id => $1::uuid,
         p_source => $2::text,
         p_rate_id => $3::uuid,
         p_quote_id => $4::uuid,
         p_per_cbm => $5::numeric,
         p_min_charge => $6::numeric,
         p_service => coalesce($7::text, 'puerta_a_puerta_DDP')::public.shipment_service,
         p_included_kg_per_cbm => coalesce($8::integer, 1000),
         p_reason => $9::text,
         p_dry_run => coalesce($10::boolean, false)
       )`,
      [
        args.receipt,
        args.source,
        args.rate ?? null,
        args.quote ?? null,
        args.perCbm ?? null,
        args.minCharge ?? null,
        args.service ?? null,
        args.includedKg ?? null,
        args.reason ?? null,
        args.dryRun ?? false,
      ],
    );
    return result.rows[0];
  });
}

/** Llama la RPC usando el default real de p_included_kg_per_cbm (sin pasarlo). */
async function congelarConDefault(db: PGlite, actor: string, receipt: string, dryRun = false): Promise<Row> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [actor]);
  return asRole(db, "authenticated", async () => {
    const result = await db.query<Row>(
      `select * from public.congelar_tarifa_recepcion(
         p_receipt_id => $1::uuid,
         p_source => 'tarifario',
         p_rate_id => $2::uuid,
         p_dry_run => $3::boolean
       )`,
      [receipt, RATE, dryRun],
    );
    return result.rows[0];
  });
}

async function tarifas(db: PGlite, receiptIds: string[]): Promise<Record<string, Record<string, string | number>>> {
  const result = await db.query<Record<string, unknown>>(
    `select receipt_id::text as receipt_id, source, per_cbm::text as per_cbm,
            min_charge::text as min_charge, included_kg_per_cbm,
            amount_to_invoice::text as amount_to_invoice,
            excess_weight_kg::text as excess_weight_kg,
            weight_kg::text as weight_kg, cbm::text as cbm
     from public.shipment_rate_snapshots
     where receipt_id = any($1::uuid[])
     order by receipt_id`,
    [receiptIds],
  );
  return Object.fromEntries(result.rows.map((row) => [String(row.receipt_id), row as Record<string, string | number>]));
}

describe("SDD-0732 · regla única de sobrepeso (PGlite)", () => {
  it("protege las tarifas viejas y cobra 1.000 kg/m³ + $2/kg en las nuevas", async () => {
    const db = new PGlite();
    try {
      await db.exec(SCHEMA + "\n" + AUDIT + "\n" + MIG_0496 + "\n" + FIXTURE);

      // Tarifas congeladas ANTES de la 0602, con la regla vieja (500 por defecto).
      const oldEstimado = await congelar(db, WAREHOUSE, {
        receipt: RECEIPTS.oldEstimado, source: "tarifario", rate: RATE, includedKg: 500,
      });
      expect(Number(oldEstimado.amount_to_invoice)).toBe(2125);
      expect(Number(oldEstimado.excess_weight_kg)).toBe(150);
      expect(Number(oldEstimado.included_kg_per_cbm)).toBe(500);

      const cont59 = await congelar(db, ADMIN, {
        receipt: RECEIPTS.cont59, source: "excel_yiwu", perCbm: 100, minCharge: 0,
        includedKg: 500, reason: "Excel de Yiwu, contenedor 59",
      });
      expect(Number(cont59.amount_to_invoice)).toBe(1000);
      expect(Number(cont59.excess_weight_kg)).toBe(7000);

      const cont64 = await congelar(db, ADMIN, {
        receipt: RECEIPTS.cont64, source: "excel_yiwu", perCbm: 133.33, minCharge: 0,
        includedKg: 500, reason: "Excel de Yiwu, contenedor 64",
      });
      expect(Number(cont64.amount_to_invoice)).toBe(1133.31);
      expect(Number(cont64.excess_weight_kg)).toBe(4850.25);

      const old1000 = await congelar(db, ADMIN, {
        receipt: RECEIPTS.oldExcepcion1000, source: "tarifario", rate: RATE,
        includedKg: 1000, reason: "Excepción pactada por contenedor",
      });
      expect(Number(old1000.amount_to_invoice)).toBe(1700);
      expect(Number(old1000.excess_weight_kg)).toBe(600);

      const antes = await tarifas(db, [
        RECEIPTS.oldEstimado, RECEIPTS.cont59, RECEIPTS.cont64, RECEIPTS.oldExcepcion1000,
      ]);
      expect(antes[RECEIPTS.cont59]).toMatchObject({
        source: "excel_yiwu", per_cbm: "100.00", included_kg_per_cbm: 500,
        amount_to_invoice: "1000.00", excess_weight_kg: "7000.00",
      });
      expect(antes[RECEIPTS.cont64]).toMatchObject({
        source: "excel_yiwu", per_cbm: "133.33", included_kg_per_cbm: 500,
        amount_to_invoice: "1133.31", excess_weight_kg: "4850.25",
      });

      await db.exec(MIG_0602);

      // 1. Las filas viejas (59, 64 incluidos) quedan exactamente iguales.
      const despues = await tarifas(db, [
        RECEIPTS.oldEstimado, RECEIPTS.cont59, RECEIPTS.cont64, RECEIPTS.oldExcepcion1000,
      ]);
      expect(despues).toEqual(antes);

      // 2. La columna dejó de ser generada y el default de included es 1000.
      const col = await db.query<Row>(
        `select is_generated, is_nullable from information_schema.columns
         where table_schema = 'public' and table_name = 'shipment_rate_snapshots'
           and column_name = 'amount_to_invoice'`,
      );
      expect(col.rows[0]).toMatchObject({ is_generated: "NEVER", is_nullable: "NO" });
      const def = await db.query<Row>(
        `select column_default from information_schema.columns
         where table_schema = 'public' and table_name = 'shipment_rate_snapshots'
           and column_name = 'included_kg_per_cbm'`,
      );
      expect(String(def.rows[0].column_default)).toContain("1000");

      // 3. Defaults de calculator_settings: fila existente intacta, nuevas nacen 1000/2.
      const existente = await db.query<Row>(
        "select peso_incluido_kg::text as kg, recargo_excedente_kg::text as rec from public.calculator_settings where tenant_id = $1",
        [T],
      );
      expect(existente.rows[0]).toEqual({ kg: "777.00", rec: "9.00" });
      const nueva = await db.query<Row>(
        "insert into public.calculator_settings (tenant_id) values ($1::uuid) returning peso_incluido_kg::text as kg, recargo_excedente_kg::text as rec",
        [U(99)],
      );
      expect(nueva.rows[0]).toEqual({ kg: "1000.00", rec: "2.00" });

      // 4. Vista previa y congelación nueva: 2,5 m³, 2.900 kg → exceso 400 kg.
      //    base 2,5 × 850 = 2125; exceso 400 × $2 = 800; total 2925.
      const preview = await congelarConDefault(db, WAREHOUSE, RECEIPTS.nuevoExceso, true);
      expect(preview.id).toBeNull();
      expect(Number(preview.included_kg_per_cbm)).toBe(1000);
      expect(Number(preview.excess_weight_kg)).toBe(400);
      expect(Number(preview.amount_to_invoice)).toBe(2925);

      const nuevo = await congelarConDefault(db, WAREHOUSE, RECEIPTS.nuevoExceso);
      expect(nuevo.id).not.toBeNull();
      expect(Number(nuevo.included_kg_per_cbm)).toBe(1000);
      expect(Number(nuevo.excess_weight_kg)).toBe(400);
      expect(Number(nuevo.amount_to_invoice)).toBe(2925);

      // 5. Mínimo de tarifa: 0,01 m³ × 850 = 8,50; exceso 20 − 10 = 10 kg → $20;
      //    8,50 + 20 = 28,50 < 50 → se cobra el mínimo de 50.
      const minimo = await congelarConDefault(db, WAREHOUSE, RECEIPTS.nuevoMinimo);
      expect(Number(minimo.included_kg_per_cbm)).toBe(1000);
      expect(Number(minimo.excess_weight_kg)).toBe(10);
      expect(Number(minimo.amount_to_invoice)).toBe(50);

      // 6. Sin exceso: 2 m³, 2.000 kg = exactamente 1.000 kg/m³ → 2 × 850 = 1700.
      const sinExceso = await congelarConDefault(db, WAREHOUSE, RECEIPTS.nuevoSinExceso);
      expect(Number(sinExceso.included_kg_per_cbm)).toBe(1000);
      expect(Number(sinExceso.excess_weight_kg)).toBe(0);
      expect(Number(sinExceso.amount_to_invoice)).toBe(1700);

      // 7. El parámetro legado 500 no crea un segundo umbral: normaliza a 1000.
      const legado = await congelar(db, WAREHOUSE, {
        receipt: RECEIPTS.nuevoLegado500, source: "tarifario", rate: RATE, includedKg: 500,
      });
      expect(Number(legado.included_kg_per_cbm)).toBe(1000);
      expect(Number(legado.excess_weight_kg)).toBe(400);
      expect(Number(legado.amount_to_invoice)).toBe(2500); // 2 × 850 + 400 × 2

      // 8. Otro peso se sigue rechazando.
      await expect(congelar(db, WAREHOUSE, {
        receipt: RECEIPTS.nuevoLegado500, source: "tarifario", rate: RATE, includedKg: 800,
        reason: "Cambio de prueba suficientemente largo",
      })).rejects.toThrow(/TARIFA_PESO_INVALIDO/);

      // 9. El guardián impide cambiar amount_to_invoice ahora que es columna normal.
      await asRole(db, "service_role", async () => {
        await expect(
          db.query(
            "update public.shipment_rate_snapshots set amount_to_invoice = amount_to_invoice + 1 where receipt_id = $1::uuid returning id",
            [RECEIPTS.nuevoExceso],
          ),
        ).rejects.toThrow(/TARIFA_INMUTABLE/);
      });

      // 10. Aplicada dos veces, la segunda aborta en el preflight.
      await expect(db.exec(MIG_0602)).rejects.toThrow(/0602 abortado/);
    } finally {
      await db.close();
    }
  }, SLOW);

  it("control rojo: sin 0496 el preflight de 0602 aborta antes de tocar nada", async () => {
    const db = new PGlite();
    try {
      await db.exec(SCHEMA + "\n" + AUDIT);
      await expect(db.exec(MIG_0602)).rejects.toThrow(/0602 requiere public\.shipment_rate_snapshots/);
    } finally {
      await db.close();
    }
  }, SLOW);
});
