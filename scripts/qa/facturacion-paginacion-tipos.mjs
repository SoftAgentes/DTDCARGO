// Opciones canónicas, raíces focales, sin emitir ni modificar cache de Next.
import ts from 'typescript';
import fs from 'node:fs';
const configFile = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
if (configFile.error) throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'));
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, process.cwd());
// Next genera next-env durante build; en un hijo sin build se usan sus mismos
// tipos instalados. No se fabrica ni copia un next-env de otro worktree.
const nextRoots = fs.existsSync('next-env.d.ts') ? ['next-env.d.ts']
  : ['node_modules/next/index.d.ts', 'node_modules/next/image-types/global.d.ts'];
const roots = [...nextRoots, 'vitest.setup.ts',
  'lib/studio/invoice-list-page.ts', 'lib/studio/invoice-queries.ts', 'lib/studio/fixtures/invoice-page-synthetic.ts',
  'lib/studio/__tests__/invoice-list-page.test.ts', 'app/studio/(app)/facturacion/page.tsx',
  'app/studio/(app)/facturacion/_components/FacturacionClient.tsx',
  'app/studio/(app)/facturacion/_components/FacturacionClient.paginacion.test.tsx',
  'app/studio/(app)/facturacion/_components/FacturacionClient.intencion.test.tsx',
  'scripts/qa/facturacion-intencion.vitest.config.mts',
  'app/api/studio/comercial/export/route.ts', 'app/api/studio/comercial/export/route.paginacion.test.ts',
  'lib/studio/export/comercial-csv.ts', 'lib/studio/export/__tests__/comercial-csv.test.ts'];
const program = ts.createProgram(roots, { ...parsed.options, incremental: false, noEmit: true });
const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
console.log(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
  getCurrentDirectory: () => process.cwd(), getCanonicalFileName: f => f, getNewLine: () => '\n',
}));
console.log(JSON.stringify({ typescript: ts.version, roots, diagnostics: diagnostics.length, files: program.getSourceFiles().length, emitted: false }));
process.exitCode = diagnostics.length ? 1 : 0;
