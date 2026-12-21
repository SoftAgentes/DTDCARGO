// @vitest-environment node
/**
 * SDD-0719 (PR D) · La migración 0576 corrida de verdad sobre PostgreSQL embebido.
 *
 * El contrato `supabase/tests/0576_soporte_casos_puente.test.sql` monta la misma cadena REAL que el de
 * la 0574, más la 0361 (`merge_clients` vigente), aplica la 0574 y la 0576 y las llama como las llama
 * cada quien: el servidor de Studio (service_role), el cliente del portal con su sesión y alguien del
 * equipo. Al final ensaya el desarme y lo repite.
 *
 * CONTROL ROJO: sin la 0576 el contrato cae en la primera aserción.
 * MUTANTES: cada uno es una 0576 coherente con un defecto y tiene que caer en la aserción (o en el
 * postflight) que lo nombra.
 *
 * Mutantes que NO se prueban porque son equivalentes, con el motivo:
 *  - quitar la búsqueda previa de `ya_estaba` en el registro: el `on conflict do nothing` da lo mismo
 *    (se prueba el mutante que quita las dos);
 *  - bajar el plazo del huérfano a 0 min: el contrato corre en una sola transacción y `now()` no se
 *    mueve, así que un mensaje recién escrito nunca es «anterior a now()» (se prueba subirlo a 25);
 *  - quitar `m.direction = 'out'` del registro: ningún mensaje del cliente lleva `chatwoot:<id>`;
 *  - `if v_id is not null` del cierre → `if true`: sin carrera el insert nunca choca (n sale del
 *    conteo), así que el contrato secuencial no lo distingue; protege dos cierres simultáneos;
 *  - quitar el filtro `p_max_videos > 0 or not cab.con_video` de la cola: con 0 videos libres el bucle
 *    salta igual los videos sin gastar el tope; el filtro solo evita leerlos y bloquearlos;
 *  - quitar `p.direction = 'in'` de `primero`: el primer mensaje de un caso siempre es la descripción
 *    del cliente (el acuse va después), y `primero` solo se usa para el encabezado del caso.
 *
 * Lo que PGlite no prueba: Storage real, dos sesiones a la vez y las tablas reales que `merge_clients`
 * toca además de clientes, hilos y reclamos (aquí son dobles con las columnas que lee).
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const NOMBRE = "0576_soporte_casos_puente";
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
/** Las aserciones del contrato. Si cambia, se cambia aquí a propósito. */
const ASERCIONES = 138;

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
    const green = rows.map((row) => String(row.resultado ?? "")).find((text) => text.startsWith("TEST 0576"));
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

/** Antes de aplicar la 0576, mete `sql` en el contrato (para probar su preflight). */
function antesDeLaMigracion(sql: string): Record<string, string> {
  const marca = `\\ir ../migrations/${MIGRACION}`;
  return { [`${NOMBRE}.test.sql`]: mutar(read(CONTRACT), marca, `${sql}\n${marca}`) };
}

const HUERFANO =
  "        and not (\n          pg_catalog.btrim(m.body) = ''\n          and m.sent_at < pg_catalog.now() - interval '15 minutes'\n";
const SIN_ARCHIVOS_REZAGADOS =
  "    and m.sent_at <= pg_catalog.now() - interval '15 minutes'\n    and not (\n      pg_catalog.btrim(m.body) = ''\n      and not exists (\n        select 1 from public.conversation_message_attachments a\n        where a.message_id = m.id and a.tenant_id = p_tenant_id\n      )\n    );";
const YA_ESTABA =
  "  if exists (\n    select 1 from public.conversation_message_attachments a\n    where a.tenant_id = p_tenant_id and a.chatwoot_attachment_id = p_chatwoot_attachment_id\n  ) then\n    return 'ya_estaba';\n  end if;\n";
const CONFLICTO = "  on conflict (tenant_id, chatwoot_attachment_id) where chatwoot_attachment_id is not null do nothing;\n";

