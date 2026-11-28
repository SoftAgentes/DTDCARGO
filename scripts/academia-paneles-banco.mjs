import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { build } = require('../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild');
const dir = resolve('.harness/academia-fase3');
mkdirSync(dir, { recursive: true });
const actions = ['createCohortAction','updateCohortAction','createCourseAction','updateCourseAction','createModuleAction','updateModuleAction','createLessonAction','updateLessonAction','createEnrollmentAction','lookupStudentCiAction'];
for (const base of [false, true]) for (const ssr of [false, true]) await build({entryPoints:['scripts/fixtures/academia-paneles-browser.tsx'],bundle:true,outfile:resolve(dir,`${base?'base':'banco'}.${ssr?'cjs':'js'}`),platform:ssr?'node':'browser',format:ssr?'cjs':'iife',external:ssr?['react','react-dom/*']:[],jsx:'automatic',define:{'process.env.NODE_ENV':'"development"'},plugins:[{name:'aislamiento-local',setup(b){
 if(base) b.onLoad({filter:/Drawer.*\.tsx$/},args=>({contents:execFileSync('git',['show',`89f2694dc:${args.path.replaceAll('\\','/').slice(process.cwd().replaceAll('\\','/').length+1)}`],{encoding:'utf8'}),loader:'tsx'}));
 b.onResolve({filter:/^(next\/navigation|.*ToastProvider|.*academia\/actions|\.\.\/actions)$/},args => ({path:args.path,namespace:'ficticio'}));
 b.onLoad({filter:/.*/,namespace:'ficticio'},args => ({contents: args.path.includes('navigation') ? 'export const useRouter=()=>({refresh(){}}); export const useSearchParams=()=>new URLSearchParams();' : args.path.includes('ToastProvider') ? 'export const useToast=()=>({success(){},error(){}});' : args.path.includes('i18n') ? 'export const useT=()=>key=>key;' : `${actions.map(n=>`export async function ${n}(){await new Promise(r=>setTimeout(r,1500));return {ok:false,error:'Respuesta ficticia'};}`).join('\n')} export async function loadCourseEditorTreeAction(){return {id:'ficticio',title:'Curso ficticio',slug:'curso-ficticio',tier:'gratis',status:'borrador',modules:[]};}` }));
}}]});
const fonts=['nunito-sans','sora'].map((name,i)=>`@font-face{font-family:Banco${i};src:url(data:font/woff2;base64,${readFileSync(`lib/font-files/${name}-latin-wght.woff2`).toString('base64')});font-weight:100 1000}`).join('')+'.studio-sys{--font-archivo:Banco0;--font-archivo-black:Banco1;font-family:Banco0}';
const { renderToString } = require('react-dom/server');
const { createElement } = require('react');
const html = base => {
 const css=['app/studio/tokens.css','app/studio/studio.css'].map(f=>base?execFileSync('git',['show',`89f2694dc:${f}`],{encoding:'utf8'}):readFileSync(f,'utf8')).join('');
 const { Banco } = require(resolve(dir,`${base?'base':'banco'}.cjs`));
 return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}${fonts}</style><body class="studio-sys"><div id="root">${renderToString(createElement(Banco))}</div><script src="/${base?'base':'banco'}.js"></script></body>`;
};
for(const base of [false,true]) writeFileSync(resolve(dir,base?'base.html':'index.html'),html(base));
const server=createServer((req,res)=>{const js=['/banco.js','/base.js'].includes(req.url);res.setHeader('Content-Type',js?'text/javascript':'text/html');res.end(js?readFileSync(resolve(dir,req.url.slice(1))):readFileSync(resolve(dir,req.url==='/base'?'base.html':'index.html')));});
server.listen(43188,'127.0.0.1',()=>console.log('Banco local: http://127.0.0.1:43188'));
