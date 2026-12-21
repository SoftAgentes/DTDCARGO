// @vitest-environment node
/**
 * Tests del motor de auto-facturación de la OV (SDD-0072 · Fase 2 · capa pura).
 *
 * Cubre los criterios de aceptación de la sección 6 (Fase 2) del spec:
 *  - canAutoInvoice: GATING (§3.5) — cada requisito faltante NO factura.
 *  - computeReceiptInvoiceAmount: monto parcial proporcional al snapshot por cajas
 *    + ajuste final exacto + sin denominador.
 *  - nextStatusAfterInvoice: parcial (quedan cajas) / facturada (todas) vía grafo.
 *  - salesOrderAcceptsInvoicing: bloquea OV terminal/cancelada.
 *
 * Idempotencia y montos REALES se prueban acá sin DB (helpers puros). El guard
 * anti-race con la columna prealertas.invoice_id vive en la action (testeada por la
 * lógica de elegibilidad/monto + revisión).
 */

import { afterEach, describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
const posting=vi.hoisted(()=>vi.fn(async()=>({ok:true})));
vi.mock("@/lib/studio/accounting/invoice-posting",()=>({postInvoiceJournalEntry:posting}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
import { autoInvoiceForReceipt } from "../actions";
import {
  canAutoInvoice,
  computeReceiptInvoiceAmount,
  nextStatusAfterInvoice,
  salesOrderAcceptsInvoicing,
  type ReceiptForInvoicing,
} from "../invoicing";

const TENANT="11111111-1111-4111-8111-111111111111";
const INVOICE="22222222-2222-4222-8222-222222222222";
type Filtro = { col: string; op: "eq" | "is" | "neq" | "in" | "ilike"; value: unknown };
type OpcionesIo = {
  receipt?: Record<string, unknown>;
  prealertas?: Record<string, unknown>[];
  shipments?: Record<string, unknown>[];
  consolidationItems?: Record<string, unknown>[];
  guardInvoices?: Record<string, unknown>[];
  guardReadError?: unknown;
  prealertaReadError?: unknown;
};
function filtra(rows: Record<string, unknown>[], filters: Filtro[]): Record<string, unknown>[] {
  return rows.filter((row) =>
    filters.every((f) => {
      const val = row[f.col];
      if (f.op === "eq") return val === f.value;
      if (f.op === "is") return (val ?? null) === f.value;
      if (f.op === "neq") return val !== f.value;
      if (f.op === "in") return Array.isArray(f.value) && f.value.includes(val);
      const pat = String(f.value).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
      return typeof val === "string" && new RegExp(`^${pat}$`, "i").test(val);
    }),
  );
}
function invoiceIo(payload:Record<string,unknown>,readRows:unknown[]=[],readError:unknown=null,opts:OpcionesIo={}){
  const reads:{columns:string;filters:[string,unknown][]}[]=[];
  const guardReads:{columns:string;filters:[string,unknown][]}[]=[];
  const rpc=vi.fn(async()=>{vi.setSystemTime(new Date("2026-10-21T04:00:00Z"));return {data:payload,error:null};});
  const receiptRow:Record<string,unknown>={receipt_code:"R",is_orphan:false,boxes:1,total_cbm:1,total_weight_kg:10,prealerta_id:"p",invoice_verified_at:"2026-10-20T12:00:00Z",client_markbox:null,shipment_id:null,sales_order_id:null,deleted_at:null,...opts.receipt};
  const prealertasRows=opts.prealertas ?? [{id:"p",tenant_id:TENANT,client_markbox:null,shipment_id:null,sales_order_id:"so-1",deleted_at:null}];
  const shipmentsRows=opts.shipments ?? [];
  const consolidationItems=opts.consolidationItems ?? [];
  const guardInvoices=opts.guardInvoices ?? [];
  const admin={rpc,from(table:string){
    let columns="";const filters:Filtro[]=[];let limit=Infinity;let desde=0;let hasta=Infinity;
    const recorta=(rows:Record<string,unknown>[])=>rows.slice(desde,hasta===Infinity?undefined:hasta+1).slice(0,limit);
    const reply=()=>{
      if(table==="warehouse_receipts_cn")return {data:receiptRow,error:null};
      if(table==="prealerta_documents")return {data:[{doc_type:"packing"}],error:null};
      if(table==="prealertas")return {data:opts.prealertaReadError?null:filtra(prealertasRows,filters),error:opts.prealertaReadError??null};
      if(table==="consolidation_items")return {data:filtra(consolidationItems,filters),error:null};
      if(table==="shipments")return {data:recorta(filtra(shipmentsRows,filters)),error:null};
      if(table==="invoices"){
        if(!columns.includes("issued_at")){
          guardReads.push({columns,filters:filters.map(f=>[f.col,f.value])});
          return {data:opts.guardReadError?null:recorta(filtra(guardInvoices,filters)),error:opts.guardReadError??null};
        }
        reads.push({columns,filters:filters.map(f=>[f.col,f.value])});
        return {data:readRows,error:readError};
      }
      throw Error("unexpected table "+table);
    };
    const q={
      select:(value:string)=>{columns=value;return q;},
      eq:(k:string,v:unknown)=>{filters.push({col:k,op:"eq",value:v});return q;},
      is:(k:string,v:unknown)=>{filters.push({col:k,op:"is",value:v});return q;},
      neq:(k:string,v:unknown)=>{filters.push({col:k,op:"neq",value:v});return q;},
      in:(k:string,v:unknown[])=>{filters.push({col:k,op:"in",value:v});return q;},
      ilike:(k:string,v:unknown)=>{filters.push({col:k,op:"ilike",value:v});return q;},
      order:()=>q,
      range:(a:number,b:number)=>{desde=a;hasta=b;return q;},
      limit:(n:number)=>{limit=n;return q;},
      maybeSingle:async()=>{const r=reply();return {data:Array.isArray(r.data)?r.data[0]??null:r.data,error:r.error};},
      then:(r:(v:ReturnType<typeof reply>)=>unknown)=>Promise.resolve(reply()).then(r),
    };
    return q;
  }} as unknown as SupabaseClient;
  return {admin,rpc,reads,guardReads};
}
const emitted={outcome:"invoiced",invoice_id:INVOICE,invoice_code:"F-C1",base_amount:10.25,iva_amount:0,total_amount:10.25};
afterEach(()=>{vi.useRealTimers();posting.mockClear();});
describe("C1 · asiento de orden conserva fecha persistida",()=>{
  it("usa issued_at aditivo aunque el RPC termine otro día",async()=>{
    vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date("2026-10-21T03:59:59.999Z"));
    const state=invoiceIo({...emitted,issued_at:"2026-10-20"});
    expect(await autoInvoiceForReceipt({admin:state.admin,tenantId:TENANT,receiptId:"r"})).toMatchObject({ok:true});
    expect(posting).toHaveBeenCalledWith(expect.objectContaining({entryDate:"2026-10-20",totalAmount:10.25}));
    expect(state.reads).toEqual([]);expect(state.rpc).toHaveBeenCalledOnce();
  });
  it("DB anterior: sólo campo ausente habilita readback mínimo de esa factura",async()=>{
    const state=invoiceIo(emitted,[{id:INVOICE,tenant_id:TENANT,issued_at:"2026-09-10"}]);
    expect(await autoInvoiceForReceipt({admin:state.admin,tenantId:TENANT,receiptId:"r"})).toMatchObject({ok:true});
    expect(posting).toHaveBeenCalledWith(expect.objectContaining({entryDate:"2026-09-10"}));
    expect(state.reads).toEqual([{columns:"id, tenant_id, issued_at",filters:[["id",INVOICE],["tenant_id",TENANT],["deleted_at",null]]}]);
    expect(state.rpc).toHaveBeenCalledOnce();
  });
  it.each([null,"","2026-02-30","2026-10-20T00:00:00Z",42])("campo presente inválido %j no cae a reloj/readback",async issued_at=>{
    const state=invoiceIo({...emitted,issued_at});
    const result=await autoInvoiceForReceipt({admin:state.admin,tenantId:TENANT,receiptId:"r"});
    expect(result).toMatchObject({ok:false,reason:expect.stringMatching(/emitida.*asiento pendiente/i)});
    expect(posting).not.toHaveBeenCalled();expect(state.reads).toEqual([]);expect(state.rpc).toHaveBeenCalledOnce();
  });
  it.each([
    {label:"ausente",rows:[]},
    {label:"múltiple",rows:[{id:INVOICE,tenant_id:TENANT,issued_at:"2026-10-20"},{id:INVOICE,tenant_id:TENANT,issued_at:"2026-10-20"}]},
    {label:"tenant ajeno",rows:[{id:INVOICE,tenant_id:"otro",issued_at:"2026-10-20"}]},
    {label:"id ajeno",rows:[{id:"otro",tenant_id:TENANT,issued_at:"2026-10-20"}]},
    {label:"fecha inválida",rows:[{id:INVOICE,tenant_id:TENANT,issued_at:"2026-02-30"}]},
    {label:"error",rows:[],error:{code:"57014"}},
  ])("readback $label deja asiento pendiente sin segunda emisión",async({rows,error})=>{
    const state=invoiceIo(emitted,rows,error);
    expect(await autoInvoiceForReceipt({admin:state.admin,tenantId:TENANT,receiptId:"r"})).toMatchObject({ok:false,reason:expect.stringMatching(/emitida.*asiento pendiente/i)});
    expect(posting).not.toHaveBeenCalled();expect(state.rpc).toHaveBeenCalledOnce();
  });
  it("already_invoiced conserva resultado y no inicia readback/posting",async()=>{
    const state=invoiceIo({...emitted,outcome:"already_invoiced"});
    expect(await autoInvoiceForReceipt({admin:state.admin,tenantId:TENANT,receiptId:"r"})).toMatchObject({ok:false,notApplicable:true});
    expect(posting).not.toHaveBeenCalled();expect(state.reads).toEqual([]);
  });
});

describe("SDD-0731 · el motor legado no duplica ni contradice una pre-orden o factura", () => {
  const CLIENTE = "DTD-1001";
  it("no emite si ya existe una pre-orden para el mismo embarque de la recepción", async () => {
    const state = invoiceIo({ ...emitted }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardInvoices: [{ id: "i-pre", tenant_id: TENANT, shipment_id: "s1", status: "borrador", invoice_code: "F-PO-1", deleted_at: null }],
    });
    const r = await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("F-PO-1") });
    expect(r).not.toMatchObject({ notApplicable: true });
    expect(state.rpc).not.toHaveBeenCalled();
    expect(posting).not.toHaveBeenCalled();
    expect(state.guardReads[0]?.filters).toContainEqual(["shipment_id", ["s1"]]);
  });

  it("una factura del mismo cliente en la MISMA consolidación bloquea (aunque esté facturada al aliado)", async () => {
    const state = invoiceIo({ ...emitted }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
        { id: "ci2", tenant_id: TENANT, shipment_id: "s2", consolidation_id: "k64", created_at: "2026-10-01" },
        { id: "ci3", tenant_id: TENANT, shipment_id: "s-otro", consolidation_id: "k64", created_at: "2026-10-01" },
      ],
      shipments: [
        { id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null },
        { id: "s2", tenant_id: TENANT, client_markbox: " dtd-1001 ", deleted_at: null },
        { id: "s-otro", tenant_id: TENANT, client_markbox: "DTD-9999", deleted_at: null },
      ],
      guardInvoices: [{ id: "i-em", tenant_id: TENANT, shipment_id: "s2", status: "emitida", invoice_code: "F-EM-1", deleted_at: null }],
    });
    const r = await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("F-EM-1") });
    expect(r).not.toMatchObject({ notApplicable: true });
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.guardReads[0]?.filters).toContainEqual(["shipment_id", ["s1", "s2"]]);
  });

  it("una factura vieja del mismo cliente en OTRO contenedor NO bloquea la recepción nueva", async () => {
    const state = invoiceIo({ ...emitted, issued_at: "2026-10-20" }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
        { id: "ci2", tenant_id: TENANT, shipment_id: "s-viejo", consolidation_id: "k63", created_at: "2026-09-01" },
      ],
      shipments: [
        { id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null },
        { id: "s-viejo", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null },
      ],
      guardInvoices: [{ id: "old", tenant_id: TENANT, shipment_id: "s-viejo", status: "emitida", invoice_code: "F-OLD", deleted_at: null }],
    });
    expect(await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" })).toMatchObject({ ok: true, invoiceCode: "F-C1" });
    expect(state.rpc).toHaveBeenCalledOnce();
    expect(state.guardReads[0]?.filters).toContainEqual(["shipment_id", ["s1"]]);
  });

  it("una pre-orden anulada o borrada y una factura anulada NO bloquean", async () => {
    const state = invoiceIo({ ...emitted, issued_at: "2026-10-20" }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardInvoices: [
        { id: "i-anul-pre", tenant_id: TENANT, shipment_id: "s1", status: "anulada", invoice_code: "F-AN-1", deleted_at: null },
        { id: "i-anul-fac", tenant_id: TENANT, shipment_id: "s1", status: "anulada", invoice_code: "F-AN-2", deleted_at: null },
        { id: "i-borr", tenant_id: TENANT, shipment_id: "s1", status: "borrador", invoice_code: "F-DEL-1", deleted_at: "2026-10-01T00:00:00Z" },
      ],
    });
    expect(await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" })).toMatchObject({ ok: true, invoiceCode: "F-C1" });
    expect(state.rpc).toHaveBeenCalledOnce();
  });

  it("el reintento tras una factura legada sin shipment_id sigue idempotente", async () => {
    const state = invoiceIo({ ...emitted, outcome: "already_invoiced" }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardInvoices: [{ id: "legacy", tenant_id: TENANT, shipment_id: null, status: "emitida", invoice_code: "F-LEG-1", deleted_at: null }],
    });
    expect(await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" })).toMatchObject({
      ok: false,
      notApplicable: true,
      reason: "la caja de esta recepción ya fue facturada",
    });
    expect(state.rpc).toHaveBeenCalledOnce();
    expect(posting).not.toHaveBeenCalled();
  });

  it("no emite si no puede comprobar si ya existe un documento del cliente", async () => {
    const state = invoiceIo({ ...emitted }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardReadError: { code: "57014" },
    });
    const r = await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" });
    expect(r).toMatchObject({ ok: false, reason: expect.stringMatching(/no se pudo comprobar/i) });
    expect(r).not.toMatchObject({ notApplicable: true });
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("sigue emitiendo el flujo legítimo de una OV sin pre-orden ni factura ligada al embarque", async () => {
    const state = invoiceIo({ ...emitted, issued_at: "2026-10-20" }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "s1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: "s1", sales_order_id: "so-1", deleted_at: null }],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardInvoices: [],
    });
    expect(await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" })).toMatchObject({ ok: true, invoiceCode: "F-C1" });
    expect(state.rpc).toHaveBeenCalledOnce();
  });

  it("caso real: receipt apunta al contenedor y prealerta.shipment_id es null; la pre-orden del embarque individual del cliente bloquea", async () => {
    const state = invoiceIo({ ...emitted }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "container" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: null, sales_order_id: "so-1", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
      ],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardInvoices: [{ id: "i-pre", tenant_id: TENANT, shipment_id: "s1", status: "borrador", invoice_code: "F-PO-1", deleted_at: null }],
    });
    const r = await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("F-PO-1") });
    expect(r).not.toMatchObject({ notApplicable: true });
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.guardReads[0]?.filters).toContainEqual(["shipment_id", ["container", "s1"]]);
  });

  it("caso real: un cliente de OTRO contenedor no bloquea la recepción", async () => {
    const state = invoiceIo({ ...emitted, issued_at: "2026-10-20" }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "container" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: null, sales_order_id: "so-1", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
        { id: "ci2", tenant_id: TENANT, shipment_id: "s-otro", consolidation_id: "k65", created_at: "2026-10-03" },
      ],
      shipments: [
        { id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null },
        { id: "s-otro", tenant_id: TENANT, client_markbox: "DTD-9999", deleted_at: null },
      ],
      guardInvoices: [{ id: "i-otro", tenant_id: TENANT, shipment_id: "s-otro", status: "borrador", invoice_code: "F-OTRO", deleted_at: null }],
    });
    expect(await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" })).toMatchObject({ ok: true, invoiceCode: "F-C1" });
    expect(state.rpc).toHaveBeenCalledOnce();
  });

  it("caso real: una factura vieja del mismo cliente en otro contenedor (anterior) no bloquea", async () => {
    const state = invoiceIo({ ...emitted, issued_at: "2026-10-20" }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "container" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: null, sales_order_id: "so-1", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
        { id: "ci2", tenant_id: TENANT, shipment_id: "s-viejo", consolidation_id: "k63", created_at: "2026-09-01" },
      ],
      shipments: [
        { id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null },
        { id: "s-viejo", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null },
      ],
      guardInvoices: [{ id: "i-vieja", tenant_id: TENANT, shipment_id: "s-viejo", status: "emitida", invoice_code: "F-OLD", deleted_at: null }],
    });
    expect(await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" })).toMatchObject({ ok: true, invoiceCode: "F-C1" });
    expect(state.rpc).toHaveBeenCalledOnce();
  });

  it("usa el shipment previo a la sobrescritura cuando el llamador lo entrega", async () => {
    const state = invoiceIo({ ...emitted }, [], null, {
      receipt: { client_markbox: CLIENTE, shipment_id: "container" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: CLIENTE, shipment_id: null, sales_order_id: "so-1", deleted_at: null }],
      consolidationItems: [
        { id: "ci1", tenant_id: TENANT, shipment_id: "s1", consolidation_id: "k64", created_at: "2026-10-02" },
      ],
      shipments: [{ id: "s1", tenant_id: TENANT, client_markbox: CLIENTE, deleted_at: null }],
      guardInvoices: [{ id: "i-pre", tenant_id: TENANT, shipment_id: "s1", status: "borrador", invoice_code: "F-PO-1", deleted_at: null }],
    });
    const r = await autoInvoiceForReceipt({
      admin: state.admin,
      tenantId: TENANT,
      receiptId: "r",
      previousShipmentId: "s1",
    });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("F-PO-1") });
    expect(state.rpc).not.toHaveBeenCalled();
    expect(state.guardReads[0]?.filters).toContainEqual(["shipment_id", ["container", "s1"]]);
  });

  it("no emite para el comodín DTD-0000 y lo deja como motivo del timeline", async () => {
    const state = invoiceIo({ ...emitted }, [], null, {
      receipt: { client_markbox: "DTD-0000", shipment_id: "w1" },
      prealertas: [{ id: "p", tenant_id: TENANT, client_markbox: "DTD-0000", shipment_id: "w1", sales_order_id: "so-1", deleted_at: null }],
      shipments: [{ id: "w1", tenant_id: TENANT, client_markbox: "DTD-0000", deleted_at: null }],
    });
    const r = await autoInvoiceForReceipt({ admin: state.admin, tenantId: TENANT, receiptId: "r" });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("DTD-0000") });
    expect(r).not.toMatchObject({ notApplicable: true });
    expect(state.rpc).not.toHaveBeenCalled();
  });
});

