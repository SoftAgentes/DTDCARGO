// SDD-0688 F9: fixture local con fuentes reales y datos ficticios; no inicia servidor.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const root = process.cwd(), out = process.argv[2];
if (!out) throw Error('Indica directorio local de evidencia');
// Banco automático independiente: base hipotética construida desde el código actual.
// No es un nuevo recibo visual ni se atribuye a un commit histórico.
const syntheticBase = process.argv.includes('--synthetic-base');
const deps = process.env.F9_NODE_MODULES || path.join(root, 'node_modules');
const resolve = createRequire(import.meta.url).resolve;
const ts = (await import(pathToFileURL(resolve('typescript', { paths: [deps] })).href)).default;
const esbuildDir = fs.readdirSync(path.join(deps, '.pnpm')).find(n => /^esbuild@/.test(n));
const esbuild = (await import(pathToFileURL(resolve('esbuild', { paths: [path.join(deps, '.pnpm', esbuildDir, 'node_modules')] })).href)).default;
const base = syntheticBase ? 'synthetic-literal-radii' : '60d2a7a14925731f7df15b242b6d98fda4b8ceb1';
const names = ['AgendaView','CalendarClient','CalendarLegend','EventChip','MonthView','UpcomingHolidaysCard'];
const manifest = { base, candidate: syntheticBase ? 'current-working-tree' : execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(), sources: {}, instrumentation: 'Solo data-f9-site en los siete JSX reales; sin cambios de estilo ni handlers', synthetic: true };
const digest = s => createHash('sha256').update(s).digest('hex');
function instrument(file, source, variant) {
  const ast = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX), inserts=[];
  let i=0;
  function visit(n) {
    if (ts.isPropertyAssignment(n) && n.name.getText(ast)==='borderRadius' && (variant==='base' ? /^(3|10)$/.test(n.initializer.getText(ast)) : /^"var\(--r-(xs|lg)\)"$/.test(n.initializer.getText(ast)))) {
      let jsx=n.parent; while(jsx && !ts.isJsxAttribute(jsx)) jsx=jsx.parent;
      if (!jsx || jsx.name.getText(ast)!=='style') throw Error('Sitio fuera de JSX');
      const tag=jsx.parent.parent;
      inserts.push([tag.tagName.end,` data-f9-site="${path.basename(file,'.tsx')}:${++i}"`]);
    }
    ts.forEachChild(n,visit);
  } visit(ast);
  for(const [pos,text] of inserts.sort((a,b)=>b[0]-a[0])) source=source.slice(0,pos)+text+source.slice(pos);
  manifest.sources[variant+':'+file]={sha256:digest(source),sites:i};
  return source;
}
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import{CalendarClient}from'@/app/studio/(app)/calendario/_components/CalendarClient';
const RealDate=Date;globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-11-25T12:00:00Z']))}static now(){return new RealDate('2026-11-25T12:00:00Z').getTime()}};
const events=[{id:'evento-ficticio',date:'2026-11-26',temporalKind:'local-date',type:'zarpe',shipmentId:'ficticio',shipmentCode:'DEMO-2026-0001',title:'Zarpe ficticio',clientName:'Cliente ficticio',tone:'info'}];
const holidays=[{id:'feriado-ficticio',country:'VE',startDate:'2026-11-27',endDate:'2026-11-27',name:'Feriado ficticio',shortName:'Feriado demo'}];
const fairs=[{id:'feria-ficticia',country:'CN',startDate:'2026-11-26',endDate:'2026-11-26',name:'Feria ficticia',shortName:'Feria demo',city:'Ciudad demo',industry:'Prueba',url:''}];
createRoot(document.getElementById('root')).render(<CalendarClient cursor={{year:2026,month:11}} events={events} holidays={holidays} fairs={fairs} todayIso="2026-11-25" timeZone="America/Caracas"/>);`;
fs.mkdirSync(out,{recursive:true});
(async()=>{
  for(const variant of ['base','candidata']) {
    await esbuild.build({stdin:{contents:entry,resolveDir:root,loader:'tsx'},bundle:true,outfile:path.join(out,variant+'.js'),jsx:'automatic',nodePaths:[deps],plugins:[{name:'f9-local',setup(b){
      b.onResolve({filter:/^next\/(navigation|link)$/},a=>({path:a.path,namespace:'doble-local'}));
      b.onLoad({filter:/.*/,namespace:'doble-local'},a=>({contents:a.path.endsWith('navigation')?'export const useRouter=()=>({replace:()=>{}});export const useSearchParams=()=>new URLSearchParams(location.search);':"import React from 'react';export default function Link({children,...props}){return React.createElement('a',props,children)}",loader:'js',resolveDir:root}));
      b.onResolve({filter:/^@\//},a=>{const p=path.join(root,a.path.slice(2));for(const suffix of ['','.tsx','.ts','/index.tsx','/index.ts'])if(fs.existsSync(p+suffix)&&fs.statSync(p+suffix).isFile())return{path:p+suffix};throw Error('Import sin resolver '+p)});
      b.onLoad({filter:/calendario[\\/]_components[\\/].*\.tsx$/},a=>{
        const file=path.relative(root,a.path).replaceAll('\\','/');
        if(!names.includes(path.basename(file,'.tsx')))return;
        const current=fs.readFileSync(a.path,'utf8');
        const source=variant==='base' ? syntheticBase ? current.replace(/borderRadius: "var\(--r-(xs|lg)\)"/g,(_,token)=>'borderRadius: '+(token==='xs'?3:10)) : execFileSync('git',['show',base+':'+file],{encoding:'utf8'}) : current;
        return{contents:instrument(file,source,variant),loader:'tsx',resolveDir:path.dirname(a.path)};
      });
    }}]});
    fs.writeFileSync(path.join(out,variant+'.html'),`<!doctype html><html lang="es" data-theme="light" data-density="normal"><meta charset="utf-8"><title>Calendario F9 ficticio</title><link rel="stylesheet" href="/fixture.css?v=fuentes-locales-1"><body class="studio-root studio-sys" style="margin:0;padding:24px;background:var(--bg-base)"><main id="root"></main><script src="/${variant}.js"></script></body></html>`);
  }
  // next/font/local y el puente de globals.css son parte del layout real.
  const globals = fs.readFileSync(path.join(root,'app/globals.css'),'utf8');
  const bridge = globals.match(/\.studio-sys\s*\{([^}]+)\}/);
  if (!bridge) throw Error('Falta puente tipográfico Studio');
  let fonts = '';
  for(const [file,family,weight] of [['nunito-sans-latin-wght.woff2','Nunito Sans','200 1000'],['sora-latin-wght.woff2','Sora','100 800'],['jetbrains-mono-latin-wght.woff2','JetBrains Mono','100 800']]) {
    fs.copyFileSync(path.join(root,'lib/font-files',file),path.join(out,file));
    fonts += `@font-face{font-family:'${family}';src:url('/${file}') format('woff2');font-weight:${weight};font-style:normal;font-display:swap;}\n`;
  }
  const css=fonts+":root{--font-nunito:'Nunito Sans';--font-sora:'Sora';}\n.studio-sys{"+bridge[1]+"}\n"+fs.readFileSync(path.join(root,'app/studio/tokens.css'),'utf8')+'\n'+fs.readFileSync(path.join(root,'app/studio/studio.css'),'utf8').replace('@import "./tokens.css";','');
  fs.writeFileSync(path.join(out,'fixture.css'),css);manifest.cssSha256=digest(css);
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));console.log('Fixture preparado; sin servidor ni navegador');
})().catch(e=>{console.error(e);process.exitCode=1});
