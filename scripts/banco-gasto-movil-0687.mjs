// Banco estático sin Next, red, sesión ni persistencia. Artefacto fuera de Git.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const carpeta = fs.readdirSync("node_modules/.pnpm").find(name => /^esbuild@/.test(name));
const { build } = require(path.resolve("node_modules/.pnpm", carpeta, "node_modules/esbuild"));
const out = path.join(process.env.LOCALAPPDATA, "DTD-rebrand-evidencia/0687-entrada-gasto-movil");
fs.mkdirSync(out,{ recursive:true });
const sha = execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
const result = await build({ stdin:{resolveDir:process.cwd(),sourcefile:"banco.tsx",loader:"tsx",contents:`
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {CampoNumeroGasto} from './app/m/erp/_components/CampoNumeroGasto';
import {extraerNumerosGasto,gastoNumerosValidos} from './app/m/erp/entrada-gasto';
import {validateExpenseInput} from './lib/studio/expense-types';
function Banco(){
 const [amount,setAmount]=useState(''); const [rate,setRate]=useState('36.50000001');
 const [currency,setCurrency]=useState('VES'); const [captura,setCaptura]=useState(null);
 return <main><h1>Banco estático de gasto móvil</h1><p>Sin servicios; acciones en memoria. SHA ${sha}</p>
 <form id="anterior"><label htmlFor="nativo">Control anterior type=number</label><input id="nativo" type="number" step="0.01" name="amount" inputMode="decimal"/></form>
 <form id="nuevo" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const numeros=extraerNumerosGasto(fd);const validador=validateExpenseInput({...numeros,currency,category:'taxi',method:'cash'});const registro={sha:'${sha}',amount,rate,fields:Object.fromEntries(fd),numeros,validador,anterior:Object.fromEntries(new FormData(document.getElementById('anterior')))};window.capturas??=[];window.capturas.push(registro);setCaptura(registro);}}>
 <label htmlFor="monto">Monto real</label><CampoNumeroGasto id="monto" name="amount" value={amount} onChange={setAmount}/>
 <label htmlFor="moneda">Moneda</label><select id="moneda" name="currency" value={currency} onChange={e=>setCurrency(e.target.value)}>{['USD','VES','CNY'].map(c=><option key={c}>{c}</option>)}</select>
 {currency!=='USD'&&<><label htmlFor="tasa">Tasa real</label><CampoNumeroGasto id="tasa" name="fx_rate" value={rate} onChange={setRate}/></>}
 <button disabled={!gastoNumerosValidos(amount,currency,rate)}>Capturar en memoria</button></form>
 <pre id="resultado">{JSON.stringify(captura,null,2)}</pre></main>;
} createRoot(document.getElementById('root')).render(<Banco/>);
`}, bundle:true,write:false,platform:"browser",format:"iife",jsx:"automatic",alias:{"@":process.cwd()},define:{"process.env.NODE_ENV":'"production"'}, plugins:[{name:"navegacion-sin-servicios", setup(b){b.onResolve({filter:/^next\/navigation$/},()=>({path:"next/navigation",namespace:"doble"}));b.onLoad({filter:/.*/,namespace:"doble"},()=>({contents:"export const useSearchParams=()=>new URLSearchParams();"}));}}] });
fs.writeFileSync(path.join(out,"banco.html"),`<!doctype html><html lang="es-VE"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Banco gasto móvil 0687</title><div id="root"></div><script>${result.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></html>`,"utf8");
console.log(path.join(out,"banco.html"));
