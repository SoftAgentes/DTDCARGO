// @vitest-environment node
/**
 * SDD-0732 · Regla de sobrepeso configurable (calculator_settings) en PGlite,
 * aplicando las migraciones REALES 0496 y 0602.
 *
 * Cubre:
 *  - configuración por defecto (1.000 kg/m³ y $2/kg) y configuración editada;
 *  - la fórmula max(CBM × tarifa + exceso × precio_configurado, min_charge);
 *  - congelación automática de recepción y consolidado (cliente → público,
 *    incluido el fallback público sin destino);
 *  - tarifa del cliente (propia) vs precio público;
 *  - que lo ya congelado (incluidos contenedores 59 y 64) no cambia al editar
 *    la configuración ni al volver a llamar la automática;
 *  - amount_to_invoice protegida por el guardián y defaults de calculator_settings.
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
// El fixture de 0496 es anterior a 0267: actor_id es nullable para 'system'.
const AUDIT = CONTRACT.split(AUDIT_BEGIN)[1].split(AUDIT_END)[0]
  .replace("actor_id uuid not null", "actor_id uuid");
const SLOW = 120_000;

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = U(1);
const ADMIN = U(2);
const WAREHOUSE = U(3);
const ACCOUNTING = U(4);
const CLIENT = U(10);
const CLIENT_PROPIO = U(11);
const ALIADO = U(12);
const HOUSE = U(20);
const BOOK_PROPIO = U(21);
const RATE = U(30);
const RATE_PUBLICA_DDP = U(31);
const RATE_PUBLICA_CONSOLIDADO = U(32);
const RATE_PROPIA = U(33);

const RECEIPTS = {
  oldEstimado: U(100),
  cont59: U(101),
  cont64: U(102),
  oldExcepcion1000: U(103),
  nuevoExceso: U(110),
  nuevoMinimo: U(111),
  nuevoSinExceso: U(112),
  nuevoLegado500: U(113),
  nuevoPublico: U(114),
  autoDefault: U(120),
  autoCliente: U(121),
  autoPublicoSinDestino: U(122),
  autoConsolidado: U(123),
  autoEditada: U(124),
} as const;

const FIXTURE = `
alter table public.rates
  add column is_public boolean not null default false,
  add column status text not null default 'published',
  add column public_calc_modo text not null default 'ddp',
  add column valid_from date,
  add column updated_at timestamptz not null default now();
alter table public.warehouse_receipts_cn add column sales_order_id uuid;
create table public.sales_orders (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  quote_id uuid references public.quotes(id),
  deleted_at timestamptz
);

insert into public.tenants (id, slug, display_name) values ('${T}', 't-0732', 'T 0732');
insert into auth.users (id) values ('${ADMIN}'), ('${WAREHOUSE}'), ('${ACCOUNTING}');
insert into public.user_tenants (user_id, tenant_id, role) values
  ('${ADMIN}', '${T}', 'admin'),
  ('${WAREHOUSE}', '${T}', 'warehouse'),
  ('${ACCOUNTING}', '${T}', 'accounting');
insert into public.aliados (id, tenant_id) values ('${ALIADO}', '${T}');
insert into public.price_books (id, tenant_id, aliado_id, name, is_house) values
  ('${HOUSE}', '${T}', null, 'Casa', true),
  ('${BOOK_PROPIO}', '${T}', '${ALIADO}', 'Cliente propio', false);
insert into public.rates
  (id, tenant_id, service, destination, per_cbm, min_charge, price_book_id,
   is_public, status, public_calc_modo)
values
  ('${RATE}', '${T}', 'puerta_a_puerta_DDP', 'Valencia', 850, 50, '${HOUSE}', false, 'published', 'ddp'),
  ('${RATE_PUBLICA_DDP}', '${T}', 'puerta_a_puerta_DDP', 'Público DDP', 900, 60, '${HOUSE}', true, 'published', 'ddp'),
  ('${RATE_PUBLICA_CONSOLIDADO}', '${T}', 'consolidado_lcl', 'Puerto en Venezuela', 580, null, '${HOUSE}', true, 'published', 'consolidado'),
  ('${RATE_PROPIA}', '${T}', 'puerta_a_puerta_DDP', 'Valencia', 700, 30, '${BOOK_PROPIO}', false, 'published', 'ddp');
insert into public.clients (id, tenant_id, markbox, name, aliado_id) values
  ('${CLIENT}', '${T}', 'DTD-0001', 'Cliente directo', null),
  ('${CLIENT_PROPIO}', '${T}', 'DTD-0002', 'Cliente con lista propia', '${ALIADO}');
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
  ('${RECEIPTS.nuevoLegado500}', '${T}', 'WR-NEW-500', 'DTD-0001', false, 2, 2400, 'Valencia'),
  ('${RECEIPTS.nuevoPublico}', '${T}', 'WR-NEW-PUB', 'DTD-0001', false, 1, 500, 'Valencia'),
  ('${RECEIPTS.autoDefault}', '${T}', 'WR-AUTO-DEF', 'DTD-0001', false, 2.5, 2900, 'Valencia'),
  ('${RECEIPTS.autoCliente}', '${T}', 'WR-AUTO-CLI', 'DTD-0002', false, 2, 2900, 'Valencia'),
  ('${RECEIPTS.autoPublicoSinDestino}', '${T}', 'WR-AUTO-SIND', 'DTD-0002', false, 2, 2900, null),
  ('${RECEIPTS.autoConsolidado}', '${T}', 'WR-AUTO-CONS', 'DTD-0002', false, 2, 2900, 'Valencia'),
  ('${RECEIPTS.autoEditada}', '${T}', 'WR-AUTO-EDIT', 'DTD-0001', false, 2.5, 2900, 'Valencia');

-- Tabla mínima del calculador: la configuración vigente parte de los defaults.
create table public.calculator_settings (
  tenant_id uuid primary key,
  peso_incluido_kg numeric(10,2) not null default 500,
  recargo_excedente_kg numeric(10,2) not null default 1
);
insert into public.calculator_settings (tenant_id, peso_incluido_kg, recargo_excedente_kg)
values ('${T}', 1000, 2);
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

/** Congelación automática (service_role): la usa el servidor al recibir/consolidar. */
async function automatica(
  db: PGlite,
  receipt: string,
  service: string = "puerta_a_puerta_DDP",
): Promise<Row | undefined> {
  return asRole(db, "service_role", async () => {
    const result = await db.query<Row>(
      `select * from public.congelar_tarifa_recepcion_automatica($1::uuid, $2::public.shipment_service)`,
      [receipt, service],
    );
    return result.rows[0];
  });
}

