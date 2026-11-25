// Captura temporal del código base; restaura solo los tres archivos propios.
const fs=require('fs'),p=require('path'),cp=require('child_process');
const files=['components/FclCalculator.tsx','components/TarifasTabs.tsx','components/CalculadoraForm.tsx'];
const backup=files.map(f=>fs.readFileSync(f));
const out=p.join(process.env.LOCALAPPDATA,'DTD-rebrand-evidencia','0687-tarifas','respaldo');fs.mkdirSync(out,{recursive:true});
files.forEach((f,i)=>fs.writeFileSync(p.join(out,p.basename(f)),backup[i]));
try{
 files.forEach(f=>fs.writeFileSync(f,cp.execFileSync('git',['show','62787ff61:'+f])));
 cp.execFileSync(process.execPath,[p.join(__dirname,'observar.cjs')],{stdio:'inherit',env:{...process.env,EVIDENCIA_ETAPA:'antes'}});
}finally{files.forEach((f,i)=>fs.writeFileSync(f,backup[i]));}
