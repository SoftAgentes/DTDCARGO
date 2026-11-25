// Config exclusiva de regresión: monta el componente COMPLETO, sin extraer callbacks.
import { defineConfig, mergeConfig } from 'vitest/config';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
// El archivo canónico usa __dirname: cargarlo como CJS mediante tsx conserva
// ese contrato sin bundlear ni escribir .vite-temp en el proveedor compartido.
const load = createRequire(import.meta.url);
load('tsx/cjs');
const config = load('../../vitest.config.ts').default;
const component = 'app/studio/(app)/facturacion/_components/FacturacionClient.tsx';
export default mergeConfig(config, defineConfig({
  cacheDir: path.join(process.env.LOCALAPPDATA ?? os.tmpdir(), 'DTD-rebrand-evidencia/task_67ad4158344a/vite-cache'),
  plugins: [{ name: 'f18-componente-base', enforce: 'pre', load(id) {
    if (process.env.F18_BASELINE === '1' && id.replaceAll('\\', '/').endsWith('/' + component)) {
      return execFileSync('git', ['show', 'b10c68ded349b8fe69db3bb5e5cb48b929c8ae1d:' + component], { encoding: 'utf8' });
    }
  } }],
  test: { maxWorkers: 1, fileParallelism: false },
}));
