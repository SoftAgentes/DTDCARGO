/* SDD-0686: render offline; ninguna importación de servicios ni apertura de URL. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const dep = name => require(require.resolve(name, {paths: [process.env.CORREO_TEST_DEPS || process.cwd()]}));
const ts = dep('typescript');
const {JSDOM} = dep('jsdom');
const base = '60d2a7a14925731f7df15b242b6d98fda4b8ceb1';
const files = execFileSync('git', ['grep','-il','<a .*#7f0f1a',base,'--','lib','app'], {encoding:'utf8'}).trim().split(/\r?\n/).map(x=>x.slice(base.length+1));
const additional = ['scripts/seed-mail-templates.ts','lib/studio/mail-signature-render.ts'];
function corrected(src, file) {
  src = src.replace(/<a\b[^>]*>/g, tag => tag.replace(/#7f0f1a/gi, '#1F4FA8'));
  if(file.endsWith('mail-health-notify.ts')) src=src.replace('color:#7F0F1A;font-weight:600','color:#0F1E3D;font-weight:600');
  if(file.endsWith('seed-mail-templates.ts')) src=src.replace(/color:#7F0F1A/g,'color:#0F1E3D');
  if(file.endsWith('mail-signature-render.ts')) src=src.replace('color:${MUTE};text-decoration:none;', 'color:#1F4FA8;text-decoration:underline;');
  return src;
}
for(const file of [...files,...additional]) {
 const before=execFileSync('git',['show',base+':'+file],{encoding:'utf8'});
 assert.equal(fs.readFileSync(file,'utf8'),corrected(before,file),file+': solo estilos autorizados; conserva lógica, adjuntos, parámetros y textos');
}
const url='https://example.invalid/prueba?id=ficticio&modo=local';
const esc=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const input = new Proxy({totalAmount:12.34,totalCtns:2,amount:12.34,discountUsd:5,paidAt:'2026-11-25',status:'confirmado',copy:{title:'Título ficticio',body:'Texto ficticio'},portalUrl:url,registerUrl:url,trackUrl:url,studioUrl:url,clientUrl:url,prospectWhatsapp:'584120000000',hasProof:true}, {get:(o,k)=>k in o?o[k]:'FICTICIO <&>'});
const receipts=[];
function render(file, name, args, old=false) {
 const src=old?execFileSync('git',['show',base+':'+file],{encoding:'utf8'}):fs.readFileSync(file,'utf8');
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
  const anchors=d=>[...d.querySelectorAll('a')];
  assert.deepEqual(anchors(doc).map(a=>a.getAttribute('href')),anchors(old).map(a=>a.getAttribute('href')),label+': destinos/cantidad');
  for(const a of anchors(doc)) assert.ok([a.style.color,a.style.backgroundColor].includes('rgb(31, 79, 168)'),label+': acción azul');
  return {label,enlaces:anchors(doc).map(a=>({texto:a.textContent,url:a.getAttribute('href')}))};
 } finally {dom.window.close();prev.window.close();}
}
for(const [file,name,args] of cases) receipts.push(check(render(file,name,args),render(file,name,args,true),file+':'+name));
function luminance(hex){const c=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
assert.ok(ratio('1F4FA8','FBFAF7')>=4.5);assert.ok(ratio('FFFFFF','1F4FA8')>=4.5);
assert.throws(()=>check('<a href="https://example.invalid" style="color:#7F0F1A">Prueba</a>','<a href="https://example.invalid" style="color:#7F0F1A">Prueba</a>','negativo'),/acción azul/);
const result={base,files:[...files,...additional],renders:receipts,contraste:{azulPapel:ratio('1F4FA8','FBFAF7'),blancoAzul:ratio('FFFFFF','1F4FA8')},negativo:'PASÓ: rechaza vino',limites:'Funciones de render extraídas; no transporte, DB, red, enlaces abiertos ni cliente real de correo. Integrador ejecuta verify.'};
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
 if(process.env.CORREO_RECEIPT) fs.writeFileSync(process.env.CORREO_RECEIPT,JSON.stringify(result,null,2));
 console.log(JSON.stringify({archivos:result.files.length,renders:receipts.length,transportes:transports.length,contraste:result.contraste,negativo:result.negativo}));
}
transportChecks().catch(err=>{console.error(err);process.exitCode=1;});
