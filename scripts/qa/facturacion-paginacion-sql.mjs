// Ejecutar SOLO con relevo F17. Un PostgreSQL nuevo, nunca una base existente.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { contrastarFacturacion } from './facturacion-paginacion-contraste.mjs';
const root = process.cwd();
const task = 'task_f63dd934dd99';
const output = path.resolve(process.argv[2] ?? path.join(process.env.LOCALAPPDATA ?? '.', 'DTD-rebrand-evidencia', task, 'sql'));
const name = `dtd_f18_${createHash('sha256').update(root).digest('hex').slice(0, 8)}_${process.pid}`;
const docker = (args, options = {}) => spawnSync('docker', args, { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...options });
const receipt = { task, container: name, mode: 'PostgreSQL nuevo sin red ni puertos', appliedToExistingDatabase: false };
const files = ['supabase/migrations/0573_facturacion_pagina_y_conteos.sql', 'supabase/tests/0573_facturacion_pagina_y_conteos.test.sql',
  'scripts/qa/facturacion-paginacion-contraste.mjs', 'lib/studio/invoice-queries.ts', 'lib/studio/invoice-list-page.ts',
  'lib/studio/export/comercial-csv.ts', 'app/api/studio/comercial/export/route.ts'];
receipt.sourceHead = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true }).stdout.trim();
receipt.node = process.version;
fs.mkdirSync(output, { recursive: true });
let created = false;
try {
  if (!files.every(file => fs.existsSync(file))) throw new Error('Ejecuta el runner desde la raíz del worktree que contiene la migración y el contrato.');
  const image = docker(['image', 'inspect', 'postgres:17', '--format', '{{.Id}}']);
  if (image.status !== 0) throw new Error('postgres:17 no está disponible; no se descarga ninguna imagen.');
  receipt.image = image.stdout.trim();
  if (docker(['container', 'inspect', name]).status === 0) throw new Error('Nombre ocupado: no se toca el contenedor existente.');
  const up = docker(['run', '--rm', '-d', '--name', name, '--network', 'none', '--label', `dtd.task=${task}`,
    '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', '-v', `${path.join(root, 'supabase')}:/sb:ro`, 'postgres:17']);
  if (up.status !== 0) {
    created = docker(['container', 'inspect', name, '--format', '{{index .Config.Labels "dtd.task"}}']).stdout?.trim() === task;
    throw new Error(up.stderr || 'No arrancó el PostgreSQL nuevo.');
  }
  created = true;
  receipt.id = up.stdout.trim();
  let ready = false;
  for (let n = 0; n < 60; n++) {
    const probe = docker(['exec', name, 'psql', '-h', '127.0.0.1', '-U', 'postgres', '-Atc', 'select 1']);
    if (probe.status === 0 && probe.stdout.trim() === '1') { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error('El PostgreSQL nuevo no aceptó consultas.');
  receipt.postgres = docker(['exec', name, 'psql', '-U', 'postgres', '-Atc', 'select version()']).stdout.trim();
  const result = docker(['exec', name, 'psql', '-X', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'F18_PERSIST_FIXTURE=1', '-f', '/sb/tests/0573_facturacion_pagina_y_conteos.test.sql']);
  fs.writeFileSync(path.join(output, 'psql.log'), result.stdout + result.stderr);
  receipt.exit = result.status;
  if (result.status !== 0) throw new Error('El contrato SQL falló; consulta psql.log.');
  const psql = input => {
    const query = docker(['exec', '-i', name, 'psql', '-X', '-q', '-A', '-t', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input });
    if (query.status !== 0) { fs.appendFileSync(path.join(output, 'contraste-error.log'), query.stdout + query.stderr); throw new Error('Falló el contraste CSV; consulta contraste-error.log.'); }
    return query.stdout;
  };
  receipt.contrast = await contrastarFacturacion({ output,
    runRoot: text => psql(text),
    runAsUser: query => {
      const text = psql(`begin; set local role authenticated;
        select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000002',true);
        select set_config('test.tenant','aaaaaaaa-0000-4000-8000-000000000001',true);
        ${query}; rollback;`);
      const json = text.split(/\r?\n/).find(line => line.startsWith('[') || line.startsWith('{'));
      if (!json) throw new Error('El transporte local no devolvió JSON.');
      return JSON.parse(json);
    },
  });
  receipt.passed = true;
} catch (error) {
  receipt.passed = false;
  receipt.error = String(error);
  process.exitCode = 1;
} finally {
  if (created) {
    receipt.cleanupExit = docker(['rm', '-f', name]).status;
    receipt.containerAbsent = docker(['container', 'inspect', name]).status !== 0;
    if (receipt.cleanupExit !== 0 || !receipt.containerAbsent) process.exitCode = 1;
  }
  receipt.sha256 = Object.fromEntries(files.map(file => [file, fs.existsSync(file) ? createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null]));
  fs.writeFileSync(path.join(output, 'recibo.json'), JSON.stringify(receipt, null, 2));
}
console.log(JSON.stringify(receipt, null, 2));
