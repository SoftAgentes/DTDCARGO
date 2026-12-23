/**
 * Sesión de operario para páginas (Server Components) de `/m/*` — SDD-0746.
 *
 * `getCurrentOperario()` vive en `lib/auth/operario-session.ts` y, cuando la
 * cookie `dtd_op` no existe o no valida contra DB, llama a `signOutOperario()`
 * (`cookies().set`). En un Server Component de Next.js eso lanza
 * «Cookies can only be modified in a Server Action or Route Handler» y la
 * pantalla responde 500 (defecto D11 de la auditoría SDD-0741).
 *
 * Este guardia, exclusivo de la superficie `/m`, valida el formato del UUID
 * antes de consultar DB y absorbe ese error puntual de mutación de cookie para
 * tratar la sesión como ausente. Nunca acepta una cookie inválida: devuelve
 * `null` y cada página redirige a su login correspondiente.
 */

import { cookies } from "next/headers";
import { getCurrentOperario } from "@/lib/auth/operario-session";
import type { OperarioSession } from "@/lib/studio/operario-types";

const OPERARIO_COOKIE = "dtd_op";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Formato del `operario_id` que `signInWithPin` guarda en `dtd_op`. */
export function isOperarioIdFormat(value: string | undefined | null): boolean {
  return typeof value === "string" && UUID_RE.test(value);
}

function esErrorMutacionCookieEnRender(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.message.includes("Cookies can only be modified");
}

/**
 * Lee el operario de la request actual sin provocar 500 por una cookie
 * ausente, malformada, vencida o de un operario inactivo.
 */
export async function getOperarioForPage(): Promise<OperarioSession | null> {
  const raw = (await cookies()).get(OPERARIO_COOKIE)?.value;
  if (!isOperarioIdFormat(raw)) return null;

  try {
    return await getCurrentOperario();
  } catch (error) {
    if (esErrorMutacionCookieEnRender(error)) return null;
    throw error;
  }
}
