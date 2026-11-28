# Acceso p?blico SDD-0686 fase 4: reconstrucci?n desde main

Base: `89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e`. Producto recuperado por archivos de `70fa36e25`; identidad comprobada en `identidad-main.json`. Sin cambios de rutas, copy, validaci?n, payloads, acciones ni p?ginas servidor. Solo presentaci?n y comentario visual del bot?n del c?digo.

## Evidencia de este corte

PAS? comparaci?n est?tica de blobs: las fuentes base coinciden con el padre de 55422cb6c y los candidatos con 70fa36e25 y 3e6519a0. Acciones y p?ginas servidor coinciden con base y con 70fa36e25. La lectura del diff limita producto a className/style y comentarios.

NO EJECUTADO todav?a: pruebas focales, resoluci?n de dependencias instaladas, build del banco, navegador, lint, tipos, build Next y verify. El turno llega despu?s de Tracking y Reportes; solo su relevo f?sico autoriza ejecutar. No hay servidor iniciado ni servicios reales.

## Qu? se reutiliza

Se recuperan el contrato `rebrand-acceso-0686.test.tsx` y los scripts corregidos de 70fa36e25. Las 84 pruebas, capturas y ratios hist?ricos pertenecen exclusivamente al corte hist?rico. Conservan identidad de las dos fuentes y los servidores, no identidad de ejecuci?n ni del CSS compilado: globals.css, package.json y pnpm-lock.yaml cambiaron. No se importan recibos ni cifras hist?ricas como resultado actual.

El banco comprueba lock v9 propio, lock elegido e instalado; versiones directas e identidad tsx?esbuild. Al construir registra entradas transitivas del bundle mediante metafile, dependencias CSS mediante onDependency, fuentes y hashes de artefactos. El verificador vuelve a comprobar entradas, artefactos, versiones y hashes package.json antes de Chromium. Esto no certifica integridad de todos los paquetes instalados. Las rutas f?sicas de node_modules quedan como evidencia local.

El CSS entra por app/globals.css, que importa tailwindcss; se compila con el paquete elegido y candidatos de las cinco fuentes visuales reales m?s el fixture. Es un banco CSR focal: no reproduce toda la generaci?n de candidatos Next ni ejecuta SSR/auth. Nuevas medidas de cascada, tipograf?a, foco y contraste son obligatorias; la validez actual del banco sigue pendiente de ejecuci?n.

## Reproducir solo con turno

Desde este hijo con dependencias del lock actual instaladas, sin copiar env:

```powershell
node docs/design/entrar-0686/verificar.cjs --resolve-only
node docs/design/entrar-0686/crear.cjs --build-only --out C:/evidencia/entrar-nuevo
# Para navegador, usar otra salida vac?a y mantener el servidor en 127.0.0.1:8782:
node docs/design/entrar-0686/crear.cjs --out C:/evidencia/entrar-navegador
node docs/design/entrar-0686/verificar.cjs --out C:/evidencia/entrar-navegador
```

`--deps-root` permite una ra?z expl?cita del mismo lock, sin b?squeda autom?tica. La matriz bloquea tr?fico fuera de 127.0.0.1:8782; solo callbacks en memoria y demo@example.invalid. WhatsApp se inspecciona por atributo. No se abren acciones reales, DB ni correo.

Pendiente con turno: suite focal rebrand-acceso-0686, entrar-dos-filas y entrar-no-promete-envio; sintaxis de scripts; resoluci?n; banco y matriz 320/390/1280 claro/oscuro, estados y superficies code/unavailable; revisi?n visual; gates y verify seg?n coordinaci?n de carga. No push, PR ni deploy.
