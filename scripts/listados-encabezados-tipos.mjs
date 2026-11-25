import ts from 'typescript';
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = join(root, 'scripts/fixtures/listados-encabezados.tsx');
const project = join(root, 'tsconfig.json');
const output = mkdtempSync(join(tmpdir(), 'listados-tipos-'));
const config = ts.readConfigFile(project, ts.sys.readFile);
if (config.error) throw Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
// Opciones reales del proyecto; raíces focales y declaraciones Next existentes.
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
const options = { ...parsed.options, incremental: false, noEmit: true };
const require = createRequire(import.meta.url);
const generatedDeclarations = join(root, 'next-env.d.ts');
const declarationRoots = existsSync(generatedDeclarations)
  ? [generatedDeclarations]
  : [require.resolve('next/index.d.ts'), require.resolve('next/image-types/global.d.ts')];
const roots = [...declarationRoots, fixture];
const program = ts.createProgram(roots, options);
const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
const normalized = diagnostics.map(d => {
  const position = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : null;
  return {
    file: d.file?.fileName,
    line: position ? position.line + 1 : null,
    column: position ? position.character + 1 : null,
    code: d.code,
    category: ts.DiagnosticCategory[d.category],
    message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
  };
});
const report = {
  head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  typescript: ts.version,
  roots,
  project,
  declarationMode: existsSync(generatedDeclarations) ? 'next-env del hijo' : 'declaraciones reales Next instaladas; next-env ausente en el hijo',
  fixtureSha256: createHash('sha256').update(readFileSync(fixture)).digest('hex'),
  projectSha256: createHash('sha256').update(readFileSync(project)).digest('hex'),
  sourceFileCount: program.getSourceFiles().length,
  diagnostics: normalized,
};
writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2));
for (const d of normalized) console.log(`${d.file ?? project}:${d.line ?? 0}:${d.column ?? 0} TS${d.code} ${d.message}`);
console.log(`REPORT ${join(output, 'report.json')}`);
console.log(`DIAGNOSTICS ${diagnostics.length}`);
process.exitCode = diagnostics.some(d => d.category === ts.DiagnosticCategory.Error) ? 1 : 0;
