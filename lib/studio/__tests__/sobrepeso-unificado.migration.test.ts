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
import { excesoPesoKg, productoRedondeado2, recargoExcesoUsd } from "@/lib/shared/sobrepeso";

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
const ALIADO_CONS = U(14);
const CLIENT_CONS = U(13);
const HOUSE = U(20);
const BOOK_PROPIO = U(21);
const BOOK_CONS = U(23);
const RATE = U(30);
const RATE_PUBLICA_DDP = U(31);
const RATE_PUBLICA_CONSOLIDADO = U(32);
const RATE_PROPIA = U(33);
const RATE_CONS = U(34);
const QUOTE_EST = U(40);
const QUOTE_EST2 = U(41);
const SO_EST = U(42);
const SO_EST2 = U(43);
const PRE_EST = U(44);
const PRE_EST2 = U(45);
const PRE_FACT = U(46);
const INVOICE_FACT = U(47);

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
  autoEstimadoPrealerta: U(125),
  autoEstimadoSobreCliente: U(126),
  autoReemplazoPublico: U(127),
  autoReemplazoFacturado: U(128),
  autoEscaneoSinMedida: U(129),
  autoFraccionaria: U(130),
} as const;

const FIXTURE = `
alter table public.rates
  add column is_public boolean not null default false,
  add column status text not null default 'published',
  add column public_calc_modo text not null default 'ddp',
  add column valid_from date,
  add column updated_at timestamptz not null default now();
alter table public.warehouse_receipts_cn add column sales_order_id uuid;
alter table public.warehouse_receipts_cn add column prealerta_id uuid;
create table public.sales_orders (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  quote_id uuid references public.quotes(id),
  deleted_at timestamptz
);
create table public.prealertas (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  client_markbox text,
  sales_order_id uuid references public.sales_orders(id),
  invoice_id uuid,
  deleted_at timestamptz
);
create table public.invoices (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sales_order_id uuid references public.sales_orders(id),
  status text not null default 'emitida',
  deleted_at timestamptz
);

insert into public.tenants (id, slug, display_name) values ('${T}', 't-0732', 'T 0732');
insert into auth.users (id) values ('${ADMIN}'), ('${WAREHOUSE}'), ('${ACCOUNTING}');
insert into public.user_tenants (user_id, tenant_id, role) values
  ('${ADMIN}', '${T}', 'admin'),
  ('${WAREHOUSE}', '${T}', 'warehouse'),
  ('${ACCOUNTING}', '${T}', 'accounting');
insert into public.aliados (id, tenant_id) values
  ('${ALIADO}', '${T}'), ('${ALIADO_CONS}', '${T}');
insert into public.price_books (id, tenant_id, aliado_id, name, is_house) values
  ('${HOUSE}', '${T}', null, 'Casa', true),
  ('${BOOK_PROPIO}', '${T}', '${ALIADO}', 'Cliente propio', false),
  ('${BOOK_CONS}', '${T}', '${ALIADO_CONS}', 'Cliente consolidado', false);
insert into public.rates
  (id, tenant_id, service, destination, per_cbm, min_charge, price_book_id,
   is_public, status, public_calc_modo)
values
  ('${RATE}', '${T}', 'puerta_a_puerta_DDP', 'Valencia', 850, 50, '${HOUSE}', false, 'published', 'ddp'),
  ('${RATE_PUBLICA_DDP}', '${T}', 'puerta_a_puerta_DDP', 'Público DDP', 900, 60, '${HOUSE}', true, 'published', 'ddp'),
  ('${RATE_PUBLICA_CONSOLIDADO}', '${T}', 'consolidado_lcl', 'Puerto en Venezuela', 580, null, '${HOUSE}', true, 'published', 'consolidado'),
  ('${RATE_PROPIA}', '${T}', 'puerta_a_puerta_DDP', 'Valencia', 700, 30, '${BOOK_PROPIO}', false, 'published', 'ddp'),
  ('${RATE_CONS}', '${T}', 'consolidado_lcl', 'Valencia', 620, 25, '${BOOK_CONS}', false, 'published', 'consolidado');
insert into public.clients (id, tenant_id, markbox, name, aliado_id) values
  ('${CLIENT}', '${T}', 'DTD-0001', 'Cliente directo', null),
  ('${CLIENT_PROPIO}', '${T}', 'DTD-0002', 'Cliente con lista propia', '${ALIADO}'),
  ('${CLIENT_CONS}', '${T}', 'DTD-0003', 'Cliente con tarifa consolidado', '${ALIADO_CONS}');
insert into public.quotes
  (id, tenant_id, quote_code, client_markbox, service, rate_per_cbm, rate_used_id, status)
values
  ('${QUOTE_EST}', '${T}', 'EST-0732-0001', 'DTD-0001', 'puerta_a_puerta_DDP', 650, '${RATE}', 'accepted'),
  ('${QUOTE_EST2}', '${T}', 'EST-0732-0002', 'DTD-0002', 'puerta_a_puerta_DDP', 640, '${RATE}', 'accepted');
insert into public.sales_orders (id, tenant_id, quote_id) values
  ('${SO_EST}', '${T}', '${QUOTE_EST}'),
  ('${SO_EST2}', '${T}', '${QUOTE_EST2}');
insert into public.invoices (id, tenant_id, sales_order_id, status) values
  ('${INVOICE_FACT}', '${T}', null, 'emitida');
insert into public.prealertas (id, tenant_id, code, client_markbox, sales_order_id, invoice_id) values
  ('${PRE_EST}', '${T}', 'DTD-0001-0732-01', 'DTD-0001', '${SO_EST}', null),
  ('${PRE_EST2}', '${T}', 'DTD-0002-0732-01', 'DTD-0002', '${SO_EST2}', null),
  ('${PRE_FACT}', '${T}', 'DTD-0003-0732-01', 'DTD-0003', null, '${INVOICE_FACT}');
insert into public.warehouse_receipts_cn
  (id, tenant_id, receipt_code, client_markbox, is_orphan, total_cbm, total_weight_kg, destination_city, prealerta_id)
values
  ('${RECEIPTS.oldEstimado}', '${T}', 'WR-OLD-EST', 'DTD-0001', false, 2.5, 1400, 'Valencia', null),
  ('${RECEIPTS.cont59}', '${T}', 'C-59', 'DTD-0001', false, 10, 12000, 'Valencia', null),
  ('${RECEIPTS.cont64}', '${T}', 'C-64', 'DTD-0001', false, 8.5, 9100.25, 'Valencia', null),
  ('${RECEIPTS.oldExcepcion1000}', '${T}', 'WR-OLD-1000', 'DTD-0001', false, 2, 2600, 'Valencia', null),
  ('${RECEIPTS.nuevoExceso}', '${T}', 'WR-NEW-EXCESO', 'DTD-0001', false, 2.5, 2900, 'Valencia', null),
  ('${RECEIPTS.nuevoMinimo}', '${T}', 'WR-NEW-MIN', 'DTD-0001', false, 0.01, 20, 'Valencia', null),
  ('${RECEIPTS.nuevoSinExceso}', '${T}', 'WR-NEW-SIN', 'DTD-0001', false, 2, 2000, 'Valencia', null),
  ('${RECEIPTS.nuevoLegado500}', '${T}', 'WR-NEW-500', 'DTD-0001', false, 2, 2400, 'Valencia', null),
  ('${RECEIPTS.nuevoPublico}', '${T}', 'WR-NEW-PUB', 'DTD-0001', false, 1, 500, 'Valencia', null),
  ('${RECEIPTS.autoDefault}', '${T}', 'WR-AUTO-DEF', 'DTD-0001', false, 2.5, 2900, 'Valencia', null),
  ('${RECEIPTS.autoCliente}', '${T}', 'WR-AUTO-CLI', 'DTD-0002', false, 2, 2900, 'Valencia', null),
  ('${RECEIPTS.autoPublicoSinDestino}', '${T}', 'WR-AUTO-SIND', 'DTD-0002', false, 2, 2900, null, null),
  ('${RECEIPTS.autoConsolidado}', '${T}', 'WR-AUTO-CONS', 'DTD-0002', false, 2, 2900, 'Valencia', null),
  ('${RECEIPTS.autoEditada}', '${T}', 'WR-AUTO-EDIT', 'DTD-0001', false, 2.5, 2900, 'Valencia', null),
  ('${RECEIPTS.autoEstimadoPrealerta}', '${T}', 'WR-AUTO-EST-PRE', 'DTD-0001', false, 2, 2900, null, '${PRE_EST}'),
  ('${RECEIPTS.autoEstimadoSobreCliente}', '${T}', 'WR-AUTO-EST-CLI', 'DTD-0002', false, 2, 2900, null, '${PRE_EST2}'),
  ('${RECEIPTS.autoReemplazoPublico}', '${T}', 'WR-AUTO-REEMP', 'DTD-0003', false, 2, 2900, null, null),
  ('${RECEIPTS.autoReemplazoFacturado}', '${T}', 'WR-AUTO-FACT', 'DTD-0003', false, 2, 2900, null, '${PRE_FACT}'),
  ('${RECEIPTS.autoEscaneoSinMedida}', '${T}', 'WR-AUTO-SIN-MED', 'DTD-0001', false, null, null, null, '${PRE_EST}'),
  ('${RECEIPTS.autoFraccionaria}', '${T}', 'WR-AUTO-FRAC', 'DTD-0001', false, 0.123, 123.45, 'Valencia', null);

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

      // ORDEN 1: estimado aceptado de la OV leída por la prealerta (como el
      // escaneo PWA, que no denormaliza sales_order_id) manda sobre el público
      // aunque falte destino: 2 × 650 + 900 × 2 = 3100, no 2 × 900 + 900 × 2.
      const autoEstimadoPrealerta = await automatica(db, RECEIPTS.autoEstimadoPrealerta);
      expect(autoEstimadoPrealerta?.source).toBe("estimado");
      expect(autoEstimadoPrealerta?.quote_id).toBe(QUOTE_EST);
      expect(Number(autoEstimadoPrealerta?.per_cbm)).toBe(650);
      expect(Number(autoEstimadoPrealerta?.min_charge)).toBe(50);
      expect(Number(autoEstimadoPrealerta?.amount_to_invoice)).toBe(3100);

      // ORDEN 2: estimado aceptado (640) manda sobre la tarifa propia del
      // cliente (700) y sobre el público (900): 2 × 640 + 900 × 2 = 3080.
      const autoEstimadoSobreCliente = await automatica(db, RECEIPTS.autoEstimadoSobreCliente);
      expect(autoEstimadoSobreCliente?.source).toBe("estimado");
      expect(autoEstimadoSobreCliente?.quote_id).toBe(QUOTE_EST2);
      expect(Number(autoEstimadoSobreCliente?.per_cbm)).toBe(640);
      expect(Number(autoEstimadoSobreCliente?.amount_to_invoice)).toBe(3080);

      // Escaneo sin CBM/peso: no crea fila vacía ni monto 0; marca pendiente
      // de medida. Al corregir la medida, congela el estimado aceptado.
      expect(await automatica(db, RECEIPTS.autoEscaneoSinMedida)).toBeUndefined();
      const pendiente = await db.query<Row>(
        "select rate_pending_reason from public.warehouse_receipts_cn where id = $1::uuid",
        [RECEIPTS.autoEscaneoSinMedida],
      );
      expect(pendiente.rows[0]?.rate_pending_reason).toBe("medida");
      const sinTarifaAun = await db.query<Row>(
        "select count(*)::int as n from public.shipment_rate_snapshots where receipt_id = $1::uuid",
        [RECEIPTS.autoEscaneoSinMedida],
      );
      expect(sinTarifaAun.rows[0]?.n).toBe(0);
      await db.query(
        "update public.warehouse_receipts_cn set total_cbm = 2, total_weight_kg = 2900 where id = $1::uuid",
        [RECEIPTS.autoEscaneoSinMedida],
      );
      const autoEscaneoConMedida = await automatica(db, RECEIPTS.autoEscaneoSinMedida);
      expect(autoEscaneoConMedida?.source).toBe("estimado");
      expect(Number(autoEscaneoConMedida?.per_cbm)).toBe(650);
      expect(Number(autoEscaneoConMedida?.amount_to_invoice)).toBe(3100);
      const limpia = await db.query<Row>(
        "select rate_pending_reason from public.warehouse_receipts_cn where id = $1::uuid",
        [RECEIPTS.autoEscaneoSinMedida],
      );
      expect(limpia.rows[0]?.rate_pending_reason).toBeNull();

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

      // REEMPLAZO AL CONSOLIDAR: al recibir sin destino se congeló público DDP;
      // al consolidar con destino, la tarifa automática pública se actualiza al
      // precio del cliente (consolidado_lcl propia 620) siguiendo la semántica
      // de snapshot: fila nueva viva y la anterior reemplazada.
      const publicoAntes = await automatica(db, RECEIPTS.autoReemplazoPublico);
      expect(publicoAntes?.source).toBe("publico");
      expect(publicoAntes?.service).toBe("puerta_a_puerta_DDP");
      expect(Number(publicoAntes?.per_cbm)).toBe(900);
      expect(Number(publicoAntes?.amount_to_invoice)).toBe(3600); // 2×900 + 900×2
      await db.query(
        "update public.warehouse_receipts_cn set destination_city = 'Valencia' where id = $1::uuid",
        [RECEIPTS.autoReemplazoPublico],
      );
      const reemplazo = await automatica(db, RECEIPTS.autoReemplazoPublico, "consolidado_lcl");
      expect(reemplazo?.source).toBe("lista");
      expect(reemplazo?.rate_origin).toBe("propia");
      expect(reemplazo?.service).toBe("consolidado_lcl");
      expect(Number(reemplazo?.per_cbm)).toBe(620);
      expect(Number(reemplazo?.min_charge)).toBe(25);
      expect(Number(reemplazo?.amount_to_invoice)).toBe(3040); // 2×620 + 900×2
      const filasReemplazo = await db.query<Row>(
        `select id::text as id, source, superseded_at, superseded_by_id::text as superseded_by_id
         from public.shipment_rate_snapshots where receipt_id = $1::uuid order by frozen_at, id`,
        [RECEIPTS.autoReemplazoPublico],
      );
      expect(filasReemplazo.rows).toHaveLength(2);
      const vieja = filasReemplazo.rows.find((r) => r.source === "publico");
      const vivaNueva = filasReemplazo.rows.find((r) => r.source === "lista");
      expect(vieja?.superseded_at).not.toBeNull();
      expect(vieja?.superseded_by_id).toBe(vivaNueva?.id);
      expect(vivaNueva?.superseded_at).toBeNull();
      // Misma resolución de nuevo: no crea otra fila.
      expect(await automatica(db, RECEIPTS.autoReemplazoPublico, "consolidado_lcl")).toBeUndefined();

      // Lo ya facturado no se toca: la prealerta tiene invoice_id y al
      // consolidar se conserva la tarifa pública DDP congelada al recibir.
      const facturadoAntes = await automatica(db, RECEIPTS.autoReemplazoFacturado);
      expect(facturadoAntes?.source).toBe("publico");
      await db.query(
        "update public.warehouse_receipts_cn set destination_city = 'Valencia' where id = $1::uuid",
        [RECEIPTS.autoReemplazoFacturado],
      );
      expect(await automatica(db, RECEIPTS.autoReemplazoFacturado, "consolidado_lcl")).toBeUndefined();
      const vivasFacturado = await db.query<Row>(
        `select source, service, per_cbm::text as per_cbm, amount_to_invoice::text as amount_to_invoice
         from public.shipment_rate_snapshots
         where receipt_id = $1::uuid and superseded_at is null`,
        [RECEIPTS.autoReemplazoFacturado],
      );
      expect(vivasFacturado.rows).toEqual([{
        source: "publico", service: "puerta_a_puerta_DDP", per_cbm: "900.00", amount_to_invoice: "3600.00",
      }]);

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

  it("redondeo TS/SQL consistente con CBM/kg y regla fraccionarios (tasa 333,33 y $1,25)", async () => {
    const db = new PGlite();
    try {
      await db.exec(SCHEMA + "\n" + AUDIT + "\n" + MIG_0496 + "\n" + FIXTURE + "\n" + MIG_0602);
      await db.query(
        "update public.calculator_settings set peso_incluido_kg = 333.33, recargo_excedente_kg = 1.25 where tenant_id = $1",
        [T],
      );
      const snap = await automatica(db, RECEIPTS.autoFraccionaria);
      // SQL: included = round(333.33) = 333; incluido = round(0.123 × 333, 2)
      // = 40.96; exceso = 123.45 − 40.96 = 82.49; base = round(0.123 × 900, 2)
      // = 110.70; recargo = round(82.49 × 1.25, 2) = 103.11 → 213.81.
      expect(Number(snap?.included_kg_per_cbm)).toBe(333);
      expect(Number(snap?.excess_weight_kg)).toBe(82.49);
      expect(Number(snap?.amount_to_invoice)).toBe(213.81);

      const regla = { pesoIncluidoKg: 333.33, recargoExcedenteKg: 1.25 };
      expect(excesoPesoKg(0.123, 123.45, regla.pesoIncluidoKg)).toBe(82.49);
      expect(recargoExcesoUsd(0.123, 123.45, regla)).toBe(103.11);
      expect(productoRedondeado2(0.123, 900)).toBe(110.7);
      expect(productoRedondeado2(0.123, 900) + recargoExcesoUsd(0.123, 123.45, regla)).toBe(213.81);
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

it("0602 aplicada en producción: sin espera, sellada con identidad exacta y sin degradación declarada", () => {
  const NOMBRE = "0602_sobrepeso_unificado_0732";
  const lock = JSON.parse(readFileSync(resolve(ROOT, "supabase/migrations.lock.json"), "utf8")) as {
    selladas: Record<string, unknown>;
  };
  const baseline = JSON.parse(
    readFileSync(resolve(ROOT, "supabase/migrations-baseline.json"), "utf8"),
  ) as { pendingBelowCutoff: Record<string, string> };
  const declaraciones = JSON.parse(
    readFileSync(resolve(ROOT, "supabase/pending-migration-symbol-declarations.json"), "utf8"),
  ) as { degradations?: Array<{ migration?: string }> };
  expect(baseline.pendingBelowCutoff).not.toHaveProperty(NOMBRE);
  expect(lock.selladas[NOMBRE]).toMatchObject({
    bytes: readFileSync(resolve(ROOT, `supabase/migrations/${NOMBRE}.sql`)).length,
    md5: "d75445e8bf3aa7c4722a7ba1675281c1",
    sha256: "63dd223549daee49da22c896fc5e633e9e2a6db27e8def7c61db51dbc89437f6",
    ledger: { forma: "exacta" },
  });
  expect((declaraciones.degradations ?? []).some((d) => d.migration === NOMBRE)).toBe(false);
});
