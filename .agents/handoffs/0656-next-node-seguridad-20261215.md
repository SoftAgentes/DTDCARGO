# SDD-0656 — Parche de seguridad de Next.js y Node

## Objetivo original

Actualizar Next.js y `eslint-config-next` a 16.5.2 y Node.js a 24.24.0 para la web de DTD Cargo. El Director coordina la PR, CI y la validación de staging.

## Contrato de trabajo

- Sesión y owner `worker_parche_runtime`.
- Rama `codex/stack-seguridad-next-node-20261215` desde `86abc404b85b417f8ab747cf0335f8a80b22f563`.
- Alcance en dependencias de Next, lockfile, imagen web y cuatro workflows con el mismo runtime de CI. Las imágenes de otros servicios y la plantilla compartida quedan fuera.
- Referencia de mantenimiento [SDD-0656](../../docs/specs/0656-actualizar-stack/spec.md). El cambio aplica parches de plataforma sin modificar código ni comportamiento definido en las specs de producto.
- Aceptación con dependencias congeladas, pines comprobados, CI y build de la candidata. La aceptación en staging comprueba el SHA de la imagen, el portal y las rutas de acceso de Studio.

## Completado

- Next.js y `eslint-config-next` están fijados a 16.5.2. El lockfile cambia solo esos paquetes y las dependencias de sus nuevas versiones. React, TypeScript, ESLint y pnpm conservan sus versiones.
- La imagen web fija Node 24.24.0 con el digest del índice OCI de [Docker Hub](https://hub.docker.com/v2/repositories/library/node/tags/24.24.0-bookworm-slim). Calidad, contratos SQL, Práctica y PoC de Chatwoot ejecutan la misma versión de Node.
- Las 12 excepciones que generó pnpm son por paquete y versión y cubren el parche recién publicado. La política general de antigüedad y la validación de integridad del lockfile se mantienen. [Configuración de pnpm](https://pnpm.io/settings/dependency-resolution#minimumreleaseageexclude)
- Referencias de mantenimiento [Next.js 16.5.2](https://github.com/vercel/next.js/releases/tag/v16.5.2) y [Node.js 24.24.0](https://nodejs.org/en/blog/release/v24.24.0).

## Validación

- PASÓ la resolución del lockfile con Node 24.24.0 y pnpm 11.28.12. Comprobados digest OCI, versiones de los pines y `git diff --check`.
- La instalación congelada superó la comprobación de cadena de suministro en el worktree. El control con caché nueva y el mismo lockfile sin excepciones rechazó exactamente las 12 versiones por antigüedad (ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION). La resolución y el control usaron pnpm 11.28.12.

## Commits y rama

- Commit que contiene este documento en `codex/stack-seguridad-next-node-20261215`.

## Pendientes de esta tarea

- Completar validaciones locales y comprobar la cabeza de la PR en CI y en la imagen de staging.

## Fuera de alcance detectado

- Los pines de Node de otros servicios y plantillas mantienen su propio ciclo de mantenimiento.

## Handoff al Director

- Publicar la rama, comprobar los checks de la cabeza exacta y validar en staging la imagen candidata. El trabajo no requiere migrar bases de datos.