// ── canAutoInvoice (GATING §3.5) ───────────────────────────────

describe("canAutoInvoice", () => {
  const ok: ReceiptForInvoicing = {
    total_cbm: 2.4,
    total_weight_kg: 180,
    boxes: 6,
    verification: "warehouse",
    hasAttachments: true,
    isOrphan: false,
    humanVerified: true,
  };

  it("factura cuando CBM + peso + verificación + adjuntos están completos", () => {
    const r = canAutoInvoice(ok);
    expect(r.ok).toBe(true);
  });

  it("acepta verificación por packing list del proveedor", () => {
    const r = canAutoInvoice({ ...ok, verification: "packing" });
    expect(r.ok).toBe(true);
  });

  it("NO factura caja huérfana", () => {
    const r = canAutoInvoice({ ...ok, isOrphan: true });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/hu[eé]rfana/i);
  });

  it("NO factura sin CBM (null o 0)", () => {
    const r1 = canAutoInvoice({ ...ok, total_cbm: null });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.reason).toMatch(/CBM/);
    const r2 = canAutoInvoice({ ...ok, total_cbm: 0 });
    expect(r2.ok).toBe(false);
  });

  it("NO factura sin peso (null o 0)", () => {
    const r = canAutoInvoice({ ...ok, total_weight_kg: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/peso/);
  });

  it("NO factura sin verificación (none)", () => {
    const r = canAutoInvoice({ ...ok, verification: "none" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/verificaci[oó]n/i);
  });

  it("NO factura sin adjuntos", () => {
    const r = canAutoInvoice({ ...ok, hasAttachments: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/adjuntos/);
  });

  it("NO factura sin verificación HUMANA del operador (Fase 3)", () => {
    const r = canAutoInvoice({ ...ok, humanVerified: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/operador/i);
  });

  it("acumula TODOS los requisitos faltantes en el reason", () => {
    const r = canAutoInvoice({
      total_cbm: null,
      total_weight_kg: null,
      boxes: 0,
      verification: "none",
      hasAttachments: false,
      isOrphan: false,
      humanVerified: false,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/CBM/);
      expect(r.reason).toMatch(/peso/);
      expect(r.reason).toMatch(/verificaci[oó]n/i);
      expect(r.reason).toMatch(/adjuntos/);
      expect(r.reason).toMatch(/operador/i);
    }
  });

  it("el reason siempre empieza con 'faltan datos:'", () => {
    const r = canAutoInvoice({ ...ok, total_cbm: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason.startsWith("faltan datos:")).toBe(true);
  });
});

// ── computeReceiptInvoiceAmount (monto real parcial §3.5/§3.6) ──

describe("computeReceiptInvoiceAmount", () => {
  it("prorratea por cajas recibidas / total cajas de la OV", () => {
    // 6 de 10 cajas de una OV de $1000 → $600.
    const amount = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: 1000,
      totalBoxes: 10,
      receivedBoxes: 6,
      alreadyInvoicedUsd: 0,
      isFinal: false,
    });
    expect(amount).toBe(600);
  });

  it("la recepción FINAL factura el restante exacto (absorbe redondeo)", () => {
    // OV de $1000, 3 cajas (prorrateo 1/3 = 333.33 c/u). Ya facturadas 2 cajas
    // ($666.66). La 3ra (final) factura 1000 - 666.66 = 333.34, no 333.33.
    const amount = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: 1000,
      totalBoxes: 3,
      receivedBoxes: 1,
      alreadyInvoicedUsd: 666.66,
      isFinal: true,
    });
    expect(amount).toBe(333.34);
  });

  it("la suma de parciales + final == total de la OV (cuadre exacto)", () => {
    const total = 1000;
    const totalBoxes = 3;
    // caja 1 (parcial)
    const a1 = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: total,
      totalBoxes,
      receivedBoxes: 1,
      alreadyInvoicedUsd: 0,
      isFinal: false,
    });
    // caja 2 (parcial)
    const a2 = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: total,
      totalBoxes,
      receivedBoxes: 1,
      alreadyInvoicedUsd: a1,
      isFinal: false,
    });
    // caja 3 (final)
    const a3 = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: total,
      totalBoxes,
      receivedBoxes: 1,
      alreadyInvoicedUsd: a1 + a2,
      isFinal: true,
    });
    expect(Math.round((a1 + a2 + a3) * 100) / 100).toBe(total);
  });

  it("sin cajas planeadas (denominador 0) factura el restante íntegro", () => {
    const amount = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: 800,
      totalBoxes: 0,
      receivedBoxes: 4,
      alreadyInvoicedUsd: 0,
      isFinal: false,
    });
    expect(amount).toBe(800);
  });

  it("nunca factura más que el restante (clamp por redondeo / sobre-recepción)", () => {
    // OV $1000, 10 cajas planeadas, pero llegan 12 (sobre-recepción) → clamp a 1000.
    const amount = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: 1000,
      totalBoxes: 10,
      receivedBoxes: 12,
      alreadyInvoicedUsd: 0,
      isFinal: false,
    });
    expect(amount).toBe(1000);
  });

  it("monto 0 si la OV no tiene total o no hay cajas recibidas", () => {
    expect(
      computeReceiptInvoiceAmount({
        salesOrderTotalUsd: 0,
        totalBoxes: 5,
        receivedBoxes: 2,
        alreadyInvoicedUsd: 0,
        isFinal: false,
      }),
    ).toBe(0);
    expect(
      computeReceiptInvoiceAmount({
        salesOrderTotalUsd: 1000,
        totalBoxes: 5,
        receivedBoxes: 0,
        alreadyInvoicedUsd: 0,
        isFinal: false,
      }),
    ).toBe(0);
  });

  it("redondea a 2 decimales", () => {
    // 1/3 de $100 = 33.333… → 33.33
    const amount = computeReceiptInvoiceAmount({
      salesOrderTotalUsd: 100,
      totalBoxes: 3,
      receivedBoxes: 1,
      alreadyInvoicedUsd: 0,
      isFinal: false,
    });
    expect(amount).toBe(33.33);
  });
});

