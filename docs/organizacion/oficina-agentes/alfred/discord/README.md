# ALFRED · ícono y cartel del bot de Discord

Piezas del perfil de ALFRED, el CEO de la oficina de agentes, en el servidor de
Discord «DTD Cargo». Las sube Sam a mano en el Developer Portal: aplicación ALFRED
(ID 1567972021244002447) → **Bot**.

| Botón del portal | Archivo | Medida |
|---|---|---|
| **Ícono** | `alfred-icono-1024.png` | 1024 × 1024 (1:1) |
| **Cartel** | `alfred-cartel-680x240.png` | 680 × 240 (17:6) |

## Variantes del ícono

- **Mayordomo** (elegida por Sam el 2026-11-05, `alfred-icono.svg`): una A cuyo travesaño es un
  corbatín vino. Junta la A de ALFRED y la figura del mayordomo ejecutivo. Disco
  papel con la A en ink: es la que mejor se lee a 32 px sobre el gris oscuro de
  Discord (#313338).
- **Brújula** (`alfred-icono-brujula.svg`): la A dentro de la rosa náutica, que es
  el ícono del CEO en el Brand Book (BD-051: «Dirección es fijar el norte»). Navy
  con glow tonal (BD-030).
- **Sello** (`alfred-icono-sello.svg`): sello vino con la leyenda
  «ALFRED · CEO · OFICINA DE AGENTES». A 32 px la leyenda se vuelve textura.

Para cambiar de variante basta subir `alfred-icono-brujula-1024.png` o
`alfred-icono-sello-1024.png` en el mismo botón.

## Cartel

Gradiente de hero navy (BD-022), aro graduado de brújula como fondo, marca arriba
a la izquierda y «ALFRED · CEO» a la derecha. La esquina inferior izquierda queda
vacía porque ahí la tapa el avatar. `alfred-vista-previa.png` simula el perfil y
los mensajes en modo oscuro.

## Marca

- Colores de `BRAND.md`: wine `#7F0F1A`, ink `#0F1E3D`, papel `#FBFAF7`, la familia
  navy `#0B1428`/`#1F3055`, `--color-wine-on-dark` `#D59FA7` para el texto vino
  sobre navy y `--ink-soft` dark `#A8B0C4`. No hay colores nuevos.
- Tipografía: Archivo Black, Archivo y JetBrains Mono de `lib/font-files`,
  embebidas en los SVG.
- Isólogo: los PNG oficiales de `public/brand`, embebidos sin deformar, con la
  variante que toca a cada fondo: primary sobre papel, reverse sobre navy y
  mono-light sobre vino.
- El wordmark del cartel usa los colores oficiales de la variante reverse
  (`BrandMark`): «DTD» en wine sólido y «Cargo» en papel. Sobre navy, «DTD» tiene
  poco contraste. Es la regla vigente y no la cambié.

## Regenerar

```bash
bash docs/organizacion/oficina-agentes/alfred/discord/render.sh
```

`generar.mjs` escribe los SVG y `render.sh` los exporta a PNG con Chrome headless
(Git Bash en Windows; la ruta de Chrome se cambia con `CHROME=`).
