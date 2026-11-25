import { readFileSync, mkdirSync, writeFileSync, mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

// Solo genera archivos salvo --serve explícito: respetar el turno Next del Director.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const mode = process.argv.find(a => a.startsWith('--boundary='))?.split('=')[1] ?? 'none';
if (!['none', 'studio', 'app', 'both'].includes(mode)) throw Error('Límite sintético inválido');
const output = mkdtempSync(join(tmpdir(), 'studio-f15-'));
const sources = ['app/studio/_components/EstadoNoDisponible.tsx', 'app/studio/(app)/error.tsx', 'app/not-found.tsx', ...['clientes', 'embarques'].flatMap(m => ['error.tsx', 'not-found.tsx'].map(f => `app/studio/(app)/${m}/@ficha/${f}`))];
const hashes = Object.fromEntries(sources.map(f => [f, createHash('sha256').update(readFileSync(join(root, f))).digest('hex')]));
function put(file, text) { const p = join(output, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
put('package.json', JSON.stringify({ private: true, scripts: { dev: 'next dev' } }));
// No lee ni copia .env. Dependencias por alias/ruta del checkout principal, sin instalar.
const primary = createRequire('C:/Users/AKX generator/Desktop/Developer/DTDCARGO/package.json');
const modules = dirname(primary.resolve('next/package.json'));
symlinkSync('C:/Users/AKX generator/Desktop/Developer/DTDCARGO/node_modules', join(output, 'node_modules'), 'junction');
put('next.config.mjs', `export default {experimental:{externalDir:true},turbopack:{root:${JSON.stringify(root)}},webpack(config){config.resolve.alias['@']=${JSON.stringify(root)};config.resolve.modules.push(${JSON.stringify(resolve(modules, '..'))});return config}};`);
put('tsconfig.json', JSON.stringify({ compilerOptions: { jsx: 'react-jsx', moduleResolution: 'bundler', module: 'esnext', target: 'ES2020', esModuleInterop: true, paths: { '@/*': [root.replaceAll('\\', '/') + '/*'] } } }));
put('app/layout.tsx', `export default function Root({children}){return <html lang="es"><body>{children}</body></html>}`);
put('app/not-found.tsx', `export default function Public404(){return <main><h1>404 público sintético</h1><a href="/">Inicio público</a><a href="/entrar">Portal</a></main>}`);
put('app/error.tsx', `'use client';export default function RootError({reset}){return <main><h1>Error de layout sintético</h1><button onClick={reset}>Reintentar layout</button></main>}`);
put('app/studio/layout.tsx', `import '${root.replaceAll('\\', '/')}/app/studio/tokens.css';import '${root.replaceAll('\\', '/')}/app/studio/studio.css';export default function Studio({children}){return <div className="studio-sys" data-fixture-layout="studio">{children}</div>}`);
put('app/studio/(app)/layout.tsx', `import {headers} from 'next/headers';import {redirect} from 'next/navigation';export default async function Shell({children}){const access=(await headers()).get('x-fixture-access');if(access==='anon')redirect('/studio/login');if(access==='sin-membresia')redirect('/studio/login?denegado=1');return <div data-fixture-layout="app">{children}</div>}`);
put('app/studio/(auth)/login/page.tsx', `export default function Login(){return <h1>Acceso sintético</h1>}`);
put('app/studio/(app)/page.tsx', `import {redirect} from 'next/navigation';export default function Index(){redirect('/studio/resumen')}`);
put('app/studio/(app)/resumen/page.tsx', `export default function Resumen(){return <main><h1>Resumen sintético</h1></main>}`);
const boundary = `export {EstadoNoDisponible as default} from '@/app/studio/_components/EstadoNoDisponible';`;
if (['studio', 'both'].includes(mode)) put('app/studio/not-found.tsx', boundary);
if (['app', 'both'].includes(mode)) put('app/studio/(app)/not-found.tsx', boundary);
if (process.argv.includes('--catch-all')) put('app/studio/[...rutaNoDisponible]/page.tsx', `import {notFound} from 'next/navigation';export default function Unknown(){notFound()}`);
put('app/studio/(app)/error.tsx', readFileSync(join(root, 'app/studio/(app)/error.tsx'), 'utf8'));
put('app/studio/(app)/detalle/[id]/page.tsx', `import {notFound} from 'next/navigation';export default async function Detalle({params}){const {id}=await params;if(id==='error')throw Error('detalle-sintetico-no-mostrar');if(id==='ok')return <main>Detalle sintético válido</main>;notFound()}`);
put('app/studio/practica/page.tsx', `import {notFound} from 'next/navigation';export default function Practica(){notFound()}`);
put('app/studio/(app)/layout-roto/layout.tsx', `export default function Layout(){throw Error('layout-sintetico-no-mostrar')}`);
put('app/studio/(app)/layout-roto/page.tsx', `export default function Page(){return <main>No debe mostrarse</main>}`);
for (const module of ['clientes', 'embarques']) {
 const prefix = `app/studio/(app)/${module}`;
 put(`${prefix}/layout.tsx`, `export default function ListLayout({children,ficha}){return <>{children}{ficha}</>}`);
 put(`${prefix}/page.tsx`, `import Link from 'next/link';export default function List(){return <main><h1>Listado sintético ${module}</h1><Link href="/studio/${module}/oculto">Abrir ficha sintética</Link></main>}`);
 put(`${prefix}/[id]/page.tsx`, `import {notFound} from 'next/navigation';export default function Direct(){notFound()}`);
 put(`${prefix}/@ficha/default.tsx`, `export default function Default(){return null}`);
 put(`${prefix}/@ficha/(.)[id]/page.tsx`, `import {notFound} from 'next/navigation';export default function Intercept(){notFound()}`);
 for (const f of ['not-found.tsx', 'error.tsx']) put(`${prefix}/@ficha/${f}`, `export {default} from '@/app/studio/(app)/${module}/@ficha/${f}';`);
}
put('manifest.json', JSON.stringify({ sha: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), mode, catchAll: process.argv.includes('--catch-all'), hashes, output, scope: 'Next sintético; límites y panel de slots reales, layouts/auth y público sintéticos; no acredita acceso productivo' }, null, 2));
console.log(JSON.stringify({ output, mode, status: 'PREPARADO; Next no arrancó', command: 'Requiere turno del Director: --serve' }));
if (process.argv.includes('--serve')) {
 const child = spawn(process.execPath, [primary.resolve('next/dist/bin/next'), 'dev', '--webpack', '--hostname', '127.0.0.1', '--port', process.env.F15_PORT ?? '3149'], { cwd: output, stdio: 'inherit' });
 child.on('exit', code => { process.exitCode = code ?? 1; });
 for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
}
