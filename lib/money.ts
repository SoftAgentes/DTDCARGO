/**
 * lib/money.ts · El formato de plata del ERP. Punto único.
 *
 * Antes de esto había **21 definiciones propias de `fmtUsd`** repartidas por
 * `app/` y `lib/`, con **13 comportamientos distintos**: el mismo 1234.5 salía
 * `$1,234.50` en Nómina, `$1,235` en Kommo, `$1K` en Reportes y
 * `USD 1.234,50` en el móvil del empleado. El cero salía de cinco formas y el
 * negativo de tres (`-$80`, `$-80`, `−$80` con U+2212).
 *
 * SDD-0687 sustituye el formato histórico de 2026-08-11: la salida humana
 * predeterminada usa `$1.234,50`, con centavos, signo y USD conservados.
 * No usar para serializar números de DTO/JSON/CSV ni para analizar entrada.
 * Los KPI compactos conservan su contrato explícito (`fmtUsdCompact`).
 *
 * ⚠️ NO confundir con `formatCurrency` de `lib/i18n/format.ts`: ése es
 * locale-aware para el IDIOMA de la UI (`es-VE` | `zh-CN`) y no admite `en-US`.
 * Son dos problemas distintos — el idioma del usuario y el formato contable.
 */

import { fmtNumeroPantalla, fmtUsdPantalla } from "./shared/cifras";

// Alias compatible con los consumidores que adoptaron primero la pantalla.
export { fmtUsdPantalla } from "./shared/cifras";

const PLAIN = new Intl.NumberFormat("es-VE", {
  useGrouping: "always",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `$1.234,50` · `-$80,25` · `$0,00`. Salida humana predeterminada. */
export function fmtUsd(n: number): string {
  return fmtUsdPantalla(n);
}

/**
 * `1.234,50` — sin símbolo. Para los sitios que ya escriben `USD` o `$` al
 * lado (rendiciones impresas, cobranzas, el texto de WhatsApp del cotizador).
 */
export function fmtAmount(n: number): string {
  const v = Number(n);
  return PLAIN.format(Number.isFinite(v) ? v : 0);
}

/**
 * `$1K` · `$1.25M` · `$850` — para KPIs donde el ancho manda y el centavo es
 * ruido. Compatibilidad histórica explícita; las tarjetas actuales de Reportes
 * usan fmtUsdCard. No es el formato humano predeterminado.
 */
export function fmtUsdCompact(n: number): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0";
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1000)}K`;
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

/** SDD-0687 sección 9.7: tarjetas USD, unidades completas; no altera callers anteriores. */
// fmtUsdCompact permanece para filas y notas; las tarjetas adoptan este helper.
export function fmtUsdCard(value: number | null): string {
  if (value === null) return "—";
  if (!Number.isFinite(value)) return "$0";
  return `${value < 0 ? "-" : ""}$${fmtNumeroPantalla(Math.round(Math.abs(value)))}`;
}
