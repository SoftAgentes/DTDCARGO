import type { PaymentReport } from "@/lib/portal/payment-report-types";
/** Solo el lector Studio agrega esta senal antes de normalizar. */
export type PaymentReportPantalla = PaymentReport & { importeDisponiblePantalla?: boolean };
