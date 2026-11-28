const fs=require('fs'),p=require('path'),M=require('module'),r=M.createRequire(p.join(process.cwd(),'package.json'));r('tsx/cjs');
const React=r('react'),{buildStatementLedger}=r('./lib/portal/statement-ledger.ts');
(async()=>{const pdf=await import(require('node:url').pathToFileURL(r.resolve('@react-pdf/renderer')).href),prior=M._load;
M._load=function(id,...args){return id==='@react-pdf/renderer'?pdf:prior.call(this,id,...args)};
const {FacturaDocument}=r('./lib/studio/pdf/factura-pdf.tsx'),{EstadoDeCuentaDocument}=r('./lib/studio/pdf/estado-de-cuenta-pdf.tsx');
const row={id:'demo',code:'F-DEMO',total:1234.5,paid:250.25,status:'emitida',currency:'USD',issuedAt:'2026-01-15',dueDate:'2026-01-30',shipmentCode:null};
const invoice={...row,clientName:'Cliente ficticio',clientMarkbox:'DTD-DEMO',fxRate:null,ivaRate:0,base:1234.5,ivaAmount:0,lines:[{desc:'Servicio ficticio',qty:1,unitPrice:1234.5}],notes:'Muestra sintética.'};
const emisor={tradeName:'Emisor ficticio',legalName:'',rif:'',email:'',phone:'',website:'',cuentas:[]};
const input=rows=>({clientName:invoice.clientName,markbox:'DTD-DEMO',ledger:buildStatementLedger(rows),emitidoEl:'2026-02-15'});
const casos=[['factura-pendiente',FacturaDocument,{invoice}],['factura-cero',FacturaDocument,{invoice:{...invoice,paid:1234.5}}],['factura-multipagina',FacturaDocument,{invoice:{...invoice,lines:Array.from({length:85},(_,i)=>({desc:'Servicio ficticio '+i,qty:1,unitPrice:1234.5}))}}],['estado-cero',EstadoDeCuentaDocument,{input:input([{...row,paid:1234.5}])}],['estado-notas',EstadoDeCuentaDocument,{input:input([{...row,paid:2500.25},{...row,id:'a',code:'F-ANULADA-USD',status:'anulada',paid:1234.5},{...row,id:'b',code:'F-ANULADA-VES',status:'anulada',paid:2500.25,currency:'VES'}])}],['estado-multipagina',EstadoDeCuentaDocument,{input:input(Array.from({length:85},(_,i)=>({...row,id:'d'+i,code:'F-DEMO-'+i})))}]];
// Casos directos del consumidor: cero también conserva el prefijo de abono.
for(const currency of ['USD','VES']) for(const amount of [250.25,0]) {
const ledger={...buildStatementLedger([{...row,currency,paid:250.25}]),currency,totalCargo:1234.5,totalAbono:amount,balance:-12.5,
moves:[{kind:'cargo',date:'2026-01-15',concept:'Cargo de control',reference:'CONTROL',amount:1234.5,balance:1234.5},
{kind:'abono',date:'2026-01-30',concept:'Abono de control',reference:'CONTROL',amount,balance:-12.5}]};
casos.push([`contrato-${currency}-${amount}`,EstadoDeCuentaDocument,{input:{...input([]),ledger}}]);
}
const out=p.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
for(const [name,Component,props] of casos){const bytes=await pdf.renderToBuffer(React.createElement(Component,{...props,emisor}));fs.writeFileSync(p.join(out,name+'.pdf'),bytes);console.log(name,bytes.length);}
})().catch(e=>{console.error(e);process.exitCode=1});
