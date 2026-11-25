// Config exclusiva de regresión: monta el componente COMPLETO, sin extraer callbacks.
import { defineConfig, mergeConfig } from 'vitest/config';
import { execFileSync } from 'node:child_process';
import config from '../../vitest.config';
const component = 'app/studio/(app)/facturacion/_components/FacturacionClient.tsx';
export default mergeConfig(config, defineConfig({
  plugins: [{ name: 'f18-componente-base', enforce: 'pre', load(id) {
    if (process.env.F18_BASELINE === '1' && id.replaceAll('\\', '/').endsWith('/' + component)) {
      return execFileSync('git', ['show', 'b10c68ded349b8fe69db3bb5e5cb48b929c8ae1d:' + component], { encoding: 'utf8' });
    }
  } }],
  test: { maxWorkers: 1, fileParallelism: false },
}));
