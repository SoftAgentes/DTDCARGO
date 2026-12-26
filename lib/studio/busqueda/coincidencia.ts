// Lógica pura del buscador universal (Ctrl+K): cómo se compara lo escrito con
// cada resultado. Sin React, sin navegador y sin dependencias.
//
// La coincidencia es tolerante:
// - no distingue mayúsculas ni acentos («diesel» encuentra «diésel»);
// - va por palabras: cada palabra escrita debe aparecer en el resultado, en
//   cualquier orden;
// - acepta, de mejor a peor: la palabra entera, su comienzo (prefijo), un trozo
//   de dentro, un código escrito sin separadores («res0002» por «RES-0002») y
//   una subsecuencia simple («gnrdor» por «generador»: las letras en orden,
//   empezando por la primera).
// El título pesa más que el detalle, y el detalle más que las claves (alias y
// códigos) que no se muestran.

/** Un trozo de texto; `marca` es cierto en la parte que coincide con lo escrito. */
export interface Tramo {
  texto: string;
  marca: boolean;
}

/** Lo mínimo que hace falta para buscar en algo. */
export interface Buscable {
  titulo: string;
  detalle?: string;
  claves?: readonly string[];
}

export interface Coincidencia<T> {
  elemento: T;
  /** Cuánto se parece a lo escrito. Solo sirve para ordenar. */
  puntos: number;
  titulo: Tramo[];
  detalle: Tramo[];
}

/** Cuántas palabras de la consulta se tienen en cuenta. */
const MAX_TERMINOS = 8;
const PUNTOS = { entera: 100, prefijo: 80, dentro: 50, compacto: 40, subsecuencia: 25 } as const;
const PESO = { titulo: 1, detalle: 0.75, claves: 0.6 } as const;

const MARCAS = /[\u0300-\u036f]/g;
const sinAcentos = (texto: string) => texto.normalize("NFD").replace(MARCAS, "").toLowerCase();

/** Minúsculas y sin acentos: «Batería» → «bateria». */
export function normalizar(texto: string): string {
  return sinAcentos(texto);
}

interface Normal {
  texto: string;
  /** Para cada carácter de `texto`, su posición en el texto original. */
  origen: number[];
}

/** Normaliza carácter a carácter, guardando de qué posición del original sale cada uno. */
function conOrigen(original: string): Normal {
  let texto = "";
  const origen: number[] = [];
  for (let i = 0; i < original.length; i++) {
    const limpio = sinAcentos(original[i]);
    for (const c of limpio) {
      texto += c;
      origen.push(i);
    }
  }
  return { texto, origen };
}

interface Palabra {
  texto: string;
  /** Posición de su primera letra en el texto normalizado. */
  inicio: number;
}

function palabrasDe(normal: string): Palabra[] {
  return [...normal.matchAll(/[a-z0-9ñ]+/g)].map((m) => ({ texto: m[0], inicio: m.index }));
}

/** Las palabras de lo escrito, normalizadas y sin repetir. */
export function terminosDe(consulta: string): string[] {
  const vistas = new Set<string>();
  for (const p of palabrasDe(sinAcentos(consulta))) vistas.add(p.texto);
  return [...vistas].slice(0, MAX_TERMINOS);
}

interface Acierto {
  puntos: number;
  /** Posiciones (en el texto normalizado del campo) de las letras que coinciden. */
  posiciones: number[];
}

const seguidas = (desde: number, cuantas: number) => Array.from({ length: cuantas }, (_, i) => desde + i);

/** Posiciones de las letras de `termino` dentro de `palabra`, en orden; null si no están todas. */
function subsecuencia(termino: string, palabra: string): number[] | null {
  // Solo desde tres letras, empezando por la primera de la palabra y sin palabras desproporcionadas:
  // así «gnrdor» encuentra «generador» y dos letras sueltas no encuentran cualquier cosa.
  if (termino.length < 3 || palabra[0] !== termino[0] || palabra.length > termino.length * 3) return null;
  const posiciones: number[] = [];
  let desde = 0;
  for (const letra of termino) {
    const en = palabra.indexOf(letra, desde);
    if (en === -1) return null;
    posiciones.push(en);
    desde = en + 1;
  }
  return posiciones;
}

/** La mejor forma en que `termino` aparece en un campo, o null si no aparece. */
function aciertoEnCampo(termino: string, campo: Normal, palabras: Palabra[]): Acierto | null {
  let mejor: Acierto | null = null;
  const proponer = (puntos: number, posiciones: number[]) => {
    if (!mejor || puntos > mejor.puntos) mejor = { puntos, posiciones };
  };
  palabras.forEach((palabra, orden) => {
    // Una palabra del principio vale un poco más que la misma palabra al final.
    const lugar = Math.min(orden, 10);
    if (palabra.texto === termino) proponer(PUNTOS.entera - lugar, seguidas(palabra.inicio, termino.length));
    else if (palabra.texto.startsWith(termino)) proponer(PUNTOS.prefijo - lugar, seguidas(palabra.inicio, termino.length));
    else {
      const dentro = termino.length >= 2 ? palabra.texto.indexOf(termino) : -1;
      if (dentro !== -1) proponer(PUNTOS.dentro - lugar, seguidas(palabra.inicio + dentro, termino.length));
      else {
        const sueltas = subsecuencia(termino, palabra.texto);
        if (sueltas) proponer(PUNTOS.subsecuencia - lugar, sueltas.map((p) => palabra.inicio + p));
      }
    }
  });
  if (mejor) return mejor;
  // Código escrito de corrido: «res0002» por «RES-0002», «gen060» por «EJ-GEN-060».
  if (termino.length >= 3) {
    const letras = palabras.flatMap((p) => seguidas(p.inicio, p.texto.length));
    const compacto = letras.map((p) => campo.texto[p]).join("");
    const en = compacto.indexOf(termino);
    if (en !== -1) return { puntos: PUNTOS.compacto, posiciones: letras.slice(en, en + termino.length) };
  }
  return null;
}

