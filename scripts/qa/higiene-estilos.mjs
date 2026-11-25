// SDD-0688 F9. Patrón de inventario/firma y altas de formato-salida-inventario.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const css = require(require.resolve('postcss', { paths: [path.dirname(require.resolve('next/package.json'))] }));
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 24);
export function familia(p) {
  if (/^border.*Radius$/.test(p)) return 'radio';
  if (/^(padding|margin)(Top|Right|Bottom|Left|Inline|Block|InlineStart|InlineEnd|BlockStart|BlockEnd)?$/.test(p) || /^(gap|rowGap|columnGap)$/.test(p)) return 'espacio';
  if (p === 'fontSize') return 'texto';
  if (/^(min|max)?(Width|Height)$/.test(p) || /^(width|height|inlineSize|blockSize|minInlineSize|maxInlineSize|minBlockSize|maxBlockSize)$/.test(p)) return 'geometria';
}
export function analizar(file, source) {
  const sites = [];
  function add(prop, raw, context) {
    const family = familia(prop);
    if (!family || !/^-?\d/.test(raw.trim())) return;
    // Solo listas explícitas de longitudes, porcentajes y cero. calc/var quedan fuera.
    if (!raw.trim().split(/[\s/]+/).every(v => /^-?(?:\d*\.)?\d+(?:px|rem|em|%|vh|vw|vmin|vmax|ch|ex)?$/.test(v))) return;
    const classification = raw.split(/[\s/]+/).every(v => parseFloat(v) === 0) ? 'cero' : raw.includes('%') ? 'porcentaje' : family === 'geometria' ? 'geometria funcional por revisar' : 'pendiente de adopcion';
    sites.push({ file, family, prop, raw, classification, signature: hash(context + '|' + prop + '|' + raw) });
  }
  if (file.endsWith('.css')) {
    css.parse(source, { from: file }).walkDecls(d => {
      const parents = []; for (let p = d.parent; p; p = p.parent) parents.push(p.selector || `${p.name || ''} ${p.params || ''}`);
      add(d.prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), d.value, parents.join('|'));
    });
  } else {
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const printer = ts.createPrinter({ removeComments: true });
    function visit(n) {
      if (ts.isPropertyAssignment(n)) {
        const v = n.initializer;
        const raw = ts.isNumericLiteral(v) || ts.isStringLiteralLike(v) ? v.text : ts.isPrefixUnaryExpression(v) && ts.isNumericLiteral(v.operand) ? v.getText(ast) : null;
        if (raw !== null) {
          let owner = n.parent; while (owner.parent && !ts.isFunctionLike(owner) && !ts.isVariableDeclaration(owner) && !ts.isJsxAttribute(owner)) owner = owner.parent;
          // Firma del objeto completo impresa por AST: sin líneas/comentarios.
          add(n.name.getText(ast).replace(/^['"]|['"]$/g, ''), raw, printer.printNode(ts.EmitHint.Unspecified, n.parent, ast) + '|' + (owner.name?.getText(ast) || ''));
        }
      }
      ts.forEachChild(n, visit);
    }
    visit(ast);
  }
  const grouped = new Map();
  for (const site of sites) { const k = site.signature; if (grouped.has(k)) grouped.get(k).count++; else grouped.set(k, { ...site, count: 1 }); }
  return [...grouped.values()];
}
export function inventario(root) {
  return execFileSync('git', ['ls-files', '--', 'app/studio'], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(f => /\.(tsx|css)$/.test(f) && !/(\/__tests__\/|\.(test|spec|stories)\.tsx$|\/fixtures\/)/.test(f)).flatMap(f => analizar(f, fs.readFileSync(path.join(root, f), 'utf8')));
}
export function introducciones(actual, base) {
  const frozen = new Map(base.map(s => [s.file + '|' + s.signature, s.count]));
  return actual.filter(s => s.count > (frozen.get(s.file + '|' + s.signature) || 0));
}