describe("SDD-0719 · 0576 Soporte del portal por casos, el puente (PGlite)", () => {
  it("el contrato pasa entero con la 0576", async () => {
    const run = await contract();
    expect(run.error).toBeNull();
    expect(run.green).toBe(`TEST 0576 GREEN: ${ASERCIONES} aserciones`);
  }, SLOW);

  it("CONTROL ROJO: sin la 0576 el contrato cae en la primera aserción", async () => {
    const run = await contract({ [MIGRACION]: "select 1;" });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/TEST 0576: las firmas viejas de la cola y de la vuelta ya no existen/);
  }, SLOW);

  /** [nombre, desde, hacia, cuál aparición, de cuántas, lo que tiene que decir el rojo] */
  const MUTANTES: [string, string, string, number, number, RegExp][] = [
    // ── La cola ──
    ["la cola toma un mensaje sin texto que espera sus archivos", "      and not (pg_catalog.btrim(cab.body) = '' and not cab.con_archivos)\n", "", 1, 1, /TEST 0576: un mensaje sin texto y sin archivos todavía no sale/],
    ["un huérfano frena el hilo", HUERFANO, "        and not (\n          false\n          and m.sent_at < pg_catalog.now() - interval '15 minutes'\n", 1, 1, /TEST 0576: un huérfano de más de 15 min se salta/],
    ["el huérfano a los 25 min", HUERFANO, HUERFANO.replace("'15 minutes'", "'25 minutes'"), 1, 1, /TEST 0576: un huérfano de más de 15 min se salta/],
    ["sin tope de videos", "    if v_hilo.con_video and p_max_videos is not null and v_videos >= p_max_videos then", "    if false then", 1, 1, /TEST 0576: con p_max_videos = 1 se reclama un solo mensaje con video por llamada/],
    ["el tope de videos no cuenta", "    if v_hilo.con_video then\n      v_videos := v_videos + 1;\n    end if;\n", "", 1, 1, /TEST 0576: con p_max_videos = 1 se reclama un solo mensaje con video por llamada/],
    ["un video vencido cuenta como video", "               where a.message_id = m.id and a.tenant_id = p_tenant_id and a.kind = 'video'\n                 and a.purged_at is null\n", "               where a.message_id = m.id and a.tenant_id = p_tenant_id and a.kind = 'video'\n", 1, 1, /TEST 0576: un video ya purgado no cuenta como video/],
    ["primero siempre", "    primero := not exists (", "    primero := true or not exists (", 1, 1, /TEST 0576: con sus archivos registrados el mensaje sin texto sale, con con_archivos y sin primero/],
    ["sin el código del caso", "      select k.claim_code, k.case_title into caso_codigo, caso_titulo", "      select null, k.case_title into caso_codigo, caso_titulo", 1, 1, /TEST 0576: la cola da el primer mensaje del caso con su código, su título y primero/],
    ["con_archivos sin mirar los archivos", "             exists (\n               select 1 from public.conversation_message_attachments a\n               where a.message_id = m.id and a.tenant_id = p_tenant_id\n             ) as con_archivos,", "             false as con_archivos,", 1, 1, /TEST 0576: con sus archivos registrados el mensaje sin texto sale/],
    ["un vacío cuenta como rezagado", SIN_ARCHIVOS_REZAGADOS, "    and m.sent_at <= pg_catalog.now() - interval '15 minutes';", 1, 1, /TEST 0576: un mensaje sin texto y sin archivos no cuenta como rezagado/],
    // ── La vuelta ──
    ["sin texto entra siempre", "     and not (v_acepta and coalesce(p_archivos, 0) > 0) then", "     and false then", 1, 1, /TEST 0576: sin texto ni archivos da sin_texto/],
    ["sin texto nunca entra", "     and not (v_acepta and coalesce(p_archivos, 0) > 0) then", "     then", 1, 1, /TEST 0576: sin texto y con archivos entra en el hilo del caso/],
    ["acepta archivos en el hilo sin caso", "  v_acepta := v_caso is not null and exists (", "  v_acepta := exists (", 1, 1, /TEST 0576: en el hilo sin caso un mensaje sin texto sigue dando sin_texto/],
    ["acepta archivos sin mirar soporte_casos", "    where f.tenant_id = p_tenant_id and f.key = 'soporte_casos' and f.enabled", "    where f.tenant_id = p_tenant_id and f.key = 'chatwoot_portal' and f.enabled", 1, 2, /TEST 0576: con soporte_casos apagado un mensaje sin texto da sin_texto/],
    ["el reintento se mira después del texto", "  if v_id is not null then\n    resultado := 'duplicado';", "  if false then\n    resultado := 'duplicado';", 1, 1, /TEST 0576: el reintento da duplicado con los adjuntos de Chatwoot ya registrados/],
    ["el reintento sin los adjuntos ya registrados", "      where a.message_id = v_id and a.tenant_id = p_tenant_id and a.chatwoot_attachment_id is not null\n", "      where false\n", 1, 1, /TEST 0576: el reintento da duplicado con los adjuntos de Chatwoot ya registrados/],
    ["la vuelta sin decir si acepta", "  acepta_archivos := v_acepta;\n", "", 1, 1, /TEST 0576: sin texto ni archivos da sin_texto y dice que el hilo del caso acepta archivos/],
    // ── El registro de los adjuntos ──
    ["cualquier ruta del tenant", "     or pg_catalog.left(p_storage_path, 111) <> p_tenant_id::text || '/' || v_hilo::text || '/' || v_mensaje::text || '/' then", "     then", 1, 1, /TEST 0576: una ruta de otro hilo no se registra/],
    ["una ruta con más carpetas", "     or p_storage_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\\.[a-z0-9]{1,5}$'\n", "", 1, 1, /TEST 0576: una ruta con más carpetas no se registra/],
    ["registra en el hilo sin caso", "    on c.id = m.conversation_id and c.tenant_id = p_tenant_id and c.case_claim_id is not null\n", "    on c.id = m.conversation_id and c.tenant_id = p_tenant_id\n", 1, 1, /TEST 0576: un adjunto de un mensaje del hilo sin caso no se registra/],
    ["seis archivos sin decirlo", "  if v_total >= 5 then\n    return 'demasiados';", "  if v_total >= 6 then\n    return 'demasiados';", 1, 1, /TEST 0576: el sexto no entra y lo dice/],
    ["dos videos sin decirlo", "  if p_kind = 'video' and v_videos >= 1 then", "  if false then", 1, 1, /TEST 0576: el segundo video del mensaje no entra y lo dice/],
    ["el adjunto queda como del portal", "    p_tenant_id, v_mensaje, p_storage_path, p_file_name, p_content_type, p_size_bytes, p_kind, 'chatwoot',", "    p_tenant_id, v_mensaje, p_storage_path, p_file_name, p_content_type, p_size_bytes, p_kind, 'portal',", 1, 1, /TEST 0576: con origin chatwoot, su id y su mensaje/],
    // ── La purga ──
    ["se purga con cualquier plazo", "  if p_mas_viejos_que is null or p_mas_viejos_que < interval '1 hour' then", "  if p_mas_viejos_que is null then", 1, 1, /TEST 0576: no se purga con un plazo de menos de 1 h/],
    ["los mensajes con archivos ocupan el lote", "      and not exists (\n        select 1 from public.conversation_message_attachments a where a.message_id = v.id\n      )\n    order by v.sent_at, v.id", "    order by v.sent_at, v.id", 1, 1, /TEST 0576: respeta el tope por llamada/],
    ["los hilos sin caso ocupan el lote", "    where c.case_claim_id is not null\n      and pg_catalog.btrim(v.body) = ''", "    where pg_catalog.btrim(v.body) = ''", 1, 1, /TEST 0576: respeta el tope por llamada/],
    ["la purga sin tope", "    limit least(greatest(coalesce(p_limite, 200), 1), 1000)\n  ) candidato;", "  ) candidato;", 1, 1, /TEST 0576: respeta el tope por llamada/],
    ["vencidos a los 10 meses", "  where a.purged_at is null\n    and a.created_at < pg_catalog.now() - interval '12 months'", "  where a.purged_at is null\n    and a.created_at < pg_catalog.now() - interval '10 months'", 1, 1, /TEST 0576: vencidos da solo el archivo de más de 12 meses/],
    ["vencidos repite los purgados", "  where a.purged_at is null\n    and a.created_at < pg_catalog.now() - interval '12 months'", "  where a.created_at < pg_catalog.now() - interval '12 months'", 1, 1, /TEST 0576: un archivo ya purgado no vuelve a salir/],
    ["sellar sin mirar la edad", "    and a.purged_at is null\n    and a.created_at < pg_catalog.now() - interval '12 months';", "    and a.purged_at is null;", 1, 1, /TEST 0576: sellar marca solo el vencido/],
    ["barrer lo reciente", "    and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < pg_catalog.now() - interval '24 hours'\n", "", 1, 2, /TEST 0576: por barrer: pendientes y revisión de más de 24 h y el huérfano/],
    ["barrer otro depósito", "  where o.bucket_id = 'soporte-adjuntos'\n    and greatest(", "  where true\n    and greatest(", 1, 1, /TEST 0576: por barrer: pendientes y revisión de más de 24 h y el huérfano/],
    ["barrer lo registrado", "    and not exists (\n      select 1 from public.conversation_message_attachments a where a.storage_path = o.name\n    )", "    and true", 1, 2, /TEST 0576: por barrer: pendientes y revisión de más de 24 h y el huérfano|no sobra lo que se movió hace poco ni lo que tiene fila/],
    ["barrer por la fecha de creación (un move la conserva)", "    and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < pg_catalog.now()", "    and o.created_at < pg_catalog.now()", 1, 2, /TEST 0576: no sobra lo que se movió hace poco ni lo que tiene fila/],
    ["la segunda pregunta sin mirar la fila", "    and not exists (\n      select 1 from public.conversation_message_attachments a where a.storage_path = o.name\n    )", "    and true", 2, 2, /TEST 0576: antes de borrar se vuelve a preguntar/],
    ["la segunda pregunta sin mirar la edad", "    and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < pg_catalog.now() - interval '24 hours'\n", "", 2, 2, /TEST 0576: antes de borrar se vuelve a preguntar/],
    ["la segunda pregunta por la fecha de creación", "    and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < pg_catalog.now()", "    and o.created_at < pg_catalog.now()", 2, 2, /TEST 0576: antes de borrar se vuelve a preguntar/],
    ["el tope de la cola cuenta lo leído (limit antes de saltar videos)", "    order by cab.sent_at, cab.id\n    for no key update of c skip locked", "    order by cab.sent_at, cab.id\n    limit v_limite\n    for no key update of c skip locked", 1, 1, /TEST 0576: con diez hilos de video adelante, el de texto sale/],
    ["la cola sin tope", "    exit when v_tomados >= v_limite;\n", "", 1, 1, /TEST 0576: el tope de la cola cuenta lo reclamado/],
    ["el duplicado sin el cliente", "    mensaje_id := v_id;\n    cliente_id := v_cliente;\n", "    mensaje_id := v_id;\n", 1, 2, /TEST 0576: el duplicado devuelve el cliente/],
    ["los intentos no suman", "    set intentos = i.intentos + 1, error", "    set intentos = 1, error", 1, 1, /TEST 0576: cada fallo de descarga suma uno/],
    ["el intento con cualquier texto", "  if p_error is null or p_error !~ '^[a-z0-9_]{1,40}$' then\n    raise exception 'chatwoot_portal_adjunto_fallo", "  if p_error is null then\n    raise exception 'chatwoot_portal_adjunto_fallo", 1, 1, /TEST 0576: el error de un intento es un código|chatwoot_portal_adjunto_intentos_error_check/],
    ["registrar no borra los intentos", "  delete from public.chatwoot_portal_adjunto_intentos i\n  where i.tenant_id = p_tenant_id", "  perform 1 from public.chatwoot_portal_adjunto_intentos i\n  where i.tenant_id = p_tenant_id", 1, 1, /TEST 0576: al registrar el adjunto se borran sus intentos/],
    ["los intentos sin RLS", "alter table public.chatwoot_portal_adjunto_intentos enable row level security;\n", "", 1, 1, /0576: chatwoot_portal_adjunto_intentos tiene que tener RLS/],
    ["el intento para authenticated", "grant execute on function public.chatwoot_portal_adjunto_fallo(uuid, bigint, text) to service_role;", "grant execute on function public.chatwoot_portal_adjunto_fallo(uuid, bigint, text) to service_role, authenticated;", 1, 1, /0576: public\.chatwoot_portal_adjunto_fallo\(uuid, bigint, text\) tiene que ser solo de service_role/],
    ["la purga no toca el contador", "    where c.id in (select b.conversation_id from borrados b where b.direction = 'in')", "    where false", 1, 1, /TEST 0576: purgar el vacío del cliente le resta su no leído/],
    ["el contador cuenta lo borrado", "        and not exists (select 1 from borrados b2 where b2.id = q.id)\n", "", 1, 1, /TEST 0576: purgar el vacío del cliente le resta su no leído/],
    ["el cierre cuenta como respuesta al purgar", "            and coalesce(o.external_msg_id, '') not like 'cierre:%'\n", "", 1, 1, /TEST 0576: si el equipo ya lo había leído/],
    ["el cierre cambia la actividad del hilo al purgar", "    set unread_count = least(c.unread_count, (", "    set last_message_at = pg_catalog.now() + interval '1 minute', unread_count = least(c.unread_count, (", 1, 1, /TEST 0576: la purga conserva la fecha del hilo/],
    ["el acuse cuenta como respuesta del equipo", "            and o.external_msg_id is distinct from 'acuse:' || c.case_claim_id::text\n", "", 1, 1, /TEST 0576: purgar el vacío del cliente le resta su no leído|si el equipo ya lo había leído/],
    ["el contador se resta a ciegas", "    set unread_count = least(c.unread_count, (", "    set unread_count = least(greatest(c.unread_count - 1, 0), 99999 + (", 1, 1, /TEST 0576: si el equipo ya lo había leído, el contador no baja/],
    // ── La fusión ──
    ["la fusión archiva el hilo del caso", "     and cv.case_claim_id is null\n", "", 1, 1, /TEST 0576: el hilo del caso pasa vivo, con su caso, a la ficha que queda/],
    ["un caso de la que queda archiva el chat de la otra", "          and c2.case_claim_id is null\n", "", 1, 1, /TEST 0576: el chat de la ficha anulada pasa vivo si la que queda solo tiene un caso/],
    // ── El mensaje de cierre ──
    ["el cierre también en el hilo sin caso", "  v_casos := v_caso is not null and exists (", "  v_casos := exists (", 1, 1, /TEST 0576: cerrar el hilo sin caso no escribe cierre/],
    ["el cierre sin mirar soporte_casos", "    where f.tenant_id = p_tenant_id and f.key = 'soporte_casos' and f.enabled\n  );\n\n  -- El espejo atrasado", "    where f.tenant_id = p_tenant_id and f.key = 'chatwoot_portal' and f.enabled\n  );\n\n  -- El espejo atrasado", 1, 1, /TEST 0576: con soporte_casos apagado cerrar no escribe cierre/],
    ["el cierre al reabrir", "  if v_nuevo = 'resuelto' and v_casos then", "  if v_casos then", 1, 1, /TEST 0576: reabrir no escribe cierre/],
    ["un solo cierre por caso", "    select pg_catalog.count(*)::integer + 1 into v_n", "    select 1 into v_n", 1, 1, /TEST 0576: el cierre escribe el mensaje fijo|reabrir y volver a cerrar escribe un cierre nuevo/],
    ["el cierre sin el código", "      'Cerramos tu caso ' || coalesce(v_codigo, '') || '. Si necesitas", "      'Cerramos tu caso. Si necesitas", 1, 1, /TEST 0576: el cierre escribe el mensaje fijo del sistema con el código/],
    ["el cierre como mensaje del cliente", "      p_tenant_id, v_hilo, 'out', 'DTD Cargo', null,", "      p_tenant_id, v_hilo, 'in', 'DTD Cargo', null,", 1, 1, /TEST 0576: el cierre escribe el mensaje fijo del sistema/],
    ["P2 sin espera", "  if v_nuevo = 'resuelto' and v_casos and exists (\n    select 1\n    from public.conversation_messages m\n    left join public.chatwoot_portal_salida s", "  if false and exists (\n    select 1\n    from public.conversation_messages m\n    left join public.chatwoot_portal_salida s", 1, 1, /TEST 0576: con el mensaje del cliente sin llegar a Chatwoot no cierra/],
    ["P2 enviando no cuenta", "s.estado in ('pendiente', 'enviando'))", "s.estado in ('pendiente'))", 1, 1, /TEST 0576: mientras se envía tampoco cierra/],
    ["P2 pendiente no cuenta", "s.estado in ('pendiente', 'enviando'))", "s.estado in ('enviando'))", 1, 1, /TEST 0576: un mensaje en pendiente \(reintento programado\) frena el cierre/],
    ["lo ya enviado frena el cierre", "(s.message_id is null or s.estado in ('pendiente', 'enviando'))", "(true or s.estado in ('pendiente', 'enviando'))", 1, 1, /TEST 0576: al resolver el caso devuelve el cliente/],
    ["P2 sin filtro sent_at", "      and m.sent_at > coalesce(v_cerrado, '-infinity'::timestamptz)\n", "", 1, 1, /TEST 0576: un mensaje anterior al último cierre que no salió no frena el siguiente/],
    ["P2 vacío viejo cuenta", "      and (pg_catalog.btrim(m.body) <> ''\n           or m.sent_at >=", "      and (true\n           or m.sent_at >=", 1, 1, /TEST 0576: reabrir y volver a cerrar escribe un cierre nuevo|pasados 15 min el vacío es un huérfano/],
    ["el vacío reciente no cuenta", "           or m.sent_at >= pg_catalog.now() - interval '15 minutes'\n", "", 1, 1, /TEST 0576: el vacío reciente de un cliente que reabre con archivos frena el cierre/],
    ["P2 solo con flag (quita v_casos)", "  if v_nuevo = 'resuelto' and v_casos and exists (\n    select 1\n    from public.conversation_messages m\n    left join public.chatwoot_portal_salida s", "  if v_nuevo = 'resuelto' and exists (\n    select 1\n    from public.conversation_messages m\n    left join public.chatwoot_portal_salida s", 1, 1, /TEST 0576: con soporte_casos apagado cerrar no escribe cierre/],
    ["P2 dirección out cuenta", "      and m.direction = 'in'\n      and m.sent_at > coalesce(v_cerrado", "      and m.sent_at > coalesce(v_cerrado", 1, 1, /TEST 0576: al resolver el caso devuelve el cliente/],
    ["lo que está detrás de un atascado frena", "          and s2.estado = 'atascado'\n", "          and false\n", 1, 1, /TEST 0576: un atascado en cabeza no deja el caso sin poder cerrarse/],
    ["el atascado mismo frena", "s.estado in ('pendiente', 'enviando'))", "s.estado in ('pendiente', 'enviando', 'atascado'))", 1, 1, /TEST 0576: un atascado en cabeza no deja el caso sin poder cerrarse/],
    ["solo cuenta el atascado posterior al cierre", "          and s2.estado = 'atascado'\n", "          and s2.estado = 'atascado'\n          and m2.sent_at > v_cerrado\n", 1, 1, /TEST 0576: un atascado anterior al último cierre también deja pasar el cierre/],
    ["el empate de hora no mira el id", "          and (m2.sent_at, m2.id) < (m.sent_at, m.id)\n", "          and m2.sent_at < m.sent_at\n", 1, 1, /TEST 0576: empate de hora: el pendiente con id mayor está detrás del atascado/],
    ["el corte nulo frena", "      and m.sent_at >= (select e.corte from public.chatwoot_portal_estado e where e.tenant_id = p_tenant_id)\n", "      and m.sent_at >= coalesce((select e.corte from public.chatwoot_portal_estado e where e.tenant_id = p_tenant_id), '-infinity'::timestamptz)\n", 1, 1, /TEST 0576: con el corte de la cola nulo nada frena el cierre/],
    ["el plazo del vacío en 1 min", "           or m.sent_at >= pg_catalog.now() - interval '15 minutes'\n", "           or m.sent_at >= pg_catalog.now() - interval '1 minute'\n", 1, 1, /TEST 0576: a los 10 min el vacío todavía frena/],
    ["la ficha borrada frena", "        where cl.id = v_cliente and cl.tenant_id = p_tenant_id and cl.deleted_at is null\n", "        where cl.id = v_cliente and cl.tenant_id = p_tenant_id\n", 1, 1, /TEST 0576: con la ficha borrada, lo que la cola ya no manda no frena el cierre/],
    ["lo anterior al corte frena", "      and m.sent_at >= (select e.corte from public.chatwoot_portal_estado e where e.tenant_id = p_tenant_id)\n", "", 1, 1, /TEST 0576: un mensaje anterior al corte de la cola no frena el cierre/],
    ["el entrante de Chatwoot frena", "      and (m.external_msg_id is null or m.external_msg_id not like 'chatwoot:%')\n      and (s.message_id is null", "      and (s.message_id is null", 1, 1, /TEST 0576: un entrante que ya vino de Chatwoot no frena el cierre/],
    ["P3 sin coalesce en resp", "      and m.direction = 'out'\n      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n      and coalesce(m.external_msg_id, '') not like 'cierre:%'", "      and m.direction = 'out'\n      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n      and m.external_msg_id not like 'cierre:%'", 1, 1, /TEST 0576: una respuesta sin external_msg_id cuenta como respuesta/],
    ["P3 sin coalesce en ult", "      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n      and coalesce(m.external_msg_id, '') not like 'cierre:%'\n    order by", "      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n      and m.external_msg_id not like 'cierre:%'\n    order by", 1, 1, /TEST 0576: una respuesta sin external_msg_id cuenta como respuesta y como dirección/],
    ["P4 ult cuenta cierre", "      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n      and coalesce(m.external_msg_id, '') not like 'cierre:%'\n    order by", "      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n    order by", 1, 1, /TEST 0576: en la lista el cierre no es respuesta ni dirección/],
    ["el cierre cuenta como respuesta", "      and m.direction = 'out'\n      and m.external_msg_id is distinct from 'acuse:' || k.id::text\n      and coalesce(m.external_msg_id, '') not like 'cierre:%'", "      and m.direction = 'out'\n      and m.external_msg_id is distinct from 'acuse:' || k.id::text", 1, 1, /TEST 0576: en la lista el cierre no es respuesta/],
    ["P4 fecha sin cierre", "         greatest(ult.sent_at, cie.sent_at), ult.direction::text", "         ult.sent_at, ult.direction::text", 1, 1, /TEST 0576: en la lista el cierre no es respuesta ni dirección, pero sí el último movimiento/],
    ["P4 orden sin cierre", "  order by coalesce(greatest(ult.sent_at, cie.sent_at), k.created_at) desc, k.id", "  order by coalesce(ult.sent_at, k.created_at) desc, k.id", 1, 1, /TEST 0576: en la lista, el caso cerrado hace 30 min va antes/],
    // ── Acceso (el postflight) ──
    ["la cola para authenticated", "grant execute on function public.chatwoot_portal_tomar(uuid, integer, uuid, integer) to service_role;", "grant execute on function public.chatwoot_portal_tomar(uuid, integer, uuid, integer) to service_role, authenticated;", 1, 1, /0576: public\.chatwoot_portal_tomar\(uuid, integer, uuid, integer\) tiene que ser solo de service_role/],
    ["la purga para authenticated", "grant execute on function public.soporte_casos_purgar_vacios(interval, integer) to service_role;", "grant execute on function public.soporte_casos_purgar_vacios(interval, integer) to service_role, authenticated;", 1, 1, /0576: public\.soporte_casos_purgar_vacios\(interval, integer\) tiene que ser solo de service_role/],
    ["el barrido para anon", "grant execute on function public.soporte_adjuntos_por_barrer(integer) to service_role;", "grant execute on function public.soporte_adjuntos_por_barrer(integer) to service_role, anon;", 1, 1, /0576: public\.soporte_adjuntos_por_barrer\(integer\) tiene que ser solo de service_role/],
    ["la fusión para anon", "grant execute on function public.merge_clients(uuid, uuid) to authenticated, service_role;", "grant execute on function public.merge_clients(uuid, uuid) to authenticated, service_role, anon;", 1, 1, /0576: merge_clients tiene que seguir security definer/],
    ["queda la firma vieja de la vuelta", "drop function public.chatwoot_portal_respuesta(uuid, bigint, bigint, text, timestamptz, bigint);\n", "", 1, 1, /0576: quedó una firma vieja de la cola o de la vuelta|TEST 0576: las firmas viejas/],
  ];

  for (const [nombre, from, to, cual, de, espera] of MUTANTES) {
    it(`MUTANTE «${nombre}» cae`, async () => {
      const run = await contract({ [MIGRACION]: mutar(FILE, from, to, cual, de) });
      expect(run.green).toBeUndefined();
      expect(run.error).toMatch(espera);
    }, SLOW);
  }

  // El lote y el borrado protegen por separado los mensajes. Quitar ambas
  // comprobaciones debe seguir haciendo fallar los controles de conservación.
  it("MUTANTE «la purga borra un mensaje con archivos» cae", async () => {
    const lote = "      and not exists (\n        select 1 from public.conversation_message_attachments a where a.message_id = v.id\n      )\n";
    const borrado = "      and not exists (\n        select 1 from public.conversation_message_attachments a where a.message_id = m.id\n      )\n";
    const run = await contract({ [MIGRACION]: mutar(mutar(FILE, lote, ""), borrado, "") });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/TEST 0576: se quedan el reciente, el que tiene archivos y el del hilo sin caso/);
  }, SLOW);

  it("MUTANTE «la purga borra un mensaje de un hilo sin caso» cae", async () => {
    const lote = "    where c.case_claim_id is not null\n      and pg_catalog.btrim(v.body) = ''";
    const borrado = "where c.id = m.conversation_id and c.tenant_id = m.tenant_id and c.case_claim_id is not null\n      )\n      and not exists (";
    const sinFiltro = "where c.id = m.conversation_id and c.tenant_id = m.tenant_id\n      )\n      and not exists (";
    const mutada = mutar(mutar(FILE, lote, "    where pg_catalog.btrim(v.body) = ''"), borrado, sinFiltro);
    const run = await contract({ [MIGRACION]: mutada });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/TEST 0576: se quedan el reciente, el que tiene archivos y el del hilo sin caso/);
  }, SLOW);

  it("MUTANTE «el registro sin idempotencia (ni búsqueda previa ni on conflict)» cae", async () => {
    const mutada = mutar(mutar(FILE, YA_ESTABA, ""), CONFLICTO, ";\n");
    const run = await contract({ [MIGRACION]: mutada });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/TEST 0576: el mismo adjunto otra vez da ya_estaba/);
  }, SLOW);

  it("REAPLICAR: el preflight aborta si los objetos ya existen", async () => {
    const run = await contract({ [MIGRACION]: `${FILE}\n${FILE}` });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/0576: el puente de soporte por casos ya existe; no se reaplica/);
  }, SLOW);

  const PREFLIGHT: [string, string, RegExp][] = [
    [
      "chatwoot_portal_tomar cambió después de la 0519",
      "create or replace function public.chatwoot_portal_tomar(p_tenant_id uuid, p_limite integer default 20, p_conversation_id uuid default null) returns table (mensaje_id uuid, hilo_id uuid, autor text, cuerpo text, enviado_at timestamptz, intento integer, verificar boolean, identificador uuid, contacto_id bigint, contacto_source_id text, conversacion_id bigint) language plpgsql security definer set search_path = '' as $x$ begin return; end; $x$;",
      /0576: public\.chatwoot_portal_tomar\(uuid, integer, uuid\) no es la de la 0519/,
    ],
    [
      "chatwoot_portal_rezagados cambió después de la 0519",
      "create or replace function public.chatwoot_portal_rezagados(p_tenant_id uuid) returns table (sin_llegar integer, atascados integer) language plpgsql stable security definer set search_path = '' as $x$ begin return query select 0, 0; end; $x$;",
      /0576: public\.chatwoot_portal_rezagados\(uuid\) no es la de la 0519/,
    ],
    [
      "chatwoot_portal_respuesta cambió después de la 0520",
      "create or replace function public.chatwoot_portal_respuesta(p_tenant_id uuid, p_chatwoot_conversation_id bigint, p_chatwoot_message_id bigint, p_cuerpo text, p_enviado_at timestamptz, p_chatwoot_user_id bigint default null) returns table (resultado text, cliente_id uuid) language plpgsql security definer set search_path = '' as $x$ begin return; end; $x$;",
      /0576: public\.chatwoot_portal_respuesta\(uuid, bigint, bigint, text, timestamptz, bigint\) no es la de la 0520/,
    ],
    [
      "merge_clients cambió después de la 0361",
      "create or replace function public.merge_clients(p_survivor_id uuid, p_merged_id uuid) returns jsonb language plpgsql security definer set search_path = public as $x$ begin return null; end; $x$;",
      /0576: public\.merge_clients\(uuid, uuid\) no es la de la 0361/,
    ],
    [
      "chatwoot_portal_estado_hilo cambió después de la 0521",
      "create or replace function public.chatwoot_portal_estado_hilo(p_tenant_id uuid, p_chatwoot_conversation_id bigint) returns table (resultado text, estado text) language plpgsql security definer set search_path = '' as $x$ begin return; end; $x$;",
      /0576: public\.chatwoot_portal_estado_hilo\(uuid, bigint\) no es la de la 0521/,
    ],
    [
      "portal_casos_listar cambió después de la 0574",
      "create or replace function public.portal_casos_listar() returns table (claim_id uuid, claim_code text, title text, claim_type text, claim_status text, created_at timestamptz, conversation_id uuid, hilo_estado text, resolved_at timestamptz, ultimo_mensaje_at timestamptz, ultimo_mensaje_dir text, equipo_respondio boolean) language plpgsql stable security definer set search_path = '' as $x$ begin return; end; $x$;",
      /0576: public\.portal_casos_listar\(\) no es la de la 0574/,
    ],
    [
      "falta assert_studio_role",
      "drop function public.assert_studio_role(text[]);",
      /0576 requiere la función public\.assert_studio_role\(text\[\]\)/,
    ],
    [
      "falta el índice único de los adjuntos de Chatwoot",
      "drop index public.conversation_message_attachments_chatwoot_uidx;",
      /0576 requiere el índice único de chatwoot_attachment_id de la 0574/,
    ],
  ];

  for (const [nombre, sql, espera] of PREFLIGHT) {
    it(`PREFLIGHT: si ${nombre}, aborta sin crear nada`, async () => {
      const run = await contract(antesDeLaMigracion(sql));
      expect(run.green).toBeUndefined();
      expect(run.error).toMatch(espera);
    }, SLOW);
  }

  it("DESARME: con soporte_casos encendido en un tenant se niega", async () => {
    const run = await contract({
      [`${NOMBRE}.test.sql`]: mutar(read(CONTRACT), "select pg_temp.flag('T1', 'soporte_casos', false);\n\\ir ../desarmes/0576_desarme.sql", "\\ir ../desarmes/0576_desarme.sql"),
    });
    expect(run.green).toBeUndefined();
    expect(run.error).toMatch(/desarme 0576: soporte_casos está encendido en 1 tenant\(s\)/);
  }, SLOW);

  /** Otra migración cambió, después de la 0576, algo que el desarme pisaría. */
  const DESARME_DERIVA: [string, string, RegExp][] = [
    [
      "chatwoot_portal_rezagados",
      "create or replace function public.chatwoot_portal_rezagados(p_tenant_id uuid) returns table (sin_llegar integer, atascados integer) language plpgsql stable security definer set search_path = '' as $x$ begin return query select 0, 0; end; $x$;",
      /desarme 0576: chatwoot_portal_rezagados ya no es la de la 0576/,
    ],
    [
      "merge_clients",
      "create or replace function public.merge_clients(p_survivor_id uuid, p_merged_id uuid) returns jsonb language plpgsql security definer set search_path = public as $x$ begin return null; end; $x$;",
      /desarme 0576: merge_clients ya no es la de la 0576/,
    ],
    [
      "chatwoot_portal_estado_hilo",
      "create or replace function public.chatwoot_portal_estado_hilo(p_tenant_id uuid, p_chatwoot_conversation_id bigint) returns table (resultado text, estado text, cierre_cliente_id uuid, cierre_codigo text) language plpgsql security definer set search_path = '' as $x$ begin return; end; $x$;",
      /desarme 0576: chatwoot_portal_estado_hilo ya no es la de la 0576/,
    ],
    [
      "una segunda firma de la cola",
      "create function public.chatwoot_portal_tomar(p_tenant_id uuid) returns void language sql as $x$ select $x$;",
      /desarme 0576: chatwoot_portal_tomar ya no es la de la 0576/,
    ],
  ];

  for (const [nombre, sql, espera] of DESARME_DERIVA) {
    it(`DESARME: si ${nombre} ya no es la de la 0576, aborta sin pisarla`, async () => {
      const marca = "\\ir ../desarmes/0576_desarme.sql";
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
      md5: "30c2b9977618d08dcf88f66b55aaf25f",
      ledger: { forma: "exacta" },
    });
    // La cabecera forma parte de los bytes guardados en el ledger.
    expect(FILE).toMatch(/NO APLICADA A PRODUCCIÓN/);
    expect(FILE).toMatch(/^set local lock_timeout = '5s';\nset local statement_timeout = '30s';$/m);
    expect(FILE).not.toMatch(/^reset /m);
  });
});