/** Parte el texto original en tramos, marcando las posiciones dadas. Los tramos vecinos se unen. */
export function tramosDe(original: string, marcadas: ReadonlySet<number>): Tramo[] {
  const tramos: Tramo[] = [];
  for (let i = 0; i < original.length; i++) {
    const marca = marcadas.has(i);
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.marca === marca) ultimo.texto += original[i];
    else tramos.push({ texto: original[i], marca });
  }
  return tramos;
}

/**
 * Compara un elemento con las palabras escritas. Devuelve null si alguna palabra no aparece.
 * Sin palabras, todo coincide con cero puntos y sin marcas.
 */
export function coincidir<T extends Buscable>(elemento: T, terminos: readonly string[]): Coincidencia<T> | null {
  const titulo = conOrigen(elemento.titulo);
  const detalle = conOrigen(elemento.detalle ?? "");
  const claves = conOrigen((elemento.claves ?? []).join(" "));
  const campos = [
    { normal: titulo, palabras: palabrasDe(titulo.texto), peso: PESO.titulo, marcas: new Set<number>() },
    { normal: detalle, palabras: palabrasDe(detalle.texto), peso: PESO.detalle, marcas: new Set<number>() },
    { normal: claves, palabras: palabrasDe(claves.texto), peso: PESO.claves, marcas: new Set<number>() },
  ];

  let puntos = 0;
  for (const termino of terminos) {
    let mejor = 0;
    for (const campo of campos) {
      const acierto = aciertoEnCampo(termino, campo.normal, campo.palabras);
      if (!acierto) continue;
      mejor = Math.max(mejor, acierto.puntos * campo.peso);
      // Se marca en todos los campos donde aparece, no solo en el que más puntúa.
      for (const p of acierto.posiciones) campo.marcas.add(campo.normal.origen[p]);
    }
    if (mejor === 0) return null;
    puntos += mejor;
  }
  // Un título corto que lo escrito cubre casi entero va antes que uno largo que solo lo menciona.
  if (terminos.length > 0) puntos += (10 * Math.min(terminos.length, campos[0].palabras.length)) / Math.max(1, campos[0].palabras.length);

  return {
    elemento,
    puntos,
    titulo: tramosDe(elemento.titulo, campos[0].marcas),
    detalle: elemento.detalle ? tramosDe(elemento.detalle, campos[1].marcas) : [],
  };
}

export interface GrupoHallado<G, T> {
  grupo: G;
  /** Los mejores, hasta el máximo por grupo. */
  coincidencias: Coincidencia<T>[];
  /** Cuántos coinciden en total en el grupo, se muestren o no. */
  total: number;
}

export interface Hallazgos<G, T> {
  grupos: GrupoHallado<G, T>[];
  /** Resultados a la vista, sumando todos los grupos. */
  visibles: number;
  /** Resultados que coinciden, se muestren o no. */
  total: number;
}

/**
 * Busca en todos los grupos. Devuelve los grupos con algún resultado, en su orden, cada uno con sus
 * mejores coincidencias (mejor primero; a igualdad, el orden original). Con la consulta vacía
 * devuelve los primeros de cada grupo sin marcar nada.
 */
export function buscar<G extends { elementos: readonly Buscable[] }>(
  grupos: readonly G[],
  consulta: string,
  maximoPorGrupo = 6,
): Hallazgos<G, G["elementos"][number]> {
  type T = G["elementos"][number];
  const terminos = terminosDe(consulta);
  const hallados: GrupoHallado<G, T>[] = [];
  let visibles = 0;
  let total = 0;
  for (const grupo of grupos) {
    const coinciden = grupo.elementos
      .map((elemento, orden) => ({ orden, c: coincidir(elemento, terminos) }))
      .filter((x): x is { orden: number; c: Coincidencia<T> } => x.c !== null)
      .sort((a, b) => b.c.puntos - a.c.puntos || a.orden - b.orden)
      .map((x) => x.c);
    if (coinciden.length === 0) continue;
    const coincidencias = coinciden.slice(0, Math.max(1, maximoPorGrupo));
    hallados.push({ grupo, coincidencias, total: coinciden.length });
    visibles += coincidencias.length;
    total += coinciden.length;
  }
  return { grupos: hallados, visibles, total };
}

/** «7 resultados», «1 resultado», «Sin resultados». Es lo que se anuncia al lector de pantalla. */
export function anuncioDe(hallazgos: { visibles: number; total: number }, consulta: string): string {
  const escrito = consulta.trim();
  if (hallazgos.total === 0) return escrito ? `Sin resultados para «${escrito}».` : "Sin resultados.";
  const cuantos = hallazgos.total === 1 ? "1 resultado" : `${hallazgos.total} resultados`;
  const aLaVista = hallazgos.visibles < hallazgos.total ? `; se muestran ${hallazgos.visibles}` : "";
  return `${cuantos}${aLaVista}. Usa las flechas para recorrerlos.`;
}
