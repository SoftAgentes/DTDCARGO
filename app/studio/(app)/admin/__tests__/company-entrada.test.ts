// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({writes: vi.fn(), denial: null as string | null}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({revalidatePath: vi.fn()}));
vi.mock("@/lib/db/server", () => ({createClient: async () => ({})}));
vi.mock("@/lib/studio/rbac-guard", () => ({moduleEditDenial: async () => m.denial}));
vi.mock("@/lib/studio/audit/d1-access-config-adapters", () => ({executeD1Operation: m.writes, d1Reason: vi.fn(), D1OperationError: class extends Error {}}));
import { updateCompanyIdentityAction } from "../company-actions";
function datos(texto: string) {
  const fd = new FormData(); fd.set("legal_name", "Empresa de prueba");
  for (const k of ["iva_rate", "islr_rate", "igtf_rate"]) fd.set(k, texto);
  return fd;
}
beforeEach(() => {m.writes.mockReset(); m.denial = null;});
describe("accion Empresa con adaptador en memoria", () => {
  it.each(["1e1","0x10","1.234","1.234,50","1 2","101","-1",""])("%s no escribe", async texto => {
    expect((await updateCompanyIdentityAction({}, datos(texto))).fieldErrors).toBeDefined();
    expect(m.writes).not.toHaveBeenCalled();
  });
  it.each(["16,50","16.50","0","100"])("%s guarda payload canonico", async texto => {
    expect(await updateCompanyIdentityAction({}, datos(texto))).toEqual({ok:true});
    expect(m.writes).toHaveBeenCalledTimes(1);
    expect(m.writes.mock.calls[0][1]).toEqual({operationType:"tenant.identity_update", input:{legal_name:"Empresa de prueba",trade_name:"",rif:"",commercial_email:"",phone:"",whatsapp:"",website:"",iva_enabled:false,iva_rate:Number(texto.replace(",",".")),islr_rate:Number(texto.replace(",",".")),igtf_rate:Number(texto.replace(",","."))}});
  });
  it("rol denegado no escribe", async () => {
    m.denial = "Sin permiso";
    expect(await updateCompanyIdentityAction({}, datos("16"))).toEqual({error:"Sin permiso"}); expect(m.writes).not.toHaveBeenCalled();
  });
});
