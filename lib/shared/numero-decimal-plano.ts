/**
 * Serializa un number finito con sus dígitos de roundtrip más cortos.
 * Solo desplaza el punto de String(number): no redondea ni usa localidad.
 * Normaliza -0 a 0; cada consumidor decide ausencia y ceros con signo.
 */
export function numeroDecimalPlano(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError("Se requiere un número finito.");
  const texto = String(value);
  const [coeficiente, exponente] = texto.split("e");
  if (exponente === undefined) return texto;
  const signo = coeficiente.startsWith("-") ? "-" : "";
  const absoluto = signo ? coeficiente.slice(1) : coeficiente;
  const punto = absoluto.indexOf(".");
  const digitos = absoluto.replace(".", "");
  const posicion = (punto === -1 ? absoluto.length : punto) + Number(exponente);
  if (posicion <= 0) return `${signo}0.${"0".repeat(-posicion)}${digitos}`;
  if (posicion >= digitos.length) return signo + digitos + "0".repeat(posicion - digitos.length);
  return `${signo}${digitos.slice(0, posicion)}.${digitos.slice(posicion)}`;
}
