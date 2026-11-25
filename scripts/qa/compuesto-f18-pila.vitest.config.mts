// Mismas opciones del focal F18; solo cambia el destino propio de la caché.
import { defineConfig, mergeConfig } from 'vitest/config';
import path from 'node:path';
import os from 'node:os';
import config from './facturacion-intencion.vitest.config.mts';
export default mergeConfig(config, defineConfig({
  cacheDir: path.join(process.env.LOCALAPPDATA ?? os.tmpdir(), 'DTD-rebrand-evidencia/task_98fe01026c99/vite-cache'),
}));
