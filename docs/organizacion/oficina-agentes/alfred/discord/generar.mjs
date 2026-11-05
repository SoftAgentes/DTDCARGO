// Genera los SVG del ícono y del cartel de ALFRED (bot de Discord de DTD Cargo).
// Uso:  node docs/organizacion/oficina-agentes/alfred/discord/generar.mjs
// Después: render.sh exporta los PNG con Chrome headless.
//
// Marca: colores de BRAND.md (paleta light/dark y tokens de web pública), Archivo /
// Archivo Black y JetBrains Mono desde lib/font-files, isólogo oficial desde
// public/brand (PNG oficial embebido, sin deformar ni recolorear).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../../../..");
const b64 = (p) => readFileSync(join(root, p)).toString("base64");

// ── Tokens (BRAND.md) ─────────────────────────────────────────────
const C = {
  wine: "#7F0F1A",
  wineDeep: "#5E0A12",
  wineOnDark: "#D59FA7", // --color-wine-on-dark (web pública, texto vino sobre navy)
  paper: "#FBFAF7", // --bg-base / cream
  elevated: "#F2F0EC",
  ink: "#0F1E3D",
  inkDeep: "#0B1428",
  navyLight: "#1F3055",
  inkSoftDark: "#A8B0C4", // --ink-soft en dark
};

const fonts = `
@font-face{font-family:'Archivo Black';src:url(data:font/woff2;base64,${b64("lib/font-files/archivo-black-latin-400.woff2")}) format('woff2');}
@font-face{font-family:'Archivo';font-weight:100 900;src:url(data:font/woff2;base64,${b64("lib/font-files/archivo-latin-wght.woff2")}) format('woff2');}
@font-face{font-family:'JetBrains Mono';font-weight:100 800;src:url(data:font/woff2;base64,${b64("lib/font-files/jetbrains-mono-latin-wght.woff2")}) format('woff2');}
`;

// Isólogo oficial (741×764). Variante según fondo, como manda BRAND.md.
const LOGO_W = 741;
const LOGO_H = 764;
const logo = {
  primary: `data:image/png;base64,${b64("public/brand/dtdcargo-isologo-primary.png")}`,
  reverse: `data:image/png;base64,${b64("public/brand/dtdcargo-isologo-reverse.png")}`,
  monoLight: `data:image/png;base64,${b64("public/brand/dtdcargo-isologo-mono-light.png")}`,
};
const isologo = (variant, cx, cy, h) => {
  const w = (h * LOGO_W) / LOGO_H;
  return `<image href="${logo[variant]}" x="${(cx - w / 2).toFixed(1)}" y="${(cy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
};

// Glow tonal navy→ink (BD-030) para un lienzo cuadrado.
const glowNavy = (id, size) => `
<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${size / 2}" cy="${-0.12 * size}" r="${1.25 * size}">
  <stop offset="0" stop-color="${C.navyLight}"/>
  <stop offset="0.42" stop-color="${C.ink}"/>
  <stop offset="1" stop-color="${C.inkDeep}"/>
</radialGradient>`;

// Aro graduado de brújula: marcas cada 5°, mayores cada 45°, norte marcado.
function aroGraduado({ cx, cy, r, color, menor = 16, mayor = 34, opMenor = 0.35, opMayor = 0.75, ancho = 3, norte, norteTam = 30 }) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${ancho}" opacity="${opMenor}"/>`;
  for (let g = 0; g < 360; g += 5) {
    if (g === 0 && norte) continue;
    const esMayor = g % 45 === 0;
    const len = esMayor ? mayor : menor;
    const a = ((g - 90) * Math.PI) / 180;
    const x1 = cx + Math.cos(a) * (r - 2);
    const y1 = cy + Math.sin(a) * (r - 2);
    const x2 = cx + Math.cos(a) * (r - len);
    const y2 = cy + Math.sin(a) * (r - len);
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${esMayor ? ancho * 1.6 : ancho}" stroke-linecap="round" opacity="${esMayor ? opMayor : opMenor}"/>`;
  }
  if (norte) {
    // Aguja al norte: triángulo que apunta hacia afuera desde el aro.
    const t = norteTam;
    s += `<path d="M${cx} ${cy - r - t * 0.55} L${cx + t * 0.62} ${cy - r + t * 0.85} L${cx - t * 0.62} ${cy - r + t * 0.85} Z" fill="${norte}"/>`;
  }
  return s;
}

