import fs from 'node:fs';
import p from 'node:path';
import M from 'node:module';
import assert from 'node:assert/strict';
import cp from 'node:child_process';
const root=process.cwd(), dep=M.createRequire(p.join(root,'package.json'));
const output=p.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia','0686-web-paneles','corregido');
fs.mkdirSync(output,{recursive:true});
const actual=id=>fs.readFileSync(p.join(root,id),'utf8');
const react=dep('react');global.React=react;
const old=M._load; M._load=function(id,...rest){
 if(['@/components/Nav','@/components/Footer','@/components/WhatsAppFAB','@/components/BreadcrumbJsonLd','@/components/Analytics'].includes(id))return {};
 return old.call(this,id,...rest);
};
dep('tsx/cjs');
const {renderToStaticMarkup}=dep('react-dom/server'),{JSDOM}=dep('jsdom'),{chromium}=dep('@playwright/test');
const {compile}=M.createRequire(dep.resolve('@tailwindcss/postcss'))('@tailwindcss/node');
function main(el){if(!react.isValidElement(el))return null;return el.type==='main'?el:react.Children.toArray(el.props.children).map(main).find(Boolean);}
async function run(){
const c=await compile(actual('app/globals.css'),{base:p.join(root,'app'),onDependency(){}});
const pages={fcl:['app/servicios/fcl/page.tsx','.f2'],lcl:['app/servicios/lcl/page.tsx','.f2'],inspeccion:['app/servicios/inspeccion/page.tsx','.f2']};
const fontNames=['archivo-latin-wght','archivo-black-latin-400'];
const fonts=fontNames.map((name,i)=>'@font-face{font-family:DTD'+i+';font-weight:'+(i?'400':'100 900')+';src:url(data:font/woff2;base64,'+fs.readFileSync(p.join(root,'lib/font-files',name+'.woff2')).toString('base64')+')}').join('')+':root{--font-archivo:DTD0;--font-archivo-black:DTD1;--font-brand-display:DTD1}';
const browser=await chromium.launch({channel:'chromium'});const result=[];
try{for(const [key,[file,target]] of Object.entries(pages)){
const el=main(await dep('./'+file).default());assert.ok(el,'main');
const html=renderToStaticMarkup(el),doc=new JSDOM(html).window.document;
const classes=[...new Set([...doc.querySelectorAll('[class]')].flatMap(e=>[...e.classList]))];
const css=c.build([...classes,...[...actual('app/globals.css').matchAll(/var\((--[a-z0-9-]+)/gi)].map(m=>'[color:var('+m[1]+')]')]);
for(const width of [320,375,1200]){
const page=await browser.newPage({viewport:{width,height:840}});await page.route('**/*',async route=>{
const src=route.request().url();
if(src==='http://ficticio.invalid/')return route.fulfill({contentType:'text/html;charset=utf-8',body:'<!doctype html><html lang=es><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>'+css+fonts+'</style>'+html+'</html>'});
let pathname=new URL(src).pathname;
if(pathname==='/_next/image')pathname=new URL(src).searchParams.get('url')||'';
if(/^\/[\w/-]+\.(jpg|jpeg|png|webp|svg)$/i.test(pathname)&&fs.existsSync(p.join(root,'public',pathname)))return route.fulfill({path:p.join(root,'public',pathname)});
return route.abort();});
await page.goto('http://ficticio.invalid/');await page.evaluate(()=>document.fonts.ready); const section=page.locator(target).first();await section.scrollIntoViewIfNeeded();
const selectors=key==='contacto'?['.cx-panel-eyebrow','.cx-panel-head h2','.cx-field label','.cx-field input','.cx-submit']:['.f2-hero','.f2seal','.f2seal b','.f2seal span','.f2cta','.f2-contact'];
const evidence=await page.evaluate(ss=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,samples:ss.map(s=>{const el=document.querySelector(s);if(!el)return {s,missing:true};const st=getComputedStyle(el),r=el.getBoundingClientRect();return {s,w:r.width,h:r.height,left:r.x,right:r.right,color:st.color,bg:st.backgroundColor,img:st.backgroundImage,font:st.fontSize,opacity:st.opacity,display:st.display};})}),selectors);
evidence.obstruido=await page.evaluate(()=>{const seal=document.querySelector('.f2seal'),sub=document.querySelector('.f2-hero .sub');sub.scrollIntoView({block:'center'});const walker=document.createTreeWalker(sub,NodeFilter.SHOW_TEXT),chars=[];let n;while((n=walker.nextNode())){for(let i=0;i<n.length;i++){const rg=document.createRange();rg.setStart(n,i);rg.setEnd(n,i+1);const a=rg.getBoundingClientRect(), x=a.x+a.width/2,y=a.y+a.height/2;const top=document.elementFromPoint(x,y);if(top && seal?.contains(top))chars.push(n.data[i]);}}const chip=document.querySelector('.f2chip.accion')||document.querySelector('.f2chip');return {tinta:getComputedStyle(chip).color,letras:chars.join(''),chipFondo:getComputedStyle(chip).backgroundColor};});
const shot=key==='contacto'?section:page.locator('.f2-hero').first();
await shot.screenshot({path:p.join(output,key+'-'+width+'.png')});if(key==='fcl')await page.locator('.f2-contact').first().screenshot({path:p.join(output,'pie-fcl-'+width+'.png')});
assert.equal(evidence.obstruido.letras,'','sello sobre texto '+key+width);assert.ok(evidence.scroll<=width,'desborde '+key+width);
evidence.aa=await page.evaluate(()=>{
 const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number);
 const mix=(a,b)=>a.slice(0,3).map((v,i)=>v*(a[3]??1)+b[i]*(1-(a[3]??1)));
 const lum=a=>a.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 const hero=document.querySelector('.f2-hero'),light=!!document.querySelector('.f2[class*="capa-"]');
 const backgrounds=light?[rgb(getComputedStyle(hero).backgroundColor)]:[[36,60,107],[15,30,61],[8,18,38]];
 const chips=[...document.querySelectorAll('.f2chip')].map(el=>{const st=getComputedStyle(el);return {text:el.textContent,color:st.color,bg:st.backgroundColor,ratios:backgrounds.map(b=>ratio(rgb(st.color),mix(rgb(st.backgroundColor),b)))}});
 const seal=document.querySelector('.f2seal'),sub=document.querySelector('.f2-hero .sub');
 const r=seal?.getBoundingClientRect(),t=sub.getBoundingClientRect();
 return {light,chips,sealGap:r?r.top-t.bottom:null};
});
assert.ok(evidence.aa.chips.length>0);
assert.equal(await page.locator('.f2chip').evaluateAll(els=>els.filter(el=>{const r=el.getBoundingClientRect(),h=el.closest('.f2-hero').getBoundingClientRect();return r.right>h.right||r.left<h.left||el.scrollWidth>el.clientWidth}).length),0,'chip recortado '+key+width);
for(const chip of evidence.aa.chips)for(const ratio of chip.ratios)assert.ok(ratio>=4.5,'AA '+key+chip.text+ratio);
assert.ok(evidence.aa.sealGap===null||evidence.aa.sealGap>0,'geometría sello '+key);
result.push({key,width,...evidence});await page.close();
}}
fs.writeFileSync(p.join(output,'resultados.json'),JSON.stringify({sha:cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),result},null,2));console.log(result.map(r=>({key:r.key,width:r.width,scroll:r.scroll,missing:r.samples.filter(x=>x.missing).map(x=>x.s)})));
}finally{await browser.close();}}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
