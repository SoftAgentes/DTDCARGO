// @vitest-environment node
/**
 * SDD-0719 (PR B) · La migración 0574 corrida de verdad sobre PostgreSQL embebido.
 *
 * El contrato `supabase/tests/0574_soporte_casos.test.sql` aplica la cadena REAL (0006, 0007, 0080,
 * 0105, 0106, 0152, 0153, 0217, 0431, 0433, 0512, 0337, 0503, 0504, 0519, 0520, 0521) y encima la
 * 0574, y la llama como la llama cada quien: el cliente del portal con su sesión, el servidor de
 * Studio (service_role), alguien del equipo directo (authenticated) y anon. PGlite lo corre con los
 * `.sql` inlineados: lo que se prueba es el texto que el runbook aplicará. Al final ensaya el desarme.
 *
 * CONTROL ROJO: sin la 0574 el contrato cae en la primera aserción.
 * MUTANTES: cada uno es una 0574 coherente con un defecto y tiene que caer en la aserción (o en el
 * postflight) que lo nombra.
 *
 * Mutantes que NO se prueban porque son equivalentes, con el motivo:
 *  - quitar solo `k.tenant_id` o solo `c.tenant_id` de `portal_caso_responder`: el id del cliente ya
 *    es de un solo tenant, y las dos comprobaciones de cliente siguen cortando;
 *  - quitar solo una de las dos comprobaciones de cliente de `portal_caso_responder`: la otra corta
 *    igual (se prueba el mutante que quita las dos);
 *  - quitar `k.tenant_id = new.tenant_id` de la guarda del caso: el cliente del caso ya no coincide.
 *
 * Lo que PGlite no prueba: que el candado de `portal_caso_crear` serialice dos sesiones (una sola
 * conexión; se comprueba que se toma) y los privilegios por defecto reales de la imagen de Supabase.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const NOMBRE = "0574_soporte_casos";
const CONTRACT = resolve(ROOT, `supabase/tests/${NOMBRE}.test.sql`);
const MIGRACION = `${NOMBRE}.sql`;
const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const FILE = read(resolve(ROOT, "supabase/migrations", MIGRACION));
const BASELINE = JSON.parse(read(resolve(ROOT, "supabase/migrations-baseline.json"))) as {
  cutoff: number;
  pendingBelowCutoff: Record<string, string>;
};
const LOCK = JSON.parse(read(resolve(ROOT, "supabase/migrations.lock.json"))) as {
  selladas: Record<string, unknown>;
};
const SLOW = 180_000;
/** Las aserciones del contrato. Si cambia, se cambia aquí a propósito: un contrato que pierde
 * aserciones sin que nadie lo note es un verde que ya no mira lo mismo. */
const ASERCIONES = 218;

/** psql → SQL plano: quita \set e inlinea \ir. `replace` sustituye un archivo por el final de su ruta. */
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

async function contract(replace: Record<string, string> = {}) {
  const db = await pgliteLimpio();
  try {
    const results = await db.exec(inline(CONTRACT, replace));
    const rows = results.flatMap((result) => result.rows as Record<string, unknown>[]);
    const green = rows.map((row) => String(row.resultado ?? "")).find((text) => text.startsWith("TEST 0574"));
    return { error: null as string | null, green };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error), green: undefined };
  } finally {
    await db.close();
  }
}

/**
 * Un único cambio sobre un texto. `cual` elige la aparición (1 = la primera) y `de` dice cuántas
 * tiene que haber: falla si el texto no aparece exactamente esas veces, para que un mutante no se
 * quede sin efecto cuando alguien edite la migración.
 */
function mutar(text: string, from: string, to: string, cual = 1, de = 1): string {
  const partes = text.split(from);
  expect(partes, `«${from.slice(0, 60)}…» debe aparecer ${de} vez/veces`).toHaveLength(de + 1);
  return partes.slice(0, cual).join(from) + to + partes.slice(cual).join(from);
}

/** Antes de aplicar la 0574, mete `sql` en el contrato (para probar su preflight). */
function antesDeLaMigracion(sql: string): Record<string, string> {
  const marca = `\\ir ../migrations/${MIGRACION}`;
  return { [`${NOMBRE}.test.sql`]: mutar(read(CONTRACT), marca, `${sql}\n${marca}`) };
}

