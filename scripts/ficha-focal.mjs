/** Captura exit nativo de Node; stderr no se convierte en exit de PowerShell. */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const out=path.resolve(".harness/progress/task_141fa7fa949d");fs.mkdirSync(out,{recursive:true});
const log=fs.openSync(path.join(out,"vitest.log"),"w");
const args=["node_modules/vitest/vitest.mjs","run","Ficha.test.tsx","ficha-consumidores.test.tsx","shipment-data-panel-cifras.test.tsx","shipment-form-states.test.tsx","tracking-permiso-efectivo.test.tsx","datos-reservados-actions.test.tsx","component-registry.test.ts","policy-registry.test.mjs","--maxWorkers=1","--pool=threads","--reporter=verbose"];
const run=spawnSync(process.execPath,args,{stdio:["ignore",log,log]});fs.closeSync(log);
const receipt={node:process.version,command:[process.execPath,...args],exit:run.status,signal:run.signal,error:run.error?.message??null};
fs.writeFileSync(path.join(out,"vitest-exit.json"),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));process.exitCode=run.status??1;
