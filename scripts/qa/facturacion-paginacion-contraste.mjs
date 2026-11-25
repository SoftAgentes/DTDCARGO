// Lo invoca SOLO el runner de PostgreSQL nuevo de F18, después del relevo.
// Las consultas las ejecutan listInvoices/listInvoicePage reales, por un
// transporte local que traduce su superficie Supabase a ese mismo contenedor.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const load = createRequire(import.meta.url);
load('tsx/cjs');
const literal = value => value == null ? 'null' : typeof value === 'number' ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
const column = name => { assert.match(name, /^[a-z_]+$/); return `"${name}"`; };

export async function contrastarFacturacion({ runRoot, runAsUser, output }) {
  const { listInvoices, listInvoicePage, tabCounts } = load('../../lib/studio/invoice-queries.ts');
  const { parseInvoiceListSearchParams, invoiceListHref, invoiceListExportHref } = load('../../lib/studio/invoice-list-page.ts');
  const { buildFacturasCsv } = load('../../lib/studio/export/comercial-csv.ts');
  runRoot(`insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name,status,paid_amount,created_at)
    select ('dddddddd-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
      'aaaaaaaa-0000-4000-8000-000000000001','F-CSV-'||lpad(n::text,6,'0'),'CSV-FICTICIO','Cliente ficticio CSV',
      case when n=201 then 'pagada' else 'emitida' end, case when n=201 then 100 else 0 end,
      '2026-01-01T00:00:00Z'::timestamptz - n * interval '1 second' from generate_series(1,201) n;
    insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name,status,deleted_at) values
      ('eeeeeeee-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000001','F-CSV-AJENA','CSV-FICTICIO','Ajena ficticia','pagada',null),
      ('eeeeeeee-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000001','F-CSV-ELIMINADA','CSV-FICTICIO','Eliminada ficticia','pagada',now());`);
  const calls = [];
  const db = {
    from(table) {
      assert.equal(table, 'invoices');
      let fields = ''; const where = []; const orders = []; let cap;
      const query = {
        select(cols) { fields = cols.split(',').map(s => column(s.trim())).join(','); return query; },
        is(key, value) { assert.equal(value, null); where.push(`${column(key)} is null`); return query; },
        eq(key, value) { where.push(`${column(key)}=${literal(value)}`); return query; },
        or(filter) {
          where.push('(' + filter.split(',').map(part => {
            const match = part.match(/^([a-z_]+)\.ilike\.(.*)$/); assert.ok(match, part);
            return `${column(match[1])} ilike ${literal(match[2])}`;
          }).join(' or ') + ')');
          return query;
        },
        order(key, { ascending }) { orders.push(`${column(key)} ${ascending ? 'asc' : 'desc'}`); return query; },
        limit(value) { assert.ok(Number.isSafeInteger(value) && value > 0); cap = value; return query; },
        then(resolve, reject) {
          const sql = `select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from (select ${fields} from public.invoices ${where.length ? 'where ' + where.join(' and ') : ''} order by ${orders.join(',')} limit ${cap}) r`;
          calls.push({ kind: 'legacy', sql });
          return Promise.resolve().then(() => ({ data: runAsUser(sql), error: null })).then(resolve, reject);
        },
      };
      return query;
    },
    async rpc(name, args) {
      assert.equal(name, 'studio_invoice_page');
      const sql = `select public.studio_invoice_page(${Object.entries(args).map(([key, value]) => {
        assert.match(key, /^p_[a-z_]+$/); return `${key}=>${literal(value)}`;
      }).join(',')})`;
      calls.push({ kind: 'rpc', args });
      return { data: runAsUser(sql), error: null };
    },
  };
  const day = '2026-11-24';
  const legacyRows = await listInvoices(db, { clientMarkbox: 'CSV-FICTICIO' });
  const legacyPaid = await listInvoices(db, { clientMarkbox: 'CSV-FICTICIO', tab: 'paid' });
  const legacyFound = await listInvoices(db, { clientMarkbox: 'CSV-FICTICIO', tab: 'paid', q: 'F-CSV-000201' });
  const legacyCsv = buildFacturasCsv(legacyPaid, day);
  assert.equal(legacyRows.length, 200); assert.equal(tabCounts(legacyRows).paid, 0);
  assert.equal(legacyPaid.length, 0); assert.equal(legacyFound.length, 1);
  const paidUrl = invoiceListExportHref('client=CSV-FICTICIO&tab=paid&page=5&sort=invoice_code&dir=asc');
  const paid = await listInvoicePage(db, parseInvoiceListSearchParams(new URL(paidUrl, 'http://ficticio.invalid').searchParams), day);
  const paidCsv = buildFacturasCsv(paid.invoices, paid.today);
  assert.equal(paid.counts.all, 201); assert.equal(paid.counts.paid, 1); assert.equal(paid.invoices.length, 1);
  assert.ok(paidCsv.includes('F-CSV-000201')); assert.ok(!legacyCsv.includes('F-CSV-000201'));
  const current = new URLSearchParams('client=CSV-FICTICIO&page=2&sort=invoice_code&dir=desc');
  const page = await listInvoicePage(db, parseInvoiceListSearchParams(current), day);
  const pageCsv = buildFacturasCsv(page.invoices, page.today);
  const codes = pageCsv.replace(/^\uFEFF/, '').split('\r\n').slice(1).map(line => line.split(',')[0]);
  assert.deepEqual(codes, page.invoices.map(row => row.invoice_code));
  assert.equal(codes.length, 50); assert.equal(codes[0], 'F-CSV-000151');
  const searchUrl = invoiceListHref('client=CSV-FICTICIO&q=F-CSV-&sort=invoice_code&dir=asc&page=1', { q: 'F-CSV-0001', page: 2 });
  const searchState = parseInvoiceListSearchParams(new URL(searchUrl, 'http://ficticio.invalid').searchParams);
  const search = await listInvoicePage(db, searchState, day);
  assert.equal(searchState.page, 1); assert.equal(search.total, 100); assert.equal(search.page, 1);
  assert.equal(search.invoices[0].invoice_code, 'F-CSV-000100');
  fs.writeFileSync(path.join(output, 'legacy-pagadas.csv'), legacyCsv);
  fs.writeFileSync(path.join(output, 'pagina-pagadas.csv'), paidCsv);
  fs.writeFileSync(path.join(output, 'pagina-2-desc.csv'), pageCsv);
  const receipt = { mode: 'Lectores y builder reales, RPC PostgreSQL real sobre el mismo fixture nuevo',
    syntheticInvoices: 201, legacy: { loaded: legacyRows.length, paidCount: tabCounts(legacyRows).paid, csvPaidRows: legacyPaid.length, searchedPaidRows: legacyFound.length },
    newPage: { paidCount: paid.counts.paid, csvPaidRows: paid.invoices.length, effectivePage: paid.page },
    page2: { total: page.total, rows: codes.length, firstCode: codes[0], csvOrderEqualsPage: true },
    debounce: { url: searchUrl, requestedPage: searchState.page, returnedPage: search.page, total: search.total, firstCode: search.invoices[0].invoice_code }, calls };
  fs.writeFileSync(path.join(output, 'contraste-csv.json'), JSON.stringify(receipt, null, 2));
  return receipt;
}