async function tarifas(db: PGlite, receiptIds: string[]): Promise<Record<string, Record<string, string | number>>> {
  const result = await db.query<Record<string, unknown>>(
    `select receipt_id::text as receipt_id, source, rate_origin, service, per_cbm::text as per_cbm,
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

describe("SDD-0732 · regla configurable y congelación automática (PGlite)", () => {
  it("config por defecto/editada, recepción y consolidado automáticos, cliente vs público y filas viejas intactas", async () => {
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

      const viejas = [RECEIPTS.oldEstimado, RECEIPTS.cont59, RECEIPTS.cont64, RECEIPTS.oldExcepcion1000];
      const antes = await tarifas(db, viejas);
      expect(antes[RECEIPTS.cont59]).toMatchObject({
        source: "excel_yiwu", per_cbm: "100.00", included_kg_per_cbm: 500,
        amount_to_invoice: "1000.00", excess_weight_kg: "7000.00",
      });
      expect(antes[RECEIPTS.cont64]).toMatchObject({
        source: "excel_yiwu", per_cbm: "133.33", included_kg_per_cbm: 500,
        amount_to_invoice: "1133.31", excess_weight_kg: "4850.25",
      });

      await db.exec(MIG_0602);

      const despues = await tarifas(db, viejas);
      expect(despues).toEqual(antes);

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

      // Defaults de calculator_settings: fila existente intacta (1000/2 aquí),
      // filas nuevas nacen 1000/2.
      const existente = await db.query<Row>(
        "select peso_incluido_kg::text as kg, recargo_excedente_kg::text as rec from public.calculator_settings where tenant_id = $1",
        [T],
      );
      expect(existente.rows[0]).toEqual({ kg: "1000.00", rec: "2.00" });
      const nueva = await db.query<Row>(
        "insert into public.calculator_settings (tenant_id) values ($1::uuid) returning peso_incluido_kg::text as kg, recargo_excedente_kg::text as rec",
        [U(99)],
      );
      expect(nueva.rows[0]).toEqual({ kg: "1000.00", rec: "2.00" });

      // Configuración por defecto (1000/2): vista previa y congelación manual.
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

      const minimo = await congelarConDefault(db, WAREHOUSE, RECEIPTS.nuevoMinimo);
      expect(Number(minimo.included_kg_per_cbm)).toBe(1000);
      expect(Number(minimo.excess_weight_kg)).toBe(10);
      expect(Number(minimo.amount_to_invoice)).toBe(50);

      const sinExceso = await congelarConDefault(db, WAREHOUSE, RECEIPTS.nuevoSinExceso);
      expect(Number(sinExceso.included_kg_per_cbm)).toBe(1000);
      expect(Number(sinExceso.excess_weight_kg)).toBe(0);
      expect(Number(sinExceso.amount_to_invoice)).toBe(1700);

      // El parámetro legado 500 no crea un segundo umbral.
      const legado = await congelar(db, WAREHOUSE, {
        receipt: RECEIPTS.nuevoLegado500, source: "tarifario", rate: RATE, includedKg: 500,
      });
      expect(Number(legado.included_kg_per_cbm)).toBe(1000);
      expect(Number(legado.excess_weight_kg)).toBe(400);
      expect(Number(legado.amount_to_invoice)).toBe(2500);

      await expect(congelar(db, WAREHOUSE, {
        receipt: RECEIPTS.nuevoLegado500, source: "tarifario", rate: RATE, includedKg: 800,
        reason: "Cambio de prueba suficientemente largo",
      })).rejects.toThrow(/TARIFA_PESO_INVALIDO/);

      // Fuente pública explícita (precio público DDP: 900 / mínimo 60).
      const publico = await congelar(db, WAREHOUSE, {
        receipt: RECEIPTS.nuevoPublico, source: "publico",
      });
      expect(publico.source).toBe("publico");
      expect(Number(publico.per_cbm)).toBe(900);
      expect(Number(publico.min_charge)).toBe(60);
      expect(Number(publico.included_kg_per_cbm)).toBe(1000);
      expect(Number(publico.amount_to_invoice)).toBe(900);

      // Automática al recibir: DTD-0001 (directo) → fallback precio público DDP
      // 900/min 60. 2,5 m³ × 900 = 2250; exceso 400 × $2 = 800 → 3050.
      const autoDefault = await automatica(db, RECEIPTS.autoDefault);
      expect(autoDefault?.source).toBe("publico");
      expect(Number(autoDefault?.per_cbm)).toBe(900);
      expect(Number(autoDefault?.min_charge)).toBe(60);
      expect(Number(autoDefault?.included_kg_per_cbm)).toBe(1000);
      expect(Number(autoDefault?.excess_weight_kg)).toBe(400);
      expect(Number(autoDefault?.amount_to_invoice)).toBe(3050);

      // Cliente con tarifa propia (700/min 30) manda sobre el precio público:
      // 2 m³ × 700 = 1400; exceso 2900 − 2000 = 900 × $2 = 1800 → 3200.
      const autoCliente = await automatica(db, RECEIPTS.autoCliente);
      expect(autoCliente?.source).toBe("lista");
      expect(autoCliente?.rate_origin).toBe("propia");
      expect(Number(autoCliente?.per_cbm)).toBe(700);
      expect(Number(autoCliente?.amount_to_invoice)).toBe(3200);

      // Sin destino, el cliente no se puede resolver: fallback público DDP.
      const autoSinDestino = await automatica(db, RECEIPTS.autoPublicoSinDestino);
      expect(autoSinDestino?.source).toBe("publico");
      expect(Number(autoSinDestino?.amount_to_invoice)).toBe(3600); // 2×900 + 900×2

      // Consolidado: servicio consolidado_lcl toma el precio público consolidado
      // (580, sin mínimo): 2 m³ × 580 = 1160; exceso 900 × $2 = 1800 → 2960.
      const autoConsolidado = await automatica(db, RECEIPTS.autoConsolidado, "consolidado_lcl");
      expect(autoConsolidado?.service).toBe("consolidado_lcl");
      expect(autoConsolidado?.source).toBe("publico");
      expect(Number(autoConsolidado?.per_cbm)).toBe(580);
      expect(Number(autoConsolidado?.amount_to_invoice)).toBe(2960);

      // Idempotente: segundo intento no reemplaza la tarifa viva.
      expect(await automatica(db, RECEIPTS.autoConsolidado, "consolidado_lcl")).toBeUndefined();
      // Una tarifa ya congelada (p. ej. contenedor 59) no se toca.
      expect(await automatica(db, RECEIPTS.cont59)).toBeUndefined();

      // Editar Ajustes (800 kg/m³ y $3/kg) solo afecta a NUEVAS recepciones.
      await db.query(
        "update public.calculator_settings set peso_incluido_kg = 800, recargo_excedente_kg = 3 where tenant_id = $1",
        [T],
      );
      const autoEditada = await automatica(db, RECEIPTS.autoEditada);
      expect(Number(autoEditada?.per_cbm)).toBe(900);
      expect(Number(autoEditada?.included_kg_per_cbm)).toBe(800);
      expect(Number(autoEditada?.excess_weight_kg)).toBe(900); // 2900 − 2.5×800
      expect(Number(autoEditada?.amount_to_invoice)).toBe(4950); // 2250 + 900×3

      const existentesTrasEditar = await tarifas(db, [
        RECEIPTS.autoDefault, RECEIPTS.autoCliente, RECEIPTS.autoConsolidado,
        RECEIPTS.nuevoExceso, RECEIPTS.cont59, RECEIPTS.cont64,
      ]);
      expect(existentesTrasEditar[RECEIPTS.autoDefault]).toMatchObject({
        included_kg_per_cbm: 1000, amount_to_invoice: "3050.00",
      });
      expect(existentesTrasEditar[RECEIPTS.nuevoExceso]).toMatchObject({
        included_kg_per_cbm: 1000, amount_to_invoice: "2925.00",
      });
      expect(existentesTrasEditar[RECEIPTS.cont59]).toMatchObject({
        included_kg_per_cbm: 500, amount_to_invoice: "1000.00",
      });
      expect(existentesTrasEditar[RECEIPTS.cont64]).toMatchObject({
        included_kg_per_cbm: 500, amount_to_invoice: "1133.31",
      });

      // El guardián impide cambiar amount_to_invoice ahora que es columna normal.
      await asRole(db, "service_role", async () => {
        await expect(
          db.query(
            "update public.shipment_rate_snapshots set amount_to_invoice = amount_to_invoice + 1 where receipt_id = $1::uuid returning id",
            [RECEIPTS.autoDefault],
          ),
        ).rejects.toThrow(/TARIFA_INMUTABLE/);
      });

      // ACL: la automática es solo de service_role.
      await asRole(db, "authenticated", async () => {
        await expect(
          db.query(
            "select * from public.congelar_tarifa_recepcion_automatica($1::uuid, $2::public.shipment_service)",
            [RECEIPTS.autoEditada, "puerta_a_puerta_DDP"],
          ),
        ).rejects.toThrow(/permission denied/i);
      });

      // Aplicada dos veces, la segunda aborta en el preflight.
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
