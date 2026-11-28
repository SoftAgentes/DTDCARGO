/* SDD-0686: render offline; ninguna importación de servicios ni apertura de URL.
 * node scripts/check-correo-bd076-main.cjs: semántica y colores, admite comentarios.
 * --exact: añade auditoría local 89f2694dc de fuente completa contra la base fija.
 * CORREO_TEST_DEPS: checkout con typescript/jsdom; CORREO_RECEIPT: JSON UTF-8
 * nuevo y muestras hermanas, nunca redirigir la salida de consola a evidencia.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const dep = name => require(require.resolve(name, {paths: [process.env.CORREO_TEST_DEPS || process.cwd()]}));
const ts = dep('typescript');
const {JSDOM} = dep('jsdom');
const base = '89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e';

// Predeterminado: semántica y colores del HTML. --exact añade auditoría local 89f2694dc
// de fuente completa contra 89f2694dc; rechaza incluso comentarios legítimos.
const exact = process.argv.includes('--exact');
const digest = value => createHash('sha256').update(value).digest('hex');
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
const sourceCache = new Map();
const overrides = new Map(); // Mutantes en memoria: jamás se escribe producto.
function source(file, old=false) {
 const key=(old?'base:':'actual:')+file;
 if(!sourceCache.has(key)) sourceCache.set(key,old?execFileSync('git',['show',base+':'+file],{encoding:'utf8'}):fs.readFileSync(file,'utf8'));
 return !old && overrides.has(file) ? overrides.get(file) : sourceCache.get(key);
}
const files = execFileSync('git', ['grep','-il','<a .*#7f0f1a',base,'--','lib','app'], {encoding:'utf8'}).trim().split(/\r?\n/).map(x=>x.slice(base.length+1));
const additional = ['scripts/seed-mail-templates.ts','lib/studio/mail-signature-render.ts'];
function corrected(src, file) {
  src = src.replace(/<a\b[^>]*>/g, tag => tag.replace(/#7f0f1a/gi, '#1F4FA8'));
  if(file.endsWith('mail-health-notify.ts')) src=src.replace('color:#7F0F1A;font-weight:600','color:#0F1E3D;font-weight:600');
  if(file.endsWith('seed-mail-templates.ts')) src=src.replace(/color:#7F0F1A/g,'color:#0F1E3D').replace('color:#6B6B6B;text-decoration:underline;', 'color:#1F4FA8;text-decoration:underline;');
  if(file.endsWith('mail-signature-render.ts')) src=src.replace('color:${MUTE};text-decoration:none;', 'color:#1F4FA8;text-decoration:none;');
  return src;
}
if(exact) for(const file of [...files,...additional]) {
 assert.equal(source(file),corrected(source(file,true),file),file+': auditoría local 89f2694dc exacta de fuente; incluye comentarios');
}
const url='https://example.invalid/prueba?id=ficticio&modo=local';
const esc=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const input = new Proxy({totalAmount:12.34,totalCtns:2,amount:12.34,discountUsd:5,paidAt:'2026-11-25',status:'confirmado',copy:{title:'Título ficticio',body:'Texto ficticio'},portalUrl:url,registerUrl:url,trackUrl:url,studioUrl:url,clientUrl:url,prospectWhatsapp:'584120000000',hasProof:true}, {get:(o,k)=>k in o?o[k]:'FICTICIO <&>'});
const receipts=[];
function render(file, name, args, old=false) {
 const src=source(file,old);
 const ast=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true);
 const funcs=ast.statements.filter(ts.isFunctionDeclaration).map(n=>n.getText(ast).replace(/^export /,'')).join('\n');
 const context={CONTACT:{emailGeneral:'soporte@example.invalid',ve:{whatsappRaw:'000000',whatsapp:'FICTICIO'}},SITE_URL:'https://example.invalid',COMPROBAR_CORREO_TTL_DAYS:7,EMAIL_FONT_STACK:{brand:'Archivo'},CALC_LABELS:{},REFERRAL_RULES:{referredReward:5},LABEL:{failed:'NO SALIÓ'},formatInvoiceAmount:()=> 'USD 12.34',paymentMethodLabel:()=> 'Ficticio',escapeHtml:esc,siteUrl:()=> 'https://example.invalid',process:{env:{}},console};
 vm.createContext(context);
 vm.runInContext(ts.transpileModule(funcs,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
 context.CONTACT.ve.address = 'Dirección ficticia';
 context.CONTACT.ve.phone = 'FICTICIO';
 context.CONTACT.ve.email = 'prueba@example.invalid';
 context.CONTACT.email = 'prueba@example.invalid';
 context.CONTACT.web = 'example.invalid';
 context.REGISTRO_AUTOSERVICIO_TTL_HORAS=24;
 context.buildProspectWaLink=value=>value ? 'https://example.invalid/whatsapp' : null;
 Object.assign(context,{INK:'#0F1E3D',MUTE:'#6B6B6B',WINE:'#7F0F1A',WINE_SOFT:'#C2747F',RULE:'#E8E6E2',FONT_SANS:'Archivo',FONT_DISPLAY:'Archivo Black',FONT_MONO:'JetBrains Mono',emailTypographyForSignature:lang=>({bodyFont:'Archivo',formalChinese:lang==='zh',htmlLang:lang})});
 if(name==='__context') return context;
 const value=context[name](...args); return typeof value==='string'?value:value.html;
}
const cases=[
 ['app/api/contact/route.ts','buildClientHtml',[input]],
 ['app/studio/(auth)/login/recuperar/actions.ts','buildRecoveryHtml',[url]],
 ['lib/portal/referral-invite.ts','buildReferralInviteEmail',[input]],
 ...['contact-lead','cotizacion-request','estimado-lead','new-client','payment-report'].map(n=>['lib/studio/'+n+'-notify.ts','buildHtml',[input,input]]),
 ['lib/studio/packing-list-notify.ts','buildHtml',[input,false]],
 ['lib/studio/packing-list-notify.ts','buildHtml',[input,true]],
 ['lib/studio/shipment-milestone-notify.ts','buildHtml',[input]],
 ['lib/studio/notifications/drain-client-notifications.ts','buildHtml',[input]],
 ['lib/studio/mail/mail-health-notify.ts','buildHtml',[[{kind:'failed',row:{created_at:'2026-11-25',subject:'FICTICIO <&>',to_email:'prueba@example.invalid'}}]]],
 ['lib/studio/payment-report-resolution-notify.ts','buildPaymentResolutionEmail',[input]],
 ['lib/studio/payment-report-resolution-notify.ts','buildPaymentResolutionEmail',[{...input,status:'rechazado',reason:'Motivo ficticio',invoiceCode:'FICTICIO',currency:'USD',method:'transferencia'}]],
 ['lib/studio/portal-invite-email.ts','inviteHtml',[url,'Nombre <&>',true]],
 ['lib/studio/portal-invite-email.ts','inviteHtml',[url,null,false]],
 ['lib/studio/portal/autoservicio-link.ts','autoservicioHtml',[url]],
 ['lib/studio/portal/magic-link-email.ts','magicLinkHtml',[url,'Nombre <&>']],
 ['lib/studio/portal/magic-link-email.ts','magicLinkHtml',[url,null]],
 ['lib/studio/portal/sin-acceso-aviso.ts','clienteHtml',[]],
 ['lib/studio/registro-link-aviso-email.ts','registroLinkAvisoHtml',['MARCA <&>',url]],
 ...['corporate','inline','card','minimal','image_only'].flatMap(layout=>['es','en','zh'].map(lang=>['lib/studio/mail-signature-render.ts','renderSignatureHtml',[{layout,lang,full_name:'Nombre <&>',email:'prueba@example.invalid',phone:'000000'}]])),
];
function check(html,before,label) {
 const dom=new JSDOM(html), prev=new JSDOM(before);
 try {
  const doc=dom.window.document, old=prev.window.document;
  assert.equal(doc.body.textContent,old.body.textContent,label+': texto');
  // Oráculo de salida completo: conserva identidad, escape, atributos y estilos
  // ajenos al rol. El control de fuente exacta sigue siendo una pasada aparte.
  const expected = before.replace(/<a\b[^>]*>/g, tag => tag
    .replace(/#7f0f1a/gi, '#1F4FA8')
    .replace('color:#6B6B6B;text-decoration:none;', 'color:#1F4FA8;text-decoration:none;'))
    .replace('color:#7F0F1A;font-weight:600', 'color:#0F1E3D;font-weight:600');

  const anchors=d=>[...d.querySelectorAll('a')];
  assert.deepEqual(anchors(doc).map(a=>a.getAttribute('href')),anchors(old).map(a=>a.getAttribute('href')),label+': destinos/cantidad');
  for(const a of anchors(doc)) assert.ok([a.style.color,a.style.backgroundColor].includes('rgb(31, 79, 168)'),label+': acción azul');
  assert.equal(html, expected, label+': solo delta visual por rol');
  return {label,enlaces:anchors(doc).map(a=>({texto:a.textContent,url:a.getAttribute('href')}))};
 } finally {dom.window.close();prev.window.close();}
}
const sampleDir=process.env.CORREO_RECEIPT ? path.join(path.dirname(process.env.CORREO_RECEIPT),'muestras-utf8') : null;
if(sampleDir) fs.mkdirSync(sampleDir,{recursive:true});
for(const [index,[file,name,args]] of cases.entries()) {
 const html=render(file,name,args),before=render(file,name,args,true);
 const receipt=check(html,before,file+':'+name);
 receipt.id=index;receipt.fuenteSha256=digest(source(file));
 receipt.muestras={};
 for(const [kind,value] of [['antes',before],['despues',html]]) {
  assert.ok(!/[\uFFFD\u00C3\u00C2]/u.test(value),'muestra ficticia sin mojibake: '+file);
  const samplePath=sampleDir?path.join(sampleDir,`${index}-${kind}.html`):null;
  if(samplePath) {
   fs.writeFileSync(samplePath,value,'utf8');
   assert.equal(digest(fs.readFileSync(samplePath)),digest(value),'muestra escrita con bytes UTF-8 íntegros');
  }
  receipt.muestras[kind]={path:samplePath,sha256:digest(value)};
 }
 receipts.push(receipt);
}
// Controles sobre el productor real de acceso, aislados sin tocar el worktree.
const mutantFile='lib/studio/portal/magic-link-email.ts';
const real=source(mutantFile), oldHtml=render(mutantFile,'magicLinkHtml',[url,'Nombre <&>'],true);
const mutants=[];
for(const [name,mutated,expected] of [
 ['azul-a-vino',real.replace('background:#1F4FA8','background:#7F0F1A'),/acción azul/],
 ['ancla-suprimida',real.replace(/<a\b[^>]*>([^<]*)<\/a>/,'$1'),/destinos\/cantidad/],
]) {
 assert.notEqual(mutated,real,'el mutante debe cambiar el productor');
 overrides.set(mutantFile,mutated);
 try {assert.throws(()=>check(render(mutantFile,'magicLinkHtml',[url,'Nombre <&>']),oldHtml,name),expected);}
 finally {overrides.delete(mutantFile);}
 mutants.push({nombre:name,productor:mutantFile,fuenteOriginalSha256:digest(real),fuenteMutadaSha256:digest(mutated),resultado:'RECHAZADO por semántica/colores'});
}
overrides.set(mutantFile,real+'\n// Comentario legítimo de control.\n');
try {
 check(render(mutantFile,'magicLinkHtml',[url,'Nombre <&>']),oldHtml,'comentario legítimo');
 assert.throws(()=>assert.equal(overrides.get(mutantFile),corrected(source(mutantFile,true),mutantFile)));
} finally {overrides.delete(mutantFile);}
function luminance(hex){const c=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
assert.ok(ratio('1F4FA8','FBFAF7')>=4.5);assert.ok(ratio('FFFFFF','1F4FA8')>=4.5);
assert.throws(()=>check('<a href="https://example.invalid" style="color:#7F0F1A">Prueba</a>','<a href="https://example.invalid" style="color:#7F0F1A">Prueba</a>','negativo'),/acción azul/);
const records=[...files,...additional].map(file=>({file,baseBlob:git('rev-parse',base+':'+file),measuredWorktreeBlob:git('hash-object','--',file),measuredWorktreeSha256:digest(source(file))}));
// Solo evalúa el literal de plantillas y htmlBlock: jamás importa ni ejecuta
// seedMailTemplates, seedToRow, clientes, exportaciones ni acceso a la DB.
function seedLiteral(old) {
 const file='scripts/seed-mail-templates.ts', src=source(file,old);
 const ast=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true);
 const declarations=ast.statements.filter(ts.isVariableStatement).flatMap(s=>[...s.declarationList.declarations]);
 const array=declarations.find(d=>d.name.getText(ast)==='MAIL_TEMPLATE_SEED').initializer.getText(ast);
 const helper=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='htmlBlock').getText(ast);
 return vm.runInNewContext(ts.transpileModule(helper+'\nconst samples='+array+'; samples;', {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText, Object.create(null), {timeout:1000});
}
const seedBefore=seedLiteral(true), seedAfter=seedLiteral(false);
assert.equal(seedAfter.length,seedBefore.length);
function footerRole(html) {
 const dom=new JSDOM(html);
 try {
  const a=[...dom.window.document.querySelectorAll('a')].find(a=>a.textContent==='Darme de baja');
  assert.ok(a,'pie: texto/enlace');
  assert.equal(a.getAttribute('href'),'{{unsubscribe_url}}','pie: destino');
  assert.equal(a.style.color,'rgb(31, 79, 168)','pie: azul');
  assert.equal(a.style.textDecoration,'underline','pie: subrayado');
  assert.equal(a.parentElement.style.color,'rgb(107, 107, 107)','pie: parrafo gris');
  return true;
 } finally {dom.window.close();}
}
const footer=seedAfter.find(t=>t.slug==='lead_dormant_reengagement');
footerRole(footer.body_html);
for(const [name,from,to,reason] of [
 ['pie-gris','color:#1F4FA8;text-decoration:underline;','color:#6B6B6B;text-decoration:underline;',/pie: azul/],
 ['pie-destino','{{unsubscribe_url}}','https://example.invalid/incorrecto',/pie: destino/],
]) {
 const mutated=footer.body_html.replace(from,to);
 assert.notEqual(mutated,footer.body_html);
 assert.throws(()=>footerRole(mutated),reason);
 mutants.push({nombre:name,resultado:'RECHAZADO por rol del pie'});
}
const seedReceipts=seedAfter.map((template,i)=>{
 const old=seedBefore[i];
 assert.equal(template.body_html, corrected(old.body_html,'scripts/seed-mail-templates.ts'),template.slug+': delta exacto del HTML de plantilla');
 assert.equal(JSON.stringify({...template,body_html:null}),JSON.stringify({...old,body_html:null}),template.slug+': contrato conservado');
 check(template.body_html,old.body_html.replace('color:#6B6B6B;text-decoration:underline;', 'color:#1F4FA8;text-decoration:underline;').replace(/color:#7F0F1A/g,'color:#0F1E3D'),template.slug);
 const anchors=html=>[...html.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m=>m[1]);
 assert.deepEqual(anchors(template.body_html),anchors(old.body_html));
 for(const [kind,html] of [['antes',old.body_html],['despues',template.body_html]]) {
  if(sampleDir) {
   const target=path.join(sampleDir,`plantilla-${i}-${kind}.html`);
   fs.writeFileSync(target,html,'utf8');
   assert.equal(fs.readFileSync(target,'utf8'),html,'plantilla roundtrip UTF-8');
  }
 }
 return {slug:template.slug,antesSha256:digest(old.body_html),despuesSha256:digest(template.body_html),destinos:anchors(template.body_html)};
});
const links=receipts.reduce((n,r)=>n+r.enlaces.length,0)+seedReceipts.reduce((n,r)=>n+r.destinos.length,0);
assert.equal(links,47,'47 enlaces cubiertos');
const invoice=seedAfter.find(t=>t.slug.includes('invoice') && t.subject.includes('por USD'));
assert.ok(invoice,'factura main con moneda USD explícita');
assert.ok(invoice.body_html.includes('USD {{total_usd}}'));
assert.ok(invoice.body_html.includes('Bs. {{total_ves}} @ BCV {{bcv_rate}}'));
const result={comparisonBaseSha:base,measuredSources:"bytes del worktree; runnerHead solo indica procedencia",runnerHead:git('rev-parse','HEAD'),runnerSha256:digest(fs.readFileSync(__filename)),modo:exact?'auditoría local 89f2694dc exacta + semántica y colores':'semántica y colores',files:[...files,...additional],records,accionesAzules:links,plantillas:seedReceipts,renders:receipts,mutants,comentarioLegitimo:{semantica:'PASÓ',auditoriaExacta:'RECHAZADO según contrato'},contraste:{azulPapel:ratio('1F4FA8','FBFAF7'),blancoAzul:ratio('FFFFFF','1F4FA8')},negativo:'PASÓ: rechaza vino',limites:'Funciones de render extraídas con dependencias ficticias; dobles de transporte solo acceso/comprobación; sin DB, red, enlaces abiertos, seed ni cliente real de correo; semillas evaluadas solo como literal aislado y htmlBlock, jamás ejecutar seed.'};
async function transportChecks() {
 const transports=[];
 for(const [file,fn] of [['lib/studio/portal/magic-link-email.ts','sendPortalMagicLinkEmail'],['lib/studio/registro-link-aviso-email.ts','sendRegistroLinkAvisoEmail']]) {
  const samples=[];
  for(const old of [true,false]) {
   const context=render(file,'__context',[],old);
   context.SUBJECT='Asunto ficticio';context.REGISTRO_LINK_AVISO_SUBJECT='Asunto ficticio';
   context.sendEmail=async(db,tenant,data)=>{samples.push(JSON.parse(JSON.stringify(data)));return {ok:true,logId:'FICTICIO',queued:false};};
   const db=new Proxy({}, {get(){throw Error('DB inesperada');}});
   const response=await context[fn](db,'TENANT-FICTICIO',{email:'prueba@example.invalid',name:'Nombre <&>',markbox:'MARCA <&>',url});
   assert.ok(response.ok);
   context.sendEmail=async()=>({ok:false,error:'Fallo ficticio'});
   assert.equal((await context[fn](db,'TENANT-FICTICIO',{email:'prueba@example.invalid',url})).ok,false);
  }
  check(samples[1].html,samples[0].html,file+': transporte');
  samples.forEach(s=>delete s.html);assert.deepEqual(samples[0],samples[1]);
  transports.push({file,estado:'PASÓ',destinatario:'prueba@example.invalid',negativo:'fallo de transporte preservado'});
 }
 result.transportes=transports;
 if(process.env.CORREO_RECEIPT) {
  assert.notEqual(path.basename(process.env.CORREO_RECEIPT),'recibo-despues.json','conservar el original: elige otro nombre');
  const original=path.join(path.dirname(process.env.CORREO_RECEIPT),'recibo-despues.json');
  if(fs.existsSync(original)) result.originalConservado={path:original,sha256:digest(fs.readFileSync(original))};
  const serialized=JSON.stringify(result,null,2);
  assert.ok(!/[\uFFFD\u00C3\u00C2]/u.test(serialized),'sin mojibake ni caracteres de reemplazo');
  fs.writeFileSync(process.env.CORREO_RECEIPT,serialized,'utf8');
  assert.equal(fs.readFileSync(process.env.CORREO_RECEIPT,'utf8'),serialized,'roundtrip UTF-8');
 }
 console.log(JSON.stringify({modo:result.modo,archivos:result.files.length,accionesAzules:links,renders:receipts.length,transportes:transports.length,mutantes:mutants.length,contraste:result.contraste,negativo:result.negativo}));
}
transportChecks().catch(err=>{console.error(err);process.exitCode=1;});