// ── nextStatusAfterInvoice (status §3.6) ───────────────────────

describe("nextStatusAfterInvoice", () => {
  it("quedan cajas → 'parcial'", () => {
    expect(
      nextStatusAfterInvoice({ current: "confirmada", remainingBoxes: 4 }),
    ).toBe("parcial");
  });

  it("todas las cajas facturadas → 'facturada'", () => {
    expect(
      nextStatusAfterInvoice({ current: "confirmada", remainingBoxes: 0 }),
    ).toBe("facturada");
    // desde parcial → facturada (segunda/última factura)
    expect(
      nextStatusAfterInvoice({ current: "parcial", remainingBoxes: 0 }),
    ).toBe("facturada");
  });

  it("no-op si ya está en el status destino", () => {
    expect(
      nextStatusAfterInvoice({ current: "parcial", remainingBoxes: 4 }),
    ).toBeNull();
    expect(
      nextStatusAfterInvoice({ current: "facturada", remainingBoxes: 0 }),
    ).toBeNull();
  });

  it("no cambia desde estados terminales (cerrada/cancelada)", () => {
    expect(
      nextStatusAfterInvoice({ current: "cerrada", remainingBoxes: 0 }),
    ).toBeNull();
    expect(
      nextStatusAfterInvoice({ current: "cancelada", remainingBoxes: 4 }),
    ).toBeNull();
  });
});

// ── salesOrderAcceptsInvoicing ─────────────────────────────────

describe("salesOrderAcceptsInvoicing", () => {
  it("acepta facturar OV confirmada/parcial/facturada", () => {
    expect(salesOrderAcceptsInvoicing({ status: "confirmada" })).toBe(true);
    expect(salesOrderAcceptsInvoicing({ status: "parcial" })).toBe(true);
    expect(salesOrderAcceptsInvoicing({ status: "facturada" })).toBe(true);
  });

  it("rechaza OV cerrada o cancelada", () => {
    expect(salesOrderAcceptsInvoicing({ status: "cerrada" })).toBe(false);
    expect(salesOrderAcceptsInvoicing({ status: "cancelada" })).toBe(false);
  });
});
