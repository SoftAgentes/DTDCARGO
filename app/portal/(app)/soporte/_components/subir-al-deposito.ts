/**
 * SDD-0719 §4.3 · La subida de UN archivo, del navegador directo al depósito.
 *
 * `url` es el permiso que firmó el servidor para ese objeto: no hay otra forma de escribir en
 * el depósito. Se usa `XMLHttpRequest` y no `fetch` porque es el que informa el avance real
 * de la subida (PRG-01: el porcentaje no se inventa).
 *
 * Resuelve `true` solo cuando el depósito confirmó que guardó el objeto.
 */
export type Subida = { termina: Promise<boolean>; cancelar: () => void };

export function subirAlDeposito(
  url: string,
  archivo: Blob,
  tipo: string,
  alAvanzar: (porcentaje: number) => void,
): Subida {
  const xhr = new XMLHttpRequest();
  const termina = new Promise<boolean>((resolver) => {
    xhr.upload.onprogress = (evento) => {
      if (evento.lengthComputable && evento.total > 0) {
        // 99 como tope: el 100 es del depósito cuando responde, no del último byte enviado.
        alAvanzar(Math.min(99, Math.floor((evento.loaded / evento.total) * 100)));
      }
    };
    xhr.onload = () => resolver(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolver(false);
    xhr.onabort = () => resolver(false);
    xhr.ontimeout = () => resolver(false);
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", tipo);
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.send(archivo);
  });
  return { termina, cancelar: () => xhr.abort() };
}
