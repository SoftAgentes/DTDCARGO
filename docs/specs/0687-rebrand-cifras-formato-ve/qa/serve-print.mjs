import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const require = createRequire(import.meta.url);
const { createServer } = await import(pathToFileURL(require.resolve('vite', { paths: [dirname(require.resolve('vitest/package.json'))] })));
const mocks = {
 'next/navigation': 'export const useRouter=()=>({refresh(){}});',
 'next/image': `import {createElement} from 'react'; export default function Image({fill,unoptimized,priority,...props}){return createElement('img',props)}`,
 'next/link': `import {createElement} from 'react';export default function Link({prefetch,...props}){return createElement('a',props)}`,
};
const server = await createServer({ root, configFile: false, define: { 'process.env': '{}', 'process': '{env:{},browser:true}' },
  resolve: { alias: { '@': root } }, esbuild: { jsx: 'automatic' },
  plugins: [{ name: 'fixture-aislado', enforce:'pre', resolveId(id){ if(id in mocks) return '\0'+id; }, load(id){ if(id.startsWith('\0')) return mocks[id.slice(1)]; },
    configureServer(server){ server.middlewares.use((req,res,next)=>{ if(req.url.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html class="dtd-cjk-sistema"><meta charset="utf-8"><script>window.process={env:{NODE_ENV:"development"},browser:true}</script><style>@font-face{font-family:Archivo;src:url('/lib/font-files/archivo-latin-wght.woff2')}@font-face{font-family:JetBrains;src:url('/lib/font-files/jetbrains-mono-latin-wght.woff2')}html{--font-archivo:Archivo;--font-jetbrains-mono:JetBrains}body{margin:0}</style><div id="root"></div><script type="module" src="/docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-print.tsx"></script></html>`); }); }
  }], server: { host:'127.0.0.1', port: 4687, strictPort:true } });
await server.listen();console.log('Fixture local: http://127.0.0.1:4687');
