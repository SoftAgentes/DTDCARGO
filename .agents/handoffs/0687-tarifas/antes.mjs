// Captura temporal del código base; restaura solo los tres archivos propios.
import fs from 'node:fs';
import p from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here=p.dirname(fileURLToPath(import.meta.url));
const files=['components/FclCalculator.tsx','components/TarifasTabs.tsx','components/CalculadoraForm.tsx'];
const backup=files.map(f=>fs.readFileSync(f));
const out=p.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia','0687-tarifas','respaldo');fs.mkdirSync(out,{recursive:true});
files.forEach((f,i)=>fs.writeFileSync(p.join(out,p.basename(f)),backup[i]));
try{
 files.forEach(f=>fs.writeFileSync(f,cp.execFileSync('git',['show','62787ff61:'+f])));
 cp.execFileSync(process.execPath,[p.join(here,'observar.mjs')],{stdio:'inherit',env:{...process.env,EVIDENCIA_ETAPA:'antes'}});
}finally{files.forEach((f,i)=>fs.writeFileSync(f,backup[i]));}
