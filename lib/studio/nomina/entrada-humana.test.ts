import { describe, it, expect } from "vitest";
import { validarEntradaNomina } from "./entrada-humana";
import { validateEmployeeInput } from "./employee-types";
import { validateLoanInput, validateLoanInstallmentInput } from "./loan-types";
import { validateContractorInput, validateContractorPaymentInput } from "./contractor-types";
import { validateApproveRegistrationInput } from "./registration-types";
const casos = [
  ["salary_usd", validateEmployeeInput, {full_name:"Persona sintetica"}],
  ["salary_usd", validateApproveRegistrationInput, {}],
  ["principal_usd", validateLoanInput, {employee_id:"e",installment_usd:0}],
  ["installment_usd", validateLoanInput, {employee_id:"e",principal_usd:100}],
  ["amount_usd", validateLoanInstallmentInput, {loan_id:"l"}],
  ["default_rate_usd", validateContractorInput, {full_name:"Persona sintetica",service:"Prueba"}],
  ["amount_usd", validateContractorPaymentInput, {contractor_id:"c",concept:"Prueba"}],
] as const;
describe.each(casos)("frontera humana %s", (campo, validar, base) => {
  for (const literal of ["12,50", "12.50"]) it(`acepta ${literal} sin agrupar`, () => {
    const r = validarEntradaNomina<unknown>({...base,[campo]:literal}, [campo], raw => validar(raw));
    expect(r.fieldErrors).toBeUndefined(); expect(r.input).toMatchObject({[campo]:12.5});
  });
  it.each(["1.234,50","1,234.50","1 2,50","1e2","0x10","12,","12.","12.501"])("rechaza %s sin redondear", literal => {
    const r = validarEntradaNomina<unknown>({...base,[campo]:literal}, [campo], raw => validar(raw));
    expect(r.input).toBeNull();expect(r.fieldErrors?.[campo]).toBeTruthy();
  });
});
it("la frontera conserva null, ausencia y defaults del validador", () => {
  expect(validarEntradaNomina({salary_usd:null},["salary_usd"],validateApproveRegistrationInput).input?.salary_usd).toBe(0);
});
