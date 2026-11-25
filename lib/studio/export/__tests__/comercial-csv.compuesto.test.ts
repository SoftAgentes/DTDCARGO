// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import type { SupabaseClient } from '@supabase/supabase-js';
import { invoicePageSynthetic, INVOICE_FIXTURE_DAY } from '@/lib/studio/fixtures/invoice-page-synthetic';
import { listInvoicePage } from '@/lib/studio/invoice-queries';
import { parseInvoiceListState } from '@/lib/studio/invoice-list-page';
import { buildFacturasCsv, FACTURAS_CSV_HEADERS } from '../comercial-csv';
const readCsv = (csv: string): string[][] => JSON.parse(execFileSync('python', ['-c',
  "import csv,io,json,sys; print(json.dumps(list(csv.reader(io.StringIO(sys.stdin.read().lstrip('\\ufeff'))))))",
], { input: csv, encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } }));
describe('Compuesto F18/F5: builder completo y página mantienen el mismo contrato CSV', () => {
  it('201 filas completas y 50 de página conservan las18columnas, tasa decimal y día explícito', async () => {
    const rates = [0.00000001, 0.004, 12.34567891, 1234.5];
    const literals = ['0.00000001', '0.004', '12.34567891', '1234.50'];
    const all = invoicePageSynthetic().map((row, index) => ({ ...row, fx_rate: rates[index % rates.length],
      due_date: INVOICE_FIXTURE_DAY, client_name: 'Cliente ficticio, "composición"\nsegunda línea' }));
    const copy = structuredClone(all);
    const complete = readCsv(buildFacturasCsv(all, INVOICE_FIXTURE_DAY));
    expect(complete).toHaveLength(202); expect(complete[0]).toEqual([...FACTURAS_CSV_HEADERS]);
    expect(complete.every(row => row.length === 18)).toBe(true);
    all.forEach((_, index) => {
      expect(complete[index + 1][7]).toBe(literals[index % literals.length]);
      expect(complete[index + 1][2]).toBe('No');
    });
    const raw = all.slice(50, 100).map(row => ({ ...row, fx_rate: String(row.fx_rate) }));
    const client = { rpc: async () => ({ data: { rows: raw, counts: { all: 201, pending: 200, overdue: 0, paid: 1 },
      total: 201, page: 2, pageSize: 50 }, error: null }) } as unknown as SupabaseClient;
    const page = await listInvoicePage(client, parseInvoiceListState({ page: '2', sort: 'invoice_code', dir: 'asc' }), INVOICE_FIXTURE_DAY);
    const csv = readCsv(buildFacturasCsv(page.invoices, page.today));
    expect(csv).toHaveLength(51); expect(csv[0]).toEqual(complete[0]);
    expect(csv.slice(1)).toEqual(complete.slice(51, 101));
    expect(page.total).toBe(201); expect(page.counts.paid).toBe(1); expect(page.today).toBe(INVOICE_FIXTURE_DAY);
    expect(all).toEqual(copy);
    // Solo cambia el día: prueba que no se perdió al resolver el merge.
    const nextDay = readCsv(buildFacturasCsv(page.invoices, '2026-11-25'));
    expect(nextDay.slice(1).every(row => row[2] === 'Sí')).toBe(true);
  });
});
