// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MAIL_TEMPLATE_SEED } from "@/scripts/seed-mail-templates";
import { varsDeFacturaEmitida, type FacturaParaCorreo } from "../invoice-mail-vars";
import { buildSampleVars, renderTemplateClient } from "../mail-sample-vars";
import { extractVariables } from "../mail-types";
import { renderTemplate } from "../mail/render-template";
import { sendEmail } from "../mail/send-email";

const transport = vi.hoisted(() => vi.fn().mockResolvedValue({ ok: true, id: "SYNTHETIC" }));
vi.mock("../mail/resend-api", () => ({ resendSend: transport }));
const seed = MAIL_TEMPLATE_SEED.find(row => row.slug === "invoice_emitted")!;
const template = { ...seed, variables: extractVariables(`${seed.subject} ${seed.body_html}`) };
const invoice = (over: Partial<FacturaParaCorreo> = {}): FacturaParaCorreo => ({
  invoice_code: "F-2026-0117", client_name: "Cliente ficticio", client_markbox: "DTD-1234",
  shipment_code: "S-DEMO", currency: "USD", fx_rate: null, total_amount: 1234.5, due_date: null, ...over,
});

describe("SDD-0687: render humano de factura", () => {
  it.each(["USD", "VES", "USDT", "CNY"])("no presenta total nativo %s como USD", (currency) => {
    const input = invoice({ currency, fx_rate: 36.51259999 });
    const copy = structuredClone(input);
    const vars = varsDeFacturaEmitida(input, "2026-11-24", "2026-12-24");
    expect(renderTemplate(template.subject, vars)).toBe(`DTD Cargo · Factura F-2026-0117 por ${currency} 1.234,50`);
    expect(renderTemplate(template.body_html, vars)).toContain(`${currency} 1.234,50`);
    expect(vars.total_original).toBe("1.234,50");
    expect(vars.moneda_factura).toBe(currency);
    expect(vars.total_usd).toBe(currency === "USD" ? "1.234,50" : "—");
    if (currency === "VES") {
      expect(vars.total_ves).toBe("1.234,50");
      expect(vars.bcv_rate).toBe("36,51259999");
    } else {
      expect(vars.total_ves).toBe("—");
      expect(vars.bcv_rate).toBe("—");
    }
    expect(input).toEqual(copy);
    expect(vars.issue_date).toBe("2026-11-24");
    expect(vars.due_date).toBe("2026-12-24");
    expect(vars.shipment_code).toBe("S-DEMO");
  });
  it.each([[0, "0,00"], [-1234.5, "-1.234,50"], [1234567.89, "1.234.567,89"], [NaN, "—"], [Infinity, "—"], [null, "—"], [undefined, "—"]])("conserva cero/signo o ausencia %s", (amount, expected) => {
    const vars = varsDeFacturaEmitida(invoice({ total_amount: amount as number }), "i", "d");
    expect(vars.total_usd).toBe(expected);
    expect(vars.total_original).toBe(expected);
    expect(renderTemplate(template.body_html, vars)).not.toMatch(/\{\{\w+\}\}/);
  });
  it.each([[0, "0"], [-36.51259999, "-36,51259999"], [1234.56789123, "1.234,56789123"], [null, "—"], [NaN, "—"]])("no recorta precisión de tasa %s", (rate, expected) => {
    expect(varsDeFacturaEmitida(invoice({ currency: "VES", fx_rate: rate as number | null }), "i", "d").bcv_rate).toBe(expected);
  });
  it("preview y renderer usan los mismos valores y conservan variables ajenas", () => {
    const vars = buildSampleVars(template.slug, template.variables);
    expect(vars.total_original).toBe("4.250,00");
    expect(vars.moneda_factura).toBe("USD");
    expect(buildSampleVars("invoice_emitted", ["total_ves", "bcv_rate"])).toEqual({ total_ves: "—", bcv_rate: "—" });
    expect(renderTemplateClient(template.body_html, vars)).toBe(renderTemplate(template.body_html, vars));
    expect(buildSampleVars("team_invitation", ["invitation_link", "cbm", "desconocida"])).toEqual({
      invitation_link: "https://dtdcargo.com/invitar/SAMPLE_TOKEN_XYZ", cbm: "12.5", desconocida: "[desconocida]", inviter_name: "Sam Maan",
    });
    expect(extractVariables(template.body_html)).toEqual(expect.arrayContaining(["total_original", "moneda_factura"]));
  });
  it("las plantillas anteriores resuelven claves sin presentar el nominal como USD", () => {
    // Fragmentos literales del seed 9d4a48a8c; fixture durable también en checkout shallow.
    const subject = "DTD Cargo · Factura {{invoice_code}} por USD {{total_usd}}";
    const body = '<tr><td style="padding:6px 12px;color:#6B6B6B;">Total USD</td><td style="padding:6px 12px;color:#0F1E3D;font-family:\'JetBrains Mono\',monospace;">USD {{total_usd}}</td></tr>' +
      '<tr><td style="padding:6px 12px;color:#6B6B6B;">Equivalente VES</td><td style="padding:6px 12px;color:#0F1E3D;font-family:\'JetBrains Mono\',monospace;">Bs. {{total_ves}} @ BCV {{bcv_rate}}</td></tr>';
    for (const currency of ["USD", "VES", "USDT", "CNY"]) {
      const vars = varsDeFacturaEmitida(invoice({ currency, fx_rate: null }), "i", "d");
      const output = renderTemplate(subject + body, vars);
      expect(output).not.toMatch(/\{\{\w+\}\}/);
      expect(output).toContain(`USD ${currency === "USD" ? "1.234,50" : "—"}`);
      expect(output).toContain("@ BCV —");
      const preview = buildSampleVars("invoice_emitted", extractVariables(subject + body));
      expect(renderTemplateClient(subject + body, preview)).not.toMatch(/\{\{\w+\}\}/);
    }
  });
  it.each(["USD", "VES", "USDT", "CNY"])("el cuerpo %s del transporte local coincide con el render y conserva destinatario y metadata", async (currency) => {
    const vars = varsDeFacturaEmitida(invoice({ currency }), "2026-11-24", "2026-12-24");
    const metadata = { source_ref: "F-2026-0117", event: "invoice_emitted" };
    let logged: unknown;
    const local = { from: (table: string) => {
      const q = {
        select: () => q, eq: () => q,
        maybeSingle: async () => ({ data: table === "mail_config" ? { from_email: "origen@example.invalid", from_name: "Sintético", test_mode: false } : table === "mail_templates" ? { id: "TPL-DEMO", active: true, ...template } : null }),
        insert: (value: unknown) => { logged = value; return q; },
        single: async () => ({ data: { id: "LOG-DEMO" }, error: null }),
        update: () => q,
      };
      return q;
    }, rpc: async () => ({ error: null }) };
    const result = await sendEmail(local as unknown as SupabaseClient, "TENANT-DEMO", { templateSlug: "invoice_emitted", to: "destino@example.invalid", vars, metadata });
    expect(result.ok).toBe(true);
    const payload = transport.mock.calls.at(-1)![0];
    expect(payload.html).toBe(renderTemplate(template.body_html, vars));
    expect(payload.subject).toBe(renderTemplate(template.subject, vars));
    expect(payload.to).toBe("destino@example.invalid");
    expect(logged).toMatchObject({ rendered_variables: vars, metadata: expect.objectContaining(metadata) });
    const output = process.env.INVOICE_MAIL_EVIDENCE_DIR;
    if (output) {
      mkdirSync(output, { recursive: true });
      writeFileSync(path.join(output, `transporte-local-${currency}.json`), JSON.stringify({ payload, logged }, null, 2));
    }
  });
});
