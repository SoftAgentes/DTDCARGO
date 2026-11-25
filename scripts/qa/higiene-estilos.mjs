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
export function analizar(file, source, { tokens = false } = {}) {
  const sites = [];
  function add(prop, raw, context) {
    raw = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' ');
    const family = familia(prop);
    if (!family) return;
    // Solo listas explícitas de longitudes, porcentajes y cero. calc/var quedan fuera.
    const token = tokens && /^var\(--r-[a-z]+\)$/.test(raw);
    if (!token && !raw.trim().split(/[\s/]+/).every(v => /^-?(?:\d*\.)?\d+(?:px|rem|em|%|vh|vw|vmin|vmax|ch|ex)?$/.test(v))) return;
    const classification = token ? 'token' : raw.split(/[\s/]+/).every(v => parseFloat(v) === 0) ? 'cero' : raw.includes('%') ? 'porcentaje' : family === 'geometria' ? 'geometria funcional por revisar' : 'pendiente de adopcion';
    sites.push({ file, context, family, prop, raw, classification, signature: hash(context + '|' + prop + '|' + raw) });
  }
  if (file.endsWith('.css')) {
    css.parse(source, { from: file }).walkDecls(d => {
      const parents = []; for (let p = d.parent; p; p = p.parent) parents.push((p.selector || `${p.name || ''} ${p.params || ''}`).replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' '));
      add(d.prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), d.value, parents.join('|'));
    });
  } else {
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    // Binder local sin libs/imports: resuelve const por símbolo, incluido shadowing.
    const options = { noLib: true, noResolve: true, types: [], target: ts.ScriptTarget.Latest };
    const host = ts.createCompilerHost(options);
    host.getSourceFile = name => name === file ? ast : undefined;
    host.fileExists = name => name === file;
    host.readFile = () => undefined;
    const checker = ts.createProgram([file], options, host).getTypeChecker();
    const unwrap = n => {
      while (n && (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isNonNullExpression(n))) n = n.expression;
      return n;
    };
    function binding(n) {
      const ds = checker.getSymbolAtLocation(n)?.declarations ?? [];
      return ds.length === 1 && ts.isVariableDeclaration(ds[0]) && ds[0].parent.flags & ts.NodeFlags.Const ? ds[0].initializer : undefined;
    }
    function object(n, seen = new Set()) {
      n = unwrap(n); if (!n || seen.has(n)) return;
      seen.add(n);
      if (ts.isIdentifier(n)) return object(binding(n), seen);
      if (ts.isObjectLiteralExpression(n)) return n;
      if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
        const parent = object(n.expression, seen);
        const key = ts.isPropertyAccessExpression(n) ? n.name.text : n.argumentExpression?.text;
        const property = parent?.properties.find(p => ts.isPropertyAssignment(p) && propertyName(p.name) === key);
        return property && object(property.initializer, seen);
      }
    }
    function propertyName(n) { return ts.isIdentifier(n) || ts.isStringLiteralLike(n) ? n.text : undefined; }
    function context(n) {
      const functions = [], tags = [];
      for (let p = n.parent; p; p = p.parent) {
        if (ts.isClassDeclaration(p) || ts.isClassExpression(p)) functions.unshift(p.name?.text || '<clase>');
        if (ts.isFunctionLike(p)) {
          let owner = p;
          while (owner.parent && !ts.isVariableDeclaration(owner) && !ts.isPropertyAssignment(owner) && !ts.isFunctionDeclaration(owner) && !ts.isFunctionLike(owner.parent)) owner = owner.parent;
          functions.unshift(p.name?.getText(ast) || owner.name?.getText(ast) || '<callback>');
        }
        if (ts.isJsxElement(p)) tags.unshift(p.openingElement.tagName.getText(ast));
        if (ts.isJsxSelfClosingElement(p)) tags.unshift(p.tagName.getText(ast));
      }
      // Solo identidad del contenedor real: no copy, atributos ni estilos vecinos.
      return functions.join('/') + '|jsx:' + tags.join('/');
    }
    function style(n, container, seen = new Set()) {
      n = unwrap(n); if (!n || seen.has(n)) return;
      seen = new Set([...seen, n]);
      if (ts.isConditionalExpression(n)) { style(n.whenTrue, container, seen); style(n.whenFalse, container, seen); return; }
      const obj = object(n); if (!obj) return;
      if (seen.has(obj) && obj !== n) return;
      for (const p of obj.properties) {
        if (ts.isSpreadAssignment(p)) { style(p.expression, container, new Set([...seen, obj])); continue; }
        if (!ts.isPropertyAssignment(p)) continue;
        const prop = propertyName(p.name), v = unwrap(p.initializer);
        const literal = x => ts.isNumericLiteral(x) || ts.isStringLiteralLike(x) ? x.text : ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(x.operand) ? '-' + x.operand.text : null;
        for (const x of ts.isConditionalExpression(v) ? [v.whenTrue, v.whenFalse] : [v]) {
          const raw = literal(unwrap(x)); if (raw !== null) add(prop, raw.trim(), container);
        }
      }
    }
    function visit(n) {
      if (ts.isJsxAttribute(n) && n.name.getText(ast) === 'style' && n.initializer && ts.isJsxExpression(n.initializer)) style(n.initializer.expression, context(n));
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
