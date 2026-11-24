# Foco de Próximo arribo · evidencia local

2026-11-24, base `fc36b40c58c2094f47f3d22f6b11c84ee67c6c23`.

Se renderizó el componente real `PortalDashboardNorte` con React SSR y un arribo
`FOCO-TEST`, cliente `Muestra ficticia`, sin facturas disponibles ni queries.
Se compiló `app/globals.css` con PostCSS y `@tailwindcss/postcss`. Chromium
headless de Playwright cargó el HTML a 1100×800 con `data-portal-theme=light/dark`
y recorrió Tab hasta el enlace por nombre accesible, sin invocar `.focus()`.

Los archivos `*-pagina.png` muestran el foco completo con margen exterior. Antes
usa la clase de la base (`--hero-accent`); después, `--color-accion`. Solo se
sustituyó esa clase en el HTML de la muestra para el control anterior; todos los
demás estilos, markup y datos coinciden. El JSON recoge estilos calculados,
`:focus-visible`, foco activo y destino. `interior` mide el contenedor interno,
no el rótulo; `accent` recoge el token del acento interior.

| Medición | Antes | Después | Mínimo |
|---|---:|---:|---:|
| Anillo / papel claro | 2,258:1 | 7,337:1 | 3:1 |
| Anillo / papel oscuro | 9,589:1 | 7,783:1 | 3:1 |
| Acento interior / peor extremo navy claro | 5,527:1 | 5,527:1 | 4,5:1 |
| Acento interior / peor extremo navy oscuro | 5,412:1 | 5,412:1 | 4,5:1 |

Luminancia WCAG sRGB: convertir cada canal normalizado con `v/12.92` si
`v <= 0.04045`, o `((v+0.055)/1.055)^2.4`; ponderar por
`0.2126/0.7152/0.0722`; razón `(Lmayor+0.05)/(Lmenor+0.05)`.

Control automatizado focal:

```powershell
node node_modules/vitest/vitest.mjs run 'app/portal/(app)/_components/PortalDashboardNorte.test.tsx' app/studio/_components/__tests__/color-accion-fase3b-portal-contract.test.ts --maxWorkers=1
```

Resultado: 17/17. Las fuentes de Next y el shell autenticado completo no se
cargan en esta muestra: esto verifica el componente y su CSS, no una sesión real
ni una aceptación humana. UI-CHECK del diff: cero hallazgos nuevos.
