// Control semántico focal de Embarques: incluye la prueba, no solo su componente.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(join(root,'package.json'));
const ts=require('typescript');
const declared=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).devDependencies.typescript;
if(ts.version!==declared)throw Error(`TypeScript incompatible: ${ts.version}; se requiere ${declared}. Usa dependencias compatibles sin alterar el proveedor compartido.`);
const testRoots=[
 'app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.grupos-semantica.test.tsx',
 ...(process.argv.includes('--resumen')?[
 'app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.cajas-monto.test.tsx',
 'app/studio/(app)/embarques/_components/__tests__/EmbarquesClient.peso.test.tsx',
 ]:[]),
];
const sourceFiles=['app/studio/(app)/embarques/_components/EmbarquesClient.tsx',...testRoots];
const config=ts.readConfigFile(join(root,'tsconfig.json'),ts.sys.readFile);
if(config.error)throw Error(ts.flattenDiagnosticMessageText(config.error.messageText,' '));
const parsed=ts.parseJsonConfigFileContent(config.config,ts.sys,root);
const options={...parsed.options,noEmit:true,incremental:false};
const roots=[...testRoots.map(f=>join(root,f)),join(root,'vitest.setup.ts'),
 require.resolve('next/types/global.d.ts'),require.resolve('next/image-types/global.d.ts')];
const started=Date.now();
const program=ts.createProgram(roots,options);
const included=sourceFiles.map(file=>({file,included:Boolean(program.getSourceFile(join(root,file)))}));
if(included.some(row=>!row.included))throw Error('El programa omitió una raíz focal; no se acredita el control.');
// Sin filtrar por ruta: también se conservan diagnósticos de dependencias importadas.
const diagnostics=[...parsed.errors,...ts.getPreEmitDiagnostics(program)];
const exit=diagnostics.length?1:0;
const output=mkdtempSync(join(tmpdir(),'embarques-grupos-typecheck-'));
const report={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
 testRoots,hashes:Object.fromEntries(sourceFiles.map(file=>[file,createHash('sha256').update(readFileSync(join(root,file))).digest('hex')])),
 typescript:ts.version,compiler:require.resolve('typescript'),roots,included,
 strict:options.strict,skipLibCheck:options.skipLibCheck,noEmit:true,incremental:false,
 filesResolved:program.getSourceFiles().length,durationMs:Date.now()-started,exit,
 diagnostics:diagnostics.map(d=>({file:d.file?d.file.fileName:null,
 line:d.file&&d.start!=null?d.file.getLineAndCharacterOfPosition(d.start).line+1:null,
 code:d.code,message:ts.flattenDiagnosticMessageText(d.messageText,' ')}))};
writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2));
if(diagnostics.length)console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCurrentDirectory:()=>root,getCanonicalFileName:f=>f,getNewLine:()=>String.fromCharCode(10)}));
console.log(`TypeScript ${ts.version}: ${diagnostics.length} diagnósticos; ${report.filesResolved} archivos; ${testRoots.length} pruebas y componente incluidos; exit ${exit}`);
console.log('REPORT '+join(output,'report.json'));
process.exitCode=exit;
