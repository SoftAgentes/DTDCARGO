import type { PGlite } from "@electric-sql/pglite";
import { moduleEditDenial, moduleViewDenial } from "@/lib/studio/rbac-guard";
import type { AmbitoCobro, ClaveCobro, FacturaCobro, IntentoCobro, ModuloCobro } from "../../cobro-manual-sesion";

type ClienteStudio = Parameters<typeof moduleEditDenial>[0];
type Accion = "saldo" | "constancia" | "cobrar";
type Consulta = { clave?: ClaveCobro; factura: FacturaCobro };

/** Adaptador de laboratorio: la identidad se fija en la sesión de prueba, nunca en el POST. */
export async function crearServidorCobro(db: PGlite, persona = "accounting-A") {
  const { rows: [inicial] } = await db.query<{
    actor: string; tenant: string; id: string; codigo: string; cuenta: string;
  }>(`select u.user_id as actor, u.tenant_id as tenant, i.id, i.invoice_code as codigo,
    pg_temp.fixture_id('cash-A') as cuenta from public.invoices i cross join public.user_tenants u
    where i.id = pg_temp.fixture_id('inv-open') and u.user_id = pg_temp.fixture_id($1)`, [persona]);
  const ambito: AmbitoCobro = { actor: inicial.actor, tenant: inicial.tenant,
    factura: { id: inicial.id, codigo: inicial.codigo } };

  // Solo se sustituye el transporte Supabase. Los guards de edición y vista,
  // la matriz y las consultas de acceso y concesiones son las de Studio.
  const lecturas: Record<string, () => Promise<{ rows: unknown[] }>> = {
    user_tenants: () => db.query(`select role, tenant_id, warehouse_scope from public.user_tenants
      where user_id = $1::uuid and disabled_at is null limit 1`, [ambito.actor]),
    studio_role_module_overrides: () => db.query(`select role, module_id, can_view, can_edit
      from public.studio_role_module_overrides where tenant_id = $1::uuid`, [ambito.tenant]),
    studio_user_module_grants: () => db.query(`select * from public.studio_user_module_grants
      where tenant_id = $1::uuid and user_id = $2::uuid`, [ambito.tenant, ambito.actor]),
  };
  const cliente = {
    auth: { getUser: async () => ({ data: { user: { id: ambito.actor } } }) },
    from(tabla: string) {
      if (!lecturas[tabla]) throw new Error(`Tabla fuera del laboratorio: ${tabla}`);
      const resultados = async () => ({ data: (await lecturas[tabla]()).rows, error: null });
      const q = {
        select: () => q, eq: () => q, is: () => q, limit: () => q, returns: resultados,
        then: <T,>(resolve: (valor: Awaited<ReturnType<typeof resultados>>) => T, reject: (error: unknown) => never) =>
          resultados().then(resolve, reject),
        maybeSingle: async () => ({ data: (await resultados()).data[0] ?? null, error: null }),
      };
      return q;
    },
  } as unknown as ClienteStudio;

  async function atender(modulo: ModuloCobro, accion: Accion, body: Consulta | IntentoCobro) {
    const denegado = accion === "cobrar"
      ? await moduleEditDenial(cliente, modulo)
      : await moduleViewDenial(cliente, modulo);
    if (denegado) return { estado: 403, valor: null, sql: false };
    if (body.factura?.id !== ambito.factura.id || body.factura.codigo !== ambito.factura.codigo) {
      return { estado: 403, valor: null, sql: false };
    }
    try {
      if (accion === "saldo") {
        const { rows: [saldo] } = await db.query(`select id as invoice_id, invoice_code,
          greatest(total_amount-paid_amount,0)::text as saldo from public.invoices
          where id=$1::uuid and tenant_id=$2::uuid and exists (select 1 from public.user_tenants ut
            where ut.tenant_id=$2::uuid and ut.user_id=$3::uuid and ut.disabled_at is null
              and ut.role in ('accounting', 'admin'))`, [ambito.factura.id, ambito.tenant, ambito.actor]);
        return { estado: saldo ? 200 : 403, valor: saldo ?? null, sql: true };
      }
      if (body.clave?.version !== 1) return { estado: 403, valor: null, sql: false };
      if (accion === "constancia") {
        const { rows: [fila] } = await db.query<{ valor: unknown }>(`select pg_temp.as_actor($1::text,
          format('select public.constancia_cobro_manual(%L,%L::uuid,%L::uuid)',
            $2::text, $3::uuid, $4::uuid)) as valor`, [persona, modulo, body.clave.id, body.factura.id]);
        return { estado: 200, valor: fila.valor, sql: true };
      }
      if (!("datos" in body)) return { estado: 403, valor: null, sql: false };
      const d = body.datos;
      const { rows: [fila] } = await db.query<Record<"valor", Record<string, unknown>>>(`
        select pg_temp.as_actor($1::text, format('select public.registrar_cobro_manual_idempotente(
          %L,%L::uuid,%L::uuid,%L::numeric,%L,%L::uuid,%L,%L::date,%L,%L,%L,%L,%L,%L::boolean)',
          $2::text,$3::uuid,$4::uuid,$5::numeric,$6::text,$7::uuid,$8::text,$9::date,
          $10::text,$11::text,$12::text,$13::text,$14::text,$15::boolean)) as valor`,
      [persona, modulo, body.clave.id, body.factura.id, d.monto, d.unidad, d.cuenta, d.metodo,
        d.fecha, d.referencia, d.notas, d.pagador, d.nombre, d.relacion, d.licitud]);
      const { request_id, invoice_id, invoice_code, receipt_id, receipt_code, receipt_state, replayed } = fila.valor;
      return { estado: 200, valor: { request_id, invoice_id, invoice_code, receipt_id, receipt_code, receipt_state, replayed }, sql: true };
    } catch {
      // La respuesta experimental no revela SQL, filas ni la causa de una búsqueda ajena.
      return { estado: 403, valor: null, sql: true };
    }
  }

  return { ambito, cuenta: inicial.cuenta, atender };
}
