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

import { DECIMALES_REGLAS } from "./entrada-humana";
import { validatePayrollRulesInput } from "./payroll-rules-types";
import { validateAttendanceInput } from "./attendance-types";
it.each(DECIMALES_REGLAS)("regla %s acepta coma y punto sin reinterpretar",campo=>{
 for(const literal of ["12,50","12.50"]){
  const r=validarEntradaNomina({[campo]:literal},DECIMALES_REGLAS,validatePayrollRulesInput);
  expect(r.fieldErrors).toBeUndefined();expect(r.input).toMatchObject({[campo]:12.5});
 }
});
it.each(DECIMALES_REGLAS)("regla %s rechaza mezcla y exceso de precision",campo=>{
 for(const literal of ["1.234,50","12.501","1e2","0x10"]){
  expect(validarEntradaNomina({[campo]:literal},DECIMALES_REGLAS,validatePayrollRulesInput).fieldErrors?.[campo]).toBeTruthy();
 }
});
it.each(["overtime_pct","night_pct","holiday_pct"])("recargo %s puede superar100",campo=>{
 expect(validarEntradaNomina({[campo]:"150,50"},DECIMALES_REGLAS,validatePayrollRulesInput).input).toMatchObject({[campo]:150.5});
});
it.each([["sso_pct","100,01"],["pension_contrib_pct","15,01"],["min_salary","-0,01"]])("regla %s conserva su limite",(campo,v)=>{
 expect(validarEntradaNomina({[campo]:v},DECIMALES_REGLAS,validatePayrollRulesInput).fieldErrors?.[campo]).toBeTruthy();
});
it.each(["overtime_hours","night_hours"])("horas %s conserva0..24 y paso0.5",campo=>{
 for(const v of ["0","0,5","0.50","24"]){
  expect(validarEntradaNomina({employee_id:"e",work_date:"2026-11-25",[campo]:v},[campo],validateAttendanceInput,{[campo]:0.5}).input).toMatchObject({[campo]:Number(v.replace(",","."))});
 }
 for(const v of ["0,25","24,5","-0,5","0,501","1.234,5"]){
  expect(validarEntradaNomina({employee_id:"e",work_date:"2026-11-25",[campo]:v},[campo],validateAttendanceInput,{[campo]:0.5}).fieldErrors?.[campo]).toBeTruthy();
 }
});
it("reglas opcionales conservan ausencias",()=>{
 const r=validarEntradaNomina({sso_patronal_pct:null,ingreso_minimo_integral_usd:null},DECIMALES_REGLAS,validatePayrollRulesInput);
 expect(r.input?.sso_patronal_pct).toBeNull();expect(r.input?.ingreso_minimo_integral_usd).toBeNull();
});

it.each(["overtime_pct","night_pct","holiday_pct"])("capacidad numeric(5,2) de %s",campo=>{
 for(const literal of ["150,50","999,99","999.99"]){
  expect(validarEntradaNomina({[campo]:literal},DECIMALES_REGLAS,validatePayrollRulesInput).input).toMatchObject({[campo]:Number(literal.replace(",","."))});
 }
 const r=validarEntradaNomina({[campo]:"1000"},DECIMALES_REGLAS,validatePayrollRulesInput);
 expect(r.input).toBeNull();expect(r.fieldErrors?.[campo]).toContain("999,99");
});
it("formato no oculta dominio y conserva la razon precisa de cada campo",()=>{
 const r=validarEntradaNomina({sso_pct:"100.01",night_pct:"12,"},DECIMALES_REGLAS,validatePayrollRulesInput);
 expect(Object.keys(r.fieldErrors!).sort()).toEqual(["night_pct","sso_pct"]);
 expect(r.fieldErrors?.sso_pct).toContain("entre 0 y 100");
 expect(r.fieldErrors?.night_pct).toBe("Completa los decimales.");
});
it("formato no oculta obligatorio",()=>{
 const r=validarEntradaNomina({full_name:"",salary_usd:"12,"},["salary_usd"],validateEmployeeInput);
 expect(r.fieldErrors?.full_name).toBe("Indica el nombre del empleado.");expect(r.fieldErrors?.salary_usd).toBe("Completa los decimales.");expect(r.input).toBeNull();
});
it("un fuera de rango prevalece sobre paso y un paso invalido conserva su razon",()=>{
 const raw={employee_id:"e",work_date:"2026-11-25"};
 expect(validarEntradaNomina({...raw,overtime_hours:"24,25"},["overtime_hours"],validateAttendanceInput,{overtime_hours:0.5}).fieldErrors?.overtime_hours).toContain("24");
 expect(validarEntradaNomina({...raw,overtime_hours:"0,25"},["overtime_hours"],validateAttendanceInput,{overtime_hours:0.5}).fieldErrors?.overtime_hours).toContain("0,5");
});
