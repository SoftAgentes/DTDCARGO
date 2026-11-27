# Adenda focal — marco de Administración / task_8fe198278d04

Base f7588f45017620154f25120c4d0980ee35d008cb, 2026-11-27. Se conservan `.grid gap:16px` (2226dbc3180c89ee024ba85c) y `.menu .toggle min-height:44px` (c1871aca5407e3e4656f3574). Sin cambios de comportamiento ni autoridad F9.

El gap preserva el contrato240+16+320 en horizontal y separación16 al apilar; omitirlo produce0. Es continuidad de diseño y geometría observada; no se deduce necesidad funcional de16 por ese solo contraste. `--s-4`16/12/10 no preserva todos los modos. El mínimo44 conserva el área del disclosure: al omitirlo se miden 40 px en Normal, 36 px en Compacta y 40 px en Ultra. El control táctil distingue el receptor geométrico, aunque Chromium puede activar un botón cercano por compensación. No se afirma fallo universal de primer toque ni de teclado al omitir.

Evidencia reproducible y límites en [handoff](../../../.agents/handoffs/task_8fe198278d04.md) y paquete externo task_8fe198278d04 (mediciones, anclas/hashes por fila, cuatro compilados, zoom real y saldo). Revisión focal local; no completa SDD0708 ni SDD0688. Oficial97 ocurrencias/95 firmas,0 créditos y2 pendientes; ensayo70/27,dos PASO,digest6f3570ece1b5f49f8d1c1b3f989981936ae81932262f2305d9cba1378dadf365 conservados. No se amplía scanner ni se introduce cuota; nuevos testigos son externos sin crédito.

### Cotejo de Dirección

Las 120 mediciones conservadas dan 40 px en Ultra al omitir el mínimo. En los seis primeros toques de borde registrados con esa omisión, el punto cayó fuera del botón y Chromium abrió «Secciones». Las cuatro variantes a zoom nativo del 200 % midieron 320 px de ventana y de documento.

La lectura original de la fuente en Windows recodificó los bytes UTF-8 y produjo una huella de fuente incorrecta en ambos registros de `anchors.json`. El cotejo contra Git confirma ambos fragmentos. Para reproducirlo, `revision.json` en el expediente de Dirección `continuacion-0688-tanda/f9-marco-revision-9e4955cd` contiene las huellas del blob y del texto canónico. En UTF-8 canónico los intervalos de bytes son [126,136) para la separación y [241,258) para la altura. SHA-256 canónico `f7e4bee6e771437fa881faf5fed22bd50b8cb6b87da7f682aa79780ec65b3d29`.
