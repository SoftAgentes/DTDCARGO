import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const FIXTURE = "supabase/tests/0467_cobro_factura_atomico.test.sql";
const MIGRACION = "supabase/migrations/0578_cobro_manual_idempotente.sql";
const read = (path: string) => readFileSync(path, "utf8");

function incluirArchivos(sql: string, path: string): string {
  return sql.replace(/^\\ir (\S+)\r?$/gm, (_, archivo: string) => {
    const incluido = resolve(dirname(path), archivo);
    return incluirArchivos(read(incluido), incluido);
  });
}

export function funcionReal(archivo: string, nombre: string): string {
  const sql = read(`supabase/migrations/${archivo}`);
  const inicio = sql.search(new RegExp(`^create (?:or replace )?function public\\.${nombre}\\(`, "m"));
  const cuerpo = inicio < 0 ? null : sql.slice(inicio).match(/^[\s\S]*?\bas\s+(\$\w*\$)[\s\S]*?\1;/i);
  if (!cuerpo) throw new Error(`Falta la función real ${nombre} en ${archivo}`);
  return cuerpo[0];
}

/** Instalación exclusiva para una base desechable. Usada por PGlite y el ensayo de dos sesiones. */
export function sqlDeFixture(): string {
  const fixture = read(FIXTURE).split("-- 1. Catálogo:");
  if (fixture.length !== 2) throw new Error("Cambió el límite de la semilla de 0467");
  const semilla = incluirArchivos(fixture[0], FIXTURE)
    .replace(/^\\(?:set (?:ON_ERROR_STOP on|apply_fix true)|if :\{\?apply_fix\}|if :apply_fix|else|endif)\r?\n/gm, "");
  if (/^\\\w/m.test(semilla)) throw new Error("La semilla conserva una orden de psql sin traducir");
  return [semilla,
    funcionReal("0533_fechas_caracas_operaciones.sql", "register_collection_receipt"),
    funcionReal("0495_fx_rates_conversor_usd.sql", "fx_normalizar_moneda"),
    funcionReal("0495_fx_rates_conversor_usd.sql", "to_usd"),
    // Tablas mínimas de la fixture, con las funciones efectivas de la 0538.
    `alter table public.user_tenants add column warehouse_scope text;
    create table public.studio_role_module_overrides (
      tenant_id uuid, role text, module_id text, can_view boolean, can_edit boolean,
      primary key (tenant_id, role, module_id));
    create table public.studio_user_module_grants (
      tenant_id uuid, user_id uuid, module_id text, can_view boolean, can_edit boolean,
      expires_at timestamptz, sensitive_confirmed_at timestamptz,
      primary key (tenant_id, user_id, module_id));`,
    funcionReal("0538_studio_user_module_grants.sql", "studio_module_default_roles"),
    funcionReal("0538_studio_user_module_grants.sql", "studio_module_is_sensitive"),
    funcionReal("0538_studio_user_module_grants.sql", "user_has_module"),
    read(MIGRACION), "commit;"].join("\n");
}
