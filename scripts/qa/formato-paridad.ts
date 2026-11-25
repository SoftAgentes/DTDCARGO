// Se ejecuta sin adaptar los helpers: mismas importaciones en Node y navegador.
import { fmtUsd, fmtAmount, fmtUsdCompact, fmtUsdCard } from '../../lib/money';
import { fmtUsdPantalla, fmtAmountPantalla, fmtNumeroPantalla } from '../../lib/shared/cifras';
import { formatCbm } from '../../lib/shared/cbm';

export function vectorParidad() {
  const casos = [
    ['cero', 0], ['cero-negativo', -0], ['negativo', -1234.5],
    ['miles', 1234.5], ['cuatro-cifras', 1000], ['millones', 1234567.89],
    ['decimal-medida', 0.0012], ['NaN', NaN], ['infinito', Infinity],
  ] as const;
  const helpers = { fmtUsd, fmtAmount, fmtUsdCompact, fmtUsdCard, fmtUsdPantalla,
    fmtAmountPantalla, fmtNumeroPantalla, formatCbm };
  return casos.map(([caso, valor]) => ({ caso, textos: Object.fromEntries(
    Object.entries(helpers).map(([nombre, helper]) => [nombre, helper(valor)]),
  ) }));
}
