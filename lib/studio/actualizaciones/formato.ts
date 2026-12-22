/**
 * Formato legible de fechas del versionado diario (SDD-0738).
 * Usa UTC al mediodía para que el día no cambie por la zona horaria.
 */

export function formatearFechaDia(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  if (!anio || !mes || !dia) return fecha;
  const texto = new Intl.DateTimeFormat("es-VE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(anio, mes - 1, dia, 12)));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
