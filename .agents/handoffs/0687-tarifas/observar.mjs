// SSR + hidratación real de componentes locales. Sin servidor ni envíos.
import fs from 'node:fs';
import p from 'node:path';
import M from 'node:module';
import assert from 'node:assert/strict';
const root=process.cwd(),dep=M.createRequire(p.join(root,'package.json'));dep('tsx/cjs');
const React=dep('react');global.React=React;
const {renderToString}=dep('react-dom/server'),{JSDOM}=dep('jsdom'),{chromium}=dep('@playwright/test');
const esbuild=M.createRequire(dep.resolve('tsx'))('esbuild');
const output=p.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia','0687-tarifas',process.env.EVIDENCIA_ETAPA||'despues');fs.mkdirSync(output,{recursive:true});
const routes=[{origin:'Origen ficticio',destination:'Puerto ficticio',flatRate:1234567.89,minCharge:null,transitDays:40,validUntil:null}];
const props={serverRate:{per_cbm:1234.56,min_charge:50,valid_until:null},ciudades:[{id:'ficticia',label:'Ciudad ficticia',ventaCbm:12.34}],showRegisterCta:false};
async function run(){
 const {compile}=M.createRequire(dep.resolve('@tailwindcss/postcss'))('@tailwindcss/node');
 const source=fs.readFileSync(p.join(root,'app/globals.css'),'utf8');
 const compiler=await compile(source,{base:p.join(root,'app'),onDependency(){}});
 const browser=await chromium.launch({channel:'chromium'});const results=[];
 try{for(const kind of ['fcl','tarifas']){
 const file=kind==='fcl'?'components/FclCalculator.tsx':'components/TarifasTabs.tsx';
 const name=kind==='fcl'?'FclCalculator':'TarifasTabs';const C=dep(p.join(root,file))[name];const pr=kind==='fcl'?{routes}:props;
 const html=renderToString(React.createElement(C,pr));
 const allClasses=[...new Set([...new JSDOM(html).window.document.querySelectorAll('[class]')].flatMap(e=>[...e.classList]))];
 // Incluye clases que aparecen únicamente después de editar.
 for(const f of ['components/CalculadoraForm.tsx',file])allClasses.push(...fs.readFileSync(p.join(root,f),'utf8').split(/[\s"'`<>]+/));
 const css=compiler.build(allClasses)+fs.readFileSync(p.join(root,'app/recursos.css'),'utf8');
 const fonts=['archivo-latin-wght','archivo-black-latin-400'].map((n,i)=>'@font-face{font-family:D'+i+';font-weight:'+(i?'400':'100 900')+';src:url(data:font/woff2;base64,'+fs.readFileSync(p.join(root,'lib/font-files',n+'.woff2')).toString('base64')+')}').join('')+':root{--font-archivo:D0;--font-archivo-black:D1;--font-brand-display:D1}';
 const bundle=await esbuild.build({stdin:{contents:`import React from 'react';import {hydrateRoot} from 'react-dom/client';import {${name}} from './${file}';hydrateRoot(document.getElementById('root'),<${name} {...${JSON.stringify(pr)}}/>);window.hydrated=true;`,resolveDir:root,loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"development"'},tsconfig:p.join(root,'tsconfig.json')});
 for(const width of [375,1200]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/*',r=>r.request().url()==='http://ficticio.invalid/'?r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+fonts+'</style><div id="root" class="rp-surface">'+html+'</div></html>'}):r.abort());
 await page.goto('http://ficticio.invalid/');await page.addScriptTag({content:'window.process={env:{NODE_ENV:'+JSON.stringify('development')+'}};'+bundle.outputFiles[0].text});assert.equal(errors.length,0,JSON.stringify(errors));await page.waitForFunction(()=>window.hydrated);await page.evaluate(()=>document.fonts.ready);
 if(kind==='fcl'){
 await page.locator('#fcl-containers').fill('2');await page.locator('#fcl-containers').press('Tab');
 }else{
 for(const value of ['2.5','2,5']){await page.getByPlaceholder('12',{exact:true}).first().fill(value);await page.getByPlaceholder('4800',{exact:true}).first().fill('200');await page.getByPlaceholder('4800',{exact:true}).first().press('Tab');
 const text=await page.locator('body').innerText();results.push({kind,width,input:value,text});}
 }
 await page.screenshot({path:p.join(output,kind+'-'+width+'.png'),fullPage:true});
 const text=await page.locator('body').innerText();const links=await page.locator('a[href*="wa.me"]').evaluateAll(es=>es.map(e=>({label:e.textContent,href:e.href})));
 const clipped=await page.evaluate(()=>({page:document.documentElement.scrollWidth,width:innerWidth}));
 if(kind==='tarifas'){const pair=results.filter(r=>r.kind===kind&&r.width===width&&r.input);assert.equal(pair.length,2);assert.equal(pair[0].text,pair[1].text,'punto/coma DDP');}
 results.push({kind,width,text,links,errors,clipped});assert.equal(errors.length,0,JSON.stringify(errors));
 if(process.env.EVIDENCIA_ETAPA!=='antes'){assert.ok(text.includes(kind==='fcl'?'$2.469.136':'2,5 CBM'));assert.ok(clipped.page<=width,'desborde '+kind+width);}
 if(kind==='tarifas'){
 await page.locator('#lcl').focus();await page.locator('#lcl').press('Space');await page.locator('#panel-consolidado').waitFor({state:'visible'});
 const panel=page.locator('#panel-consolidado');const equivalentes=[];
 for(const sep of ['.',',']){await panel.getByPlaceholder('12',{exact:true}).fill('2'+sep+'5');await panel.getByPlaceholder('4800',{exact:true}).fill('200'+sep+'5');await panel.locator('#tarifa-cbm').fill('580'+sep+'5');await panel.locator('#tarifa-cbm').press('Tab');
 const text=await panel.innerText();equivalentes.push(text);results.push({kind:'lcl',width,sep,text});}
 assert.equal(equivalentes[0],equivalentes[1],'punto/coma LCL');
 await panel.screenshot({path:p.join(output,'lcl-'+width+'.png')});
 await panel.getByRole('button',{name:/No sabes tu CBM/}).click();const medidas=[];
 for(const sep of ['.',',']){
 for(const [ph,v] of [['40','40'+sep+'5'],['30','30'+sep+'5'],['60','60'+sep+'5']])await panel.getByPlaceholder(ph,{exact:true}).fill(v);
 await panel.getByPlaceholder('60',{exact:true}).press('Tab');medidas.push(await panel.innerText());}
 assert.equal(medidas[0],medidas[1],'punto/coma medidas');
 results.push({kind:'medidas',width,text:medidas[1]});
 }
 await page.close();
 }}fs.writeFileSync(p.join(output,'resultados.json'),JSON.stringify(results,null,2));console.log('PASÓ SSR/hidratación/teclado: '+results.length+' registros');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