const FLAG_NUEVAS = "    where f.tenant_id = v_yo.o_tenant_id and f.key = 'soporte_casos' and f.enabled\n  ) then";
const FLAG_CHAT = "    where f.tenant_id = v_tenant and f.key = 'soporte_casos' and f.enabled\n  ) then";
const SIN_CASO = "    and c.case_claim_id is null\n  limit 1;";
const NO_ACUSE = "      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n";

describe("SDD-0719 · 0574 Soporte del portal por casos, la base (PGlite)", () => {
  it("el contrato pasa entero con la 0574", async () => {
    const run = await contract();
    expect(run.error).toBeNull();
    expect(run.green).toBe(`TEST 0574 GREEN: ${ASERCIONES} aserciones`);
  }, SLOW);

  it("CONTROL ROJO: sin la 0574 el contrato cae en la primera aserción", async () => {
    const run = await contract({ [MIGRACION]: "select 1;" });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/TEST 0574: existe client_claims\.case_title/);
  }, SLOW);

  /** [nombre, desde, hacia, cuál aparición, de cuántas, lo que tiene que decir el rojo] */
  const MUTANTES: [string, string, string, number, number, RegExp][] = [
    // ── El interruptor ──
    ["crear sin mirar el interruptor", FLAG_NUEVAS, FLAG_NUEVAS.replace(") then", ") and false then"), 1, 3, /TEST 0574: apagado: crear un caso rechaza con SC001/],
    ["responder sin mirar el interruptor", FLAG_NUEVAS, FLAG_NUEVAS.replace(") then", ") and false then"), 2, 3, /TEST 0574: apagado: responder rechaza con SC001/],
    ["listar sin mirar el interruptor", FLAG_NUEVAS, FLAG_NUEVAS.replace(") then", ") and false then"), 3, 3, /TEST 0574: apagado: listar rechaza con SC001/],
    ["el chat abierto sigue recibiendo (firma con identificador)", FLAG_CHAT, FLAG_CHAT.replace(") then", ") and false then"), 2, 2, /TEST 0574: encendido: el chat abierto rechaza el mensaje nuevo con SC002/],
    ["el chat abierto sigue recibiendo (firma vieja)", FLAG_CHAT, FLAG_CHAT.replace(") then", ") and false then"), 1, 2, /TEST 0574: encendido: la firma vieja también rechaza con SC002/],
    ["el interruptor nace encendido", "    ('soporte_casos',         false, 'Soporte del portal por casos')", "    ('soporte_casos',         true, 'Soporte del portal por casos')", 1, 1, /0574: el catálogo no quedó con soporte_casos apagado/],
    // ── El chat abierto nunca escribe en un hilo de caso ──
    ["la firma con identificador cae en un hilo de caso", SIN_CASO, "  limit 1;", 2, 2, /TEST 0574: la firma con identificador abre un hilo sin caso/],
    ["la firma vieja cae en un hilo de caso", SIN_CASO, "  limit 1;", 1, 2, /TEST 0574: la firma vieja también/],
    // ── El índice y la tabla ──
    ["el índice sigue valiendo para los hilos de caso", "  where deleted_at is null and case_claim_id is null;", "  where deleted_at is null;", 1, 1, /0574: el índice de un hilo vivo por cliente y canal no quedó solo para los hilos sin caso/],
    ["el título sin mínimo en la tabla", "check (case_title is null or pg_catalog.char_length(pg_catalog.btrim(case_title)) between 3 and 120);", "check (case_title is null or pg_catalog.char_length(pg_catalog.btrim(case_title)) between 1 and 120);", 1, 1, /TEST 0574: un título de 2 caracteres no entra en la tabla/],
    ["el título sin recorte en la tabla", "check (case_title is null or pg_catalog.char_length(pg_catalog.btrim(case_title)) between 3 and 120);", "check (case_title is null or pg_catalog.char_length(case_title) between 3 and 120);", 1, 1, /TEST 0574: los espacios no cuentan para el mínimo/],
    ["el título sin máximo en la tabla", "check (case_title is null or pg_catalog.char_length(pg_catalog.btrim(case_title)) between 3 and 120);", "check (case_title is null or pg_catalog.char_length(pg_catalog.btrim(case_title)) between 3 and 200);", 1, 1, /TEST 0574: un título de 121 caracteres no entra en la tabla/],
    ["un hilo de correo con caso", "  add constraint conversations_caso_es_portal check (case_claim_id is null or channel = 'portal');", "  add constraint conversations_caso_es_portal check (true);", 1, 1, /TEST 0574: un hilo de correo no es el de un caso/],
    // ── Crear ──
    ["crear sin candado", "  perform pg_catalog.pg_advisory_xact_lock(\n    pg_catalog.hashtext('soporte_casos'), pg_catalog.hashtext(v_yo.o_tenant_id::text));", "  null;", 1, 1, /TEST 0574: crear un caso toma el candado del tenant/],
    ["crear sin mirar el reintento", "    if v_claim_id is not null then\n      select c.id into v_conv_id", "    if false then\n      select c.id into v_conv_id", 1, 1, /TEST 0574: el reintento devuelve el mismo caso, hilo y mensaje/],
    ["el reintento no devuelve el mensaje", "      where m.tenant_id = v_yo.o_tenant_id and m.external_msg_id = v_external\n        and m.conversation_id = v_conv_id;", "      where false;", 1, 1, /TEST 0574: el reintento devuelve el mismo caso, hilo y mensaje/],
    ["el embarque de otro cliente se vincula", "        and s.client_markbox = v_yo.o_markbox\n", "", 1, 1, /TEST 0574: el embarque de otro cliente del mismo tenant se ignora/],
    ["el embarque de otro tenant se vincula", "        and s.tenant_id = v_yo.o_tenant_id\n", "", 1, 1, /TEST 0574: el embarque de otro tenant con el mismo Shipping Mark se ignora/],
    ["un embarque borrado se vincula", "        and s.client_markbox = v_yo.o_markbox\n        and s.deleted_at is null;", "        and s.client_markbox = v_yo.o_markbox;", 1, 1, /TEST 0574: un embarque propio pero borrado se ignora/],
    ["el caso nace asegurado", "        0, false, 'reportado', 'portal', (select auth.uid()), p_request_id, v_title", "        0, true, 'reportado', 'portal', (select auth.uid()), p_request_id, v_title", 1, 1, /TEST 0574: el estado, el monto, el seguro y el origen los fija la función/],
    ["el caso nace con origen studio", "        0, false, 'reportado', 'portal', (select auth.uid()), p_request_id, v_title", "        0, false, 'reportado', 'studio', (select auth.uid()), p_request_id, v_title", 1, 1, /TEST 0574: el estado, el monto, el seguro y el origen los fija la función/],
    ["el hilo del caso no es is_case", "    true, v_code || ' · ' || v_title, v_claim_id, v_ahora, 1", "    false, v_code || ' · ' || v_title, v_claim_id, v_ahora, 1", 1, 1, /TEST 0574: el caso tiene su hilo/],
    ["el hilo del caso sin case_claim_id", "    true, v_code || ' · ' || v_title, v_claim_id, v_ahora, 1", "    true, v_code || ' · ' || v_title, null, v_ahora, 1", 1, 1, /TEST 0574: el cliente crea un caso/],
    ["el hilo del caso nace sin no leídos", "    true, v_code || ' · ' || v_title, v_claim_id, v_ahora, 1", "    true, v_code || ' · ' || v_title, v_claim_id, v_ahora, 0", 1, 1, /TEST 0574: el acuse no baja el no leído/],
    ["el título de la función sin mínimo", "  if pg_catalog.char_length(v_title) not between 3 and 120 then", "  if pg_catalog.char_length(v_title) not between 0 and 500 then", 1, 1, /TEST 0574: un título de 2 caracteres se rechaza/],
    ["el título sin juntar espacios", "pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_title, '')), '\\s+', ' ', 'g')", "pg_catalog.btrim(coalesce(p_title, ''))", 1, 1, /TEST 0574: el reclamo queda con el cliente y el tenant de la sesión/],
    ["cualquier tipo", "  if v_tipo not in ('dano', 'faltante', 'retraso', 'otro') then", "  if false then", 1, 1, /TEST 0574: un tipo que no existe se rechaza/],
    ["la descripción sin tope", "  if v_descripcion = '' or pg_catalog.char_length(v_descripcion) > 2000 then", "  if v_descripcion = '' then", 1, 1, /TEST 0574: una descripción de 2001 caracteres se rechaza/],
    // ── El acuse ──
    ["el acuse sin el número", "Este es tu número de caso: ' || v_code || '. Nuestro equipo", "Este es tu número de caso. Nuestro equipo", 1, 1, /TEST 0574: el acuse queda como mensaje del sistema/],
    ["el acuse con el texto que mande quien llama", "  p_acuse       boolean default true\n", "  p_acuse       text default null\n", 1, 1, /portal_caso_crear\(text, text, text, uuid, uuid, boolean\) does not exist/],
    ["el acuse va aunque se pida que no", "  if coalesce(p_acuse, true) then", "  if true then", 1, 1, /TEST 0574: con p_acuse falso, el hilo nace solo con el mensaje del cliente/],
    ["sin decirlo, no hay acuse", "  if coalesce(p_acuse, true) then", "  if coalesce(p_acuse, false) then", 1, 1, /TEST 0574: con p_acuse nulo el acuse va/],
    ["el acuse a la misma hora que el mensaje", "      v_ahora + interval '1 millisecond', 'acuse:' || v_claim_id::text", "      v_ahora, 'acuse:' || v_claim_id::text", 1, 1, /TEST 0574: el acuse va un instante después del mensaje del cliente/],
    ["el acuse como mensaje del cliente", "      v_yo.o_tenant_id, v_conv_id, 'out', 'DTD Cargo', null, v_acuse,", "      v_yo.o_tenant_id, v_conv_id, 'in', 'DTD Cargo', null, v_acuse,", 1, 1, /TEST 0574: el primer mensaje es del cliente|more than one row returned by a subquery/],
    ["el acuse cuenta como último movimiento", NO_ACUSE + "    order by m.sent_at desc, m.id desc", "    order by m.sent_at desc, m.id desc", 1, 1, /TEST 0574: con solo el acuse, el equipo no ha respondido/],
    ["el acuse cuenta como respuesta del equipo", "      and m.direction = 'out'\n" + NO_ACUSE, "      and m.direction = 'out'\n", 1, 1, /TEST 0574: con solo el acuse, el equipo no ha respondido/],
    // ── Responder y los 7 días ──
    ["un mensaje sin texto y sin archivos", "  if v_body = '' and not coalesce(p_con_archivos, false) then", "  if false then", 1, 1, /TEST 0574: un mensaje sin texto y sin archivos se rechaza/],
    ["un mensaje sin texto ni con archivos", "  if v_body = '' and not coalesce(p_con_archivos, false) then", "  if v_body = '' then", 1, 1, /TEST 0574: un mensaje sin texto entra si lleva archivos/],
    ["el plazo deja fuera el día 7", "    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '7 days' then", "    if v_resolved_at is not null and v_ahora - v_resolved_at >= interval '7 days' then", 1, 1, /TEST 0574: a los 7 días justos todavía entra/],
    ["el plazo es de 8 días", "    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '7 days' then", "    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '8 days' then", 1, 1, /TEST 0574: un segundo después de los 7 días ya no entra/],
    ["sin plazo", "    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '7 days' then", "    if false then", 1, 1, /TEST 0574: un segundo después de los 7 días ya no entra/],
    ["el plazo de 5 días", "    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '7 days' then", "    if v_resolved_at is not null and v_ahora - v_resolved_at > interval '5 days' then", 1, 1, /TEST 0574: a los 6 días la respuesta entra y dice que reabrió/],
    ["responder no reabre", "      status = case when c.status = 'resuelto' then 'abierto' else c.status end\n  where c.id = v_conv_id;", "      status = c.status\n  where c.id = v_conv_id;", 1, 1, /TEST 0574: el caso queda abierto y conserva cuándo se cerró/],
    ["responder abre también un caso en seguimiento", "      status = case when c.status = 'resuelto' then 'abierto' else c.status end\n  where c.id = v_conv_id;", "      status = 'abierto'\n  where c.id = v_conv_id;", 1, 1, /TEST 0574: en un caso en seguimiento la respuesta entra sin cambiar el estado/],
    ["responder en un hilo archivado", "    and c.channel = 'portal'\n    and c.deleted_at is null\n  for no key update of c;", "    and c.channel = 'portal'\n  for no key update of c;", 1, 1, /TEST 0574: un caso con el hilo archivado no recibe respuestas/],
    ["responder en un caso borrado", "    and k.client_id = v_yo.o_client_id\n    and k.deleted_at is null\n", "    and k.client_id = v_yo.o_client_id\n", 1, 1, /TEST 0574: un caso borrado no recibe respuestas/],
    // ── El sello del cierre ──
    ["el cierre no sella", "    new.last_resolved_at := pg_catalog.now();", "    null;", 1, 1, /TEST 0574: al pasar a resuelto queda sellado last_resolved_at/],
    ["resuelto sobre resuelto mueve el sello", "     and new.status = 'resuelto'\n     and old.status is distinct from 'resuelto' then", "     and new.status = 'resuelto' then", 1, 1, /TEST 0574: resuelto sobre resuelto no mueve el sello/],
    ["el sello también en los hilos sin caso", "  if new.case_claim_id is not null\n     and new.status = 'resuelto'", "  if new.status = 'resuelto'", 1, 1, /TEST 0574: el hilo sin caso no lleva sello de cierre/],
    ["el sello al reabrir", "     and new.status = 'resuelto'\n     and old.status is distinct from 'resuelto' then", "     and new.status is distinct from old.status then", 1, 1, /TEST 0574: el caso queda abierto y conserva cuándo se cerró/],
    ["sin el trigger del sello", "create trigger conversations_sello_cierre\n  before update of status on public.conversations\n  for each row execute function public.conversations_sello_cierre();\n", "", 1, 1, /0574: faltan la guarda del caso, el sello del cierre o la guarda de los archivos/],
    // ── El correlativo ──
    ["el correlativo recortado a tres cifras", "      || case when v_max < 1000 then pg_catalog.lpad(v_max::text, 3, '0') else v_max::text end;", "      || pg_catalog.lpad(v_max::text, 3, '0');", 1, 1, /TEST 0574: después del 999 viene el 1000, entero/],
    ["el correlativo sin relleno", "      || case when v_max < 1000 then pg_catalog.lpad(v_max::text, 3, '0') else v_max::text end;", "      || v_max::text;", 1, 1, /TEST 0574: el caso recibe el número RC-AAAA-NNN del año/],
    ["un choque de código no se reintenta", "v_choque not in ('client_claims_tenant_id_claim_code_key', 'client_claims_client_request_uidx') then", "v_choque not in ('client_claims_client_request_uidx') then", 1, 1, /TEST 0574: si otro camino toma el código, la función vuelve a intentar y crea el caso/],
    ["un solo intento", "      if v_intento >= 3 or v_choque not in", "      if v_intento >= 1 or v_choque not in", 1, 1, /TEST 0574: si otro camino toma el código, la función vuelve a intentar y crea el caso/],
    // ── La lista ──
    ["la lista sin frontera de cliente", "    and k.client_markbox = v_yo.o_markbox\n    and (k.client_id is null or k.client_id = v_yo.o_client_id)\n    and k.deleted_at is null\n  order by", "    and k.deleted_at is null\n  order by", 1, 1, /TEST 0574: otro cliente del mismo tenant no ve ningún caso ajeno en su lista/],
    ["la lista trae un hilo archivado", "   and c.client_id = v_yo.o_client_id\n   and c.deleted_at is null\n  left join lateral", "   and c.client_id = v_yo.o_client_id\n  left join lateral", 1, 1, /TEST 0574: un caso con el hilo archivado sigue en la lista, sin hilo/],
    // ── El principal ──
    ["una ficha sin Shipping Mark vale", "\n     or pg_catalog.btrim(coalesce(o_markbox, '')) = '' then", " then", 1, 1, /TEST 0574: una ficha sin Shipping Mark no crea casos/],
    ["un vínculo revocado vale", "      and cu.status = 'active'\n  ) principal", "  ) principal", 1, 3, /TEST 0574: un vínculo revocado no crea casos/],
    // ── La guarda del vínculo ──
    ["el equipo pone el caso de un hilo", "  if current_user = 'authenticated' then\n    raise exception 'El hilo de un caso solo lo crea el portal.'", "  if false then\n    raise exception 'El hilo de un caso solo lo crea el portal.'", 1, 1, /TEST 0574: el equipo no convierte un hilo en el de un caso/],
    ["la guarda con current_setting('role')", "  if current_user = 'authenticated' then\n    raise exception 'El hilo de un caso solo lo crea el portal.'", "  if current_setting('role') = 'authenticated' then\n    raise exception 'El hilo de un caso solo lo crea el portal.'", 1, 1, /TEST 0574: el cliente crea un caso/],
    ["un hilo con el caso de otro cliente", "      and (k.client_id is null or k.client_id = new.client_id)\n", "", 1, 1, /TEST 0574: un hilo no lleva el caso de otro cliente/],
    // ── Los archivos ──
    ["los archivos sin filtro de tenant", "  using (tenant_id = (select public.get_user_tenant_id())\n         and (select public.user_has_module('conversaciones', false)));\ncreate policy conversation_message_attachments_service_role", "  using ((select public.user_has_module('conversaciones', false)));\ncreate policy conversation_message_attachments_service_role", 1, 1, /TEST 0574: alguien del equipo de otro tenant no lee ningún archivo/],
    ["los archivos sin el módulo", "  using (tenant_id = (select public.get_user_tenant_id())\n         and (select public.user_has_module('conversaciones', false)));\ncreate policy conversation_message_attachments_service_role", "  using (tenant_id = (select public.get_user_tenant_id()));\ncreate policy conversation_message_attachments_service_role", 1, 1, /TEST 0574: alguien del equipo sin Conversaciones no lee ningún archivo/],
    ["los archivos sin RLS", "alter table public.conversation_message_attachments enable row level security;\n", "", 1, 1, /0574: conversation_message_attachments tiene que tener RLS/],
    ["el equipo escribe archivos", "grant select on public.conversation_message_attachments to authenticated;", "grant select, insert on public.conversation_message_attachments to authenticated;", 1, 1, /0574: conversation_message_attachments tiene que tener RLS/],
    ["anon lee archivos", "grant select on public.conversation_message_attachments to authenticated;", "grant select on public.conversation_message_attachments to authenticated, anon;", 1, 1, /0574: conversation_message_attachments tiene que tener RLS/],
    ["un archivo en un mensaje de otro tenant", "    where m.id = new.message_id and m.tenant_id = new.tenant_id\n  ) then", "    where m.id = new.message_id\n  ) then", 1, 1, /TEST 0574: un archivo no se cuelga de un mensaje de otro tenant/],
    ["seis archivos por mensaje", "  if v_total >= 5 then", "  if v_total >= 6 then", 1, 1, /TEST 0574: entran cinco archivos en un mensaje y el sexto no/],
    ["dos videos por mensaje", "  if new.kind = 'video' and v_videos >= 1 then", "  if new.kind = 'video' and v_videos >= 2 then", 1, 1, /TEST 0574: entra un video de 50 MB y el segundo video del mismo mensaje no/],
    ["una foto de cualquier peso", "    (kind = 'foto' and size_bytes <= 10485760\n", "    (kind = 'foto'\n", 1, 1, /TEST 0574: una foto de más de 10 MB no entra/],
    ["la ruta de cualquier tenant", "    check (storage_path like tenant_id::text || '/%'),", "    check (true),", 1, 1, /TEST 0574: la ruta tiene que empezar por el tenant de la fila/],
    ["el depósito público", "values ('soporte-adjuntos', 'soporte-adjuntos', false, 52428800,", "values ('soporte-adjuntos', 'soporte-adjuntos', true, 52428800,", 1, 1, /0574: el depósito soporte-adjuntos no quedó privado/],
    // ── Acceso (el postflight) ──
    ["crear para anon", "grant execute on function public.portal_caso_crear(text, text, text, uuid, uuid, boolean) to authenticated;", "grant execute on function public.portal_caso_crear(text, text, text, uuid, uuid, boolean) to authenticated, anon;", 1, 1, /0574: public\.portal_caso_crear\(text, text, text, uuid, uuid, boolean\) tiene que ser solo de authenticated/],
    ["listar para todos", "grant execute on function public.portal_casos_listar() to authenticated;", "grant execute on function public.portal_casos_listar() to public;", 1, 1, /0574: public\.portal_casos_listar\(\) tiene que ser solo de authenticated/],
    ["el principal para authenticated", "revoke all on function public.soporte_casos_principal() from public, anon, authenticated, service_role;", "revoke all on function public.soporte_casos_principal() from public, anon;\ngrant execute on function public.soporte_casos_principal() to authenticated;", 1, 1, /0574: public\.soporte_casos_principal\(\) es interna y no la ejecuta nadie/],
  ];

  for (const [nombre, from, to, cual, de, espera] of MUTANTES) {
    it(`MUTANTE «${nombre}» cae`, async () => {
      const run = await contract({ [MIGRACION]: mutar(FILE, from, to, cual, de) });
      expect(run.green).toBeUndefined();
      expect(run.error).toMatch(espera);
    }, SLOW);
  }

  /** Dos cambios a la vez: defensas que se cubren entre sí. */
  const MUTANTES_DOBLES: [string, [string, string][], RegExp][] = [
    [
      "responder sin ninguna comprobación de cliente",
      [
        ["    and k.client_id = v_yo.o_client_id\n", ""],
        ["    and c.tenant_id = v_yo.o_tenant_id\n    and c.client_id = v_yo.o_client_id\n", "    and c.tenant_id = v_yo.o_tenant_id\n"],
      ],
      /TEST 0574: otro cliente del mismo tenant no responde en un caso ajeno/,
    ],
    [
      "la lista sin tenant ni ficha (el mismo Shipping Mark en otro tenant)",
      [
        ["  where k.tenant_id = v_yo.o_tenant_id\n    and k.client_markbox = v_yo.o_markbox\n", "  where k.client_markbox = v_yo.o_markbox\n"],
        ["    and (k.client_id is null or k.client_id = v_yo.o_client_id)\n    and k.deleted_at is null\n  order by", "    and k.deleted_at is null\n  order by"],
      ],
      /TEST 0574: el cliente de otro tenant con el mismo Shipping Mark no ve ningún caso ajeno/,
    ],
    [
      "el índice de antes, sin el postflight que lo frena",
      [
        ["  where deleted_at is null and case_claim_id is null;", "  where deleted_at is null;"],
        ["WHERE ((deleted_at IS NULL) AND (case_claim_id IS NULL))' then\n    raise exception '0574: el índice de un hilo vivo", "WHERE (deleted_at IS NULL)' then\n    raise exception '0574: el índice de un hilo vivo"],
      ],
      /TEST 0574: el índice de un hilo vivo por cliente y canal vale solo para los hilos sin caso/,
    ],
  ];

  for (const [nombre, cambios, espera] of MUTANTES_DOBLES) {
    it(`MUTANTE «${nombre}» cae`, async () => {
      const mutada = cambios.reduce((texto, [from, to]) => mutar(texto, from, to), FILE);
      const run = await contract({ [MIGRACION]: mutada });
      expect(run.green).toBeUndefined();
      expect(run.error).toMatch(espera);
    }, SLOW);
  }

  it("REAPLICAR: el preflight aborta si los objetos ya existen", async () => {
    const run = await contract({ [MIGRACION]: `${FILE}\n${FILE}` });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/0574: los objetos de soporte por casos ya existen/);
  }, SLOW);

  const PREFLIGHT: [string, string, RegExp][] = [
    [
      "portal_post_message(text) cambió después de la 0431",
      "create or replace function public.portal_post_message(p_body text) returns uuid language plpgsql security definer set search_path = pg_catalog, public as $x$ begin return null; end; $x$;",
      /0574: public\.portal_post_message\(text\) no es la de la 0431/,
    ],
    [
      "portal_post_message(text, uuid) cambió después de la 0512",
      "create or replace function public.portal_post_message(p_body text, p_request_id uuid) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $x$ begin return null; end; $x$;",
      /0574: public\.portal_post_message\(text, uuid\) no es la de la 0512/,
    ],
    [
      "la restricción única del código del reclamo tiene otro nombre",
      "alter table public.client_claims rename constraint client_claims_tenant_id_claim_code_key to client_claims_codigo_unico;",
      /0574 requiere la restricción única client_claims_tenant_id_claim_code_key/,
    ],
    [
      "el catálogo de flags cambió después de la 0519",
      "create or replace function public.feature_flag_catalog() returns table (key text, enabled boolean, description text) language sql immutable set search_path = public, pg_catalog as $x$ select 'otro'::text, false, 'x'::text $x$;",
      /0574: feature_flag_catalog\(\) no es la de 0519/,
    ],
    [
      "el índice de hilos no es el de la 0106",
      "drop index public.conversations_client_channel_live_idx;\ncreate unique index conversations_client_channel_live_idx on public.conversations (tenant_id, client_id, channel);",
      /0574: conversations_client_channel_live_idx ausente o distinto de 0106/,
    ],
    [
      "falta el puente del portal",
      "drop function public.chatwoot_portal_tomar(uuid, integer, uuid);",
      /0574 requiere la función public\.chatwoot_portal_tomar\(uuid, integer, uuid\)/,
    ],
  ];

  for (const [nombre, sql, espera] of PREFLIGHT) {
    it(`PREFLIGHT: si ${nombre}, aborta sin crear nada`, async () => {
      const run = await contract(antesDeLaMigracion(sql));
      expect(run.green).toBeUndefined();
      expect(run.error).toMatch(espera);
    }, SLOW);
  }

  it("DESARME: con casos, títulos o archivos se niega si no se acepta la pérdida", async () => {
    const run = await contract({
      [`${NOMBRE}.test.sql`]: mutar(read(CONTRACT), "set local dtd.desarme_0574_perder_casos = 'si';\n", ""),
    });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/desarme 0574: hay \d+ hilo\(s\) de caso, \d+ título\(s\) y \d+ archivo\(s\)/);
  }, SLOW);

  it("DESARME: con soporte_casos encendido en un tenant se niega, aunque se acepte la pérdida", async () => {
    const run = await contract({
      [`${NOMBRE}.test.sql`]: mutar(
        read(CONTRACT),
        "select pg_temp.flag('T1', 'soporte_casos', false);\nset local dtd.desarme_0574_perder_casos = 'si';\n",
        "set local dtd.desarme_0574_perder_casos = 'si';\n",
      ),
    });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/desarme 0574: soporte_casos está encendido en 1 tenant\(s\)/);
  }, SLOW);

  /** Otra migración cambió, después de la 0574, algo que el desarme pisaría. */
  const DESARME_DERIVA: [string, string, RegExp][] = [
    [
      "portal_post_message(text)",
      "create or replace function public.portal_post_message(p_body text) returns uuid language plpgsql security definer set search_path = pg_catalog, public as $x$ begin return null; end; $x$;",
      /desarme 0574: public\.portal_post_message\(text\) ya no es la de la 0574/,
    ],
    [
      "portal_post_message(text, uuid)",
      "create or replace function public.portal_post_message(p_body text, p_request_id uuid) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $x$ begin return null; end; $x$;",
      /desarme 0574: public\.portal_post_message\(text, uuid\) ya no es la de la 0574/,
    ],
    [
      "feature_flag_catalog()",
      "create or replace function public.feature_flag_catalog() returns table (key text, enabled boolean, description text) language sql immutable set search_path = public, pg_catalog as $x$ select 'otro'::text, false, 'x'::text $x$;",
      /desarme 0574: feature_flag_catalog\(\) ya no es la de la 0574/,
    ],
  ];

  for (const [nombre, sql, espera] of DESARME_DERIVA) {
    it(`DESARME: si ${nombre} ya no es la de la 0574, aborta sin pisarla`, async () => {
      const marca = "\\ir ../desarmes/0574_desarme.sql";
      const run = await contract({
        [`${NOMBRE}.test.sql`]: mutar(read(CONTRACT), marca, `${sql}\n${marca}`, 1, 2),
      });
      expect(run.green).toBeUndefined();
      expect(run.error).toMatch(espera);
    }, SLOW);
  }

  it("aplicada en producción: queda sellada con la identidad exacta del ledger", () => {
    const archivo = readFileSync(resolve(ROOT, "supabase/migrations", MIGRACION));
    expect(BASELINE.pendingBelowCutoff).not.toHaveProperty(NOMBRE);
    expect(Number(NOMBRE.slice(0, 4))).toBeGreaterThan(BASELINE.cutoff);
    expect(LOCK.selladas[NOMBRE]).toMatchObject({
      bytes: archivo.length,
      ledger: { forma: "exacta" },
    });
    // La cabecera forma parte de los bytes guardados en el ledger.
    expect(FILE).toMatch(/NO APLICADA A PRODUCCIÓN/);
    // `set local` sin `reset`: los límites duran hasta el commit, con el ledger incluido.
    expect(FILE).toMatch(/^set local lock_timeout = '5s';\nset local statement_timeout = '30s';$/m);
    expect(FILE).not.toMatch(/^reset /m);
  });
});