const svg = (w, h, body, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs><style>${fonts}</style>${defs}</defs>
${body}
</svg>
`;

// ── Ícono A · «Brújula» ───────────────────────────────────────────
// La A de ALFRED dentro de la rosa náutica del CEO (BD-051), sobre navy.
const S = 1024;
const c = S / 2;
const iconoBrujula = svg(
  S,
  S,
  `<rect width="${S}" height="${S}" fill="url(#glow)"/>
${aroGraduado({ cx: c, cy: c, r: 440, color: C.paper, norte: C.wineOnDark, norteTam: 46 })}
<text x="${c}" y="${c + 175}" text-anchor="middle" font-family="Archivo Black" font-size="560" fill="${C.paper}" letter-spacing="0">A</text>
${isologo("reverse", c, 815, 92)}`,
  glowNavy("glow", S),
);

// ── Ícono B · «Sello» ─────────────────────────────────────────────
// Sello vino con leyenda circular, A al centro e isólogo mono-light.
const leyenda = "ALFRED · CEO · OFICINA DE AGENTES · ";
const iconoSello = svg(
  S,
  S,
  `<rect width="${S}" height="${S}" fill="${C.wine}"/>
<circle cx="${c}" cy="${c}" r="452" fill="none" stroke="${C.paper}" stroke-width="10"/>
<circle cx="${c}" cy="${c}" r="318" fill="none" stroke="${C.paper}" stroke-width="5"/>
<text font-family="Archivo" font-weight="800" font-size="56" fill="${C.paper}">
  <textPath href="#arco" startOffset="0" textLength="${(2 * Math.PI * 385 - 4).toFixed(0)}" lengthAdjust="spacing">${leyenda}</textPath>
</text>
<text x="${c}" y="${c + 120}" text-anchor="middle" font-family="Archivo Black" font-size="390" fill="${C.paper}">A</text>
${isologo("monoLight", c, 700, 64)}`,
  `<path id="arco" d="M ${c} ${c - 385} a 385 385 0 1 1 -0.01 0" fill="none"/>`,
);

// ── Ícono C · «Mayordomo» ─────────────────────────────────────────
// Una A geométrica cuyo travesaño es un corbatín vino: mayordomo + A.
// Fondo papel, A en ink, corbatín vino (alto contraste, se lee a 32 px).
const ax = c;
const apexY = 196;
const baseY = 772;
const halfTop = 66; // media anchura del ápice plano
const halfBase = 300; // media anchura exterior en la base
const pierna = 132; // grosor horizontal de cada pierna en la base
// Pierna izquierda y derecha como cuadriláteros; se unen arriba.
const innerApexY = apexY + 170;
const aPath = `M${ax - halfTop} ${apexY} L${ax + halfTop} ${apexY} L${ax + halfBase} ${baseY} L${ax + halfBase - pierna} ${baseY} L${ax} ${innerApexY} L${ax - halfBase + pierna} ${baseY} L${ax - halfBase} ${baseY} Z`;
const ty = 590; // altura del corbatín
const alaX = 196; // media anchura del corbatín
const alaY = 72; // media altura de las alas
const nudo = { w: 74, h: 92 };
const corbatin = `
<g stroke="${C.paper}" stroke-width="14" stroke-linejoin="round" paint-order="stroke">
  <path d="M${ax - 20} ${ty} L${ax - alaX} ${ty - alaY} Q${ax - alaX - 22} ${ty} ${ax - alaX} ${ty + alaY} Z" fill="${C.wine}"/>
  <path d="M${ax + 20} ${ty} L${ax + alaX} ${ty - alaY} Q${ax + alaX + 22} ${ty} ${ax + alaX} ${ty + alaY} Z" fill="${C.wine}"/>
  <rect x="${ax - nudo.w / 2}" y="${ty - nudo.h / 2}" width="${nudo.w}" height="${nudo.h}" rx="16" fill="${C.wine}"/>
</g>
<path d="M${ax - alaX + 30} ${ty - alaY + 30} L${ax - 60} ${ty}" stroke="${C.wineDeep}" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
<path d="M${ax + alaX - 30} ${ty - alaY + 30} L${ax + 60} ${ty}" stroke="${C.wineDeep}" stroke-width="6" stroke-linecap="round" opacity="0.6"/>`;
const iconoMayordomo = svg(
  S,
  S,
  `<rect width="${S}" height="${S}" fill="${C.paper}"/>
<circle cx="${c}" cy="${c}" r="470" fill="none" stroke="${C.ink}" stroke-width="4" opacity="0.18"/>
<path d="${aPath}" fill="${C.ink}" stroke-linejoin="round"/>
${corbatin}
${isologo("primary", c, 862, 74)}`,
);

// ── Cartel 680×240 ────────────────────────────────────────────────
// Gradiente de hero (BD-022). El avatar tapa la esquina inferior izquierda:
// ahí solo hay fondo. Marca arriba a la izquierda; ALFRED a la derecha.
const W = 680;
const H = 240;
const cartel = svg(
  W,
  H,
  `<rect width="${W}" height="${H}" fill="url(#hero)"/>
<g opacity="0.55">${aroGraduado({ cx: 470, cy: 120, r: 190, color: C.paper, menor: 8, mayor: 18, opMenor: 0.16, opMayor: 0.32, ancho: 1.6, norte: C.wineOnDark, norteTam: 16 })}</g>
<circle cx="470" cy="120" r="132" fill="none" stroke="${C.paper}" stroke-width="1" opacity="0.08"/>
${isologo("reverse", 44, 44, 34)}
<text x="68" y="54" font-family="Archivo Black" font-size="22" letter-spacing="-0.44"><tspan fill="${C.wine}">DTD</tspan><tspan dx="3.3" fill="${C.paper}">Cargo</tspan></text>
<text x="640" y="82" text-anchor="end" font-family="JetBrains Mono" font-weight="600" font-size="12" letter-spacing="3" fill="${C.wineOnDark}">OFICINA DE AGENTES</text>
<text x="643" y="148" text-anchor="end" font-family="Archivo Black" font-size="64" letter-spacing="-1.3" fill="${C.paper}">ALFRED</text>
<text x="640" y="180" text-anchor="end" font-family="Archivo" font-weight="500" font-size="17" fill="${C.inkSoftDark}">CEO · Dirección de la oficina</text>
<rect x="560" y="198" width="80" height="3" rx="1.5" fill="${C.wine}"/>`,
  `<linearGradient id="hero" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.inkDeep}"/>
  <stop offset="0.44" stop-color="${C.ink}"/>
  <stop offset="1" stop-color="${C.navyLight}"/>
</linearGradient>`,
);

const out = {
  "alfred-icono-brujula.svg": iconoBrujula,
  "alfred-icono-sello.svg": iconoSello,
  "alfred-icono.svg": iconoMayordomo, // recomendado: «Mayordomo»
  "alfred-cartel.svg": cartel,
};
for (const [f, s] of Object.entries(out)) {
  writeFileSync(join(here, f), s);
  console.log(f, Math.round(s.length / 1024), "KB");
}
