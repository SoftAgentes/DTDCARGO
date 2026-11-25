// SDD-0687: inventario por sitio AST, sin numeros de linea ni balance global.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from 'typescript';
import { pathToFileURL } from 'node:url';

export const ROOTS = ['app', 'components', 'lib'];
export function fuentes(root, dir = '', files = []) {
  for (const item of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, item.name);
    if (item.isDirectory()) fuentes(root, rel, files);
    else if (/\.[cm]?[jt]sx?$/.test(item.name)) files.push(rel);
  }
  return files.sort();
}
function firma(node, source) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.JSX, node.getText(source));
  const tokens = [];
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) tokens.push([scanner.getToken(), scanner.getTokenText()]);
  return crypto.createHash('sha256').update(JSON.stringify(tokens)).digest('hex').slice(0, 24);
}
function member(expression) {
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  if (ts.isElementAccessExpression(expression) && ts.isStringLiteral(expression.argumentExpression)) return expression.argumentExpression.text;
  return '';
}
export function analizar(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const aliasNames = new Set();
  function collect(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && (ts.isIdentifier(node.initializer) || member(node.initializer) === 'NumberFormat')) aliasNames.add(node.name.text);
    ts.forEachChild(node, collect);
  }
  collect(source);
  // Binder de TypeScript sobre este unico SourceFile en memoria: no carga libs,
  // imports ni archivos del producto. Resuelve parametros, bloques y hoisting.
  // Solo se crea si un locale/alias necesita resolver un identificador.
  let checker;
  function binding(identifier) {
    if (!checker) {
      const options = { noLib: true, noResolve: true, types: [], allowJs: true, target: ts.ScriptTarget.Latest };
      const host = ts.createCompilerHost(options);
      host.getSourceFile = name => name.replaceAll('\\', '/').endsWith(file) ? source : undefined;
      host.fileExists = name => name.replaceAll('\\', '/').endsWith(file);
      host.readFile = () => undefined;
      checker = ts.createProgram([file], options, host).getTypeChecker();
    }
    const declarations = checker.getSymbolAtLocation(identifier)?.declarations ?? [];
    if (declarations.length !== 1) return null;
    const declaration = declarations[0];
    // Parametros (incluso con default), imports y bindings mutables son dinamicos.
    if (!ts.isVariableDeclaration(declaration) || !ts.isIdentifier(declaration.name) || !declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const)) return null;
    return declaration;
  }
  function numberFormat(expression, seen = new Set()) {
    if ((ts.isPropertyAccessExpression(expression) || ts.isElementAccessExpression(expression)) && member(expression) === 'NumberFormat') return ['Intl', 'globalThis.Intl'].includes(expression.expression.getText(source));
    if (ts.isIdentifier(expression) && aliasNames.has(expression.text)) {
      const declaration = binding(expression);
      if (declaration && !seen.has(declaration)) return numberFormat(declaration.initializer, new Set([...seen, declaration]));
    }
    return false;
  }
  function locales(node, seen = new Set()) {
    if (!node) return ['implicito'];
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isIdentifier(node)) {
      const declaration = binding(node);
      if (declaration && !seen.has(declaration)) return locales(declaration.initializer, new Set([...seen, declaration]));
    }
    if (ts.isConditionalExpression(node)) return [...locales(node.whenTrue, seen), ...locales(node.whenFalse, seen)];
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(n => locales(n, seen));
    return ['dinamico'];
  }
  const sites = [];
  function visit(node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const intl = numberFormat(node.expression);
      const method = intl ? 'NumberFormat' : member(node.expression);
      if (method === 'toLocaleString' || intl || method === 'toFixed') {
        const locale = method === 'toFixed' ? [] : locales(node.arguments?.[0]);
        if (method === 'toFixed' || locale.includes('en-US') || locale.includes('dinamico')) {
          let owner = '<modulo>';
          for (let p = node.parent; p; p = p.parent) {
            if ((ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p) || ts.isVariableDeclaration(p)) && p.name) { owner = p.name.getText(source); break; }
          }
          const receiver = ts.isPropertyAccessExpression(node.expression) ? node.expression.expression : null;
          const date = receiver && ts.isNewExpression(receiver) && receiver.expression.getText(source) === 'Date';
          sites.push({ file, owner, method, locale: [...new Set(locale)].sort(), signature: firma(node, source), expression: node.getText(source).replace(/\s+/g, ' '), automatic: /(?:^|\/)(__tests__|__mocks__|fixtures)(?:\/|$)|\.(?:test|spec)\./.test(file) ? 'prueba' : date ? 'fecha' : method === 'toFixed' ? 'toFixed-revisar' : 'revisar' });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return sites;
}
export function inventario(root) {
  return ROOTS.flatMap(dir => fuentes(root, dir)).flatMap(file => analizar(file, fs.readFileSync(path.join(root, file), 'utf8')));
}
export const key = site => [site.file, site.owner, site.method, site.signature].join('|');
export function diferencias(actual, frozen) {
  const counts = new Map();
  for (const site of actual.filter(s => s.automatic === 'revisar')) counts.set(key(site), (counts.get(key(site)) ?? 0) + 1);
  const expected = new Map(frozen.map(s => [key(s), s.count]));
  return {
    nuevos: [...counts].filter(([id, n]) => n > (expected.get(id) ?? 0)).map(([id, count]) => ({ id, count })),
    retirados: [...expected].filter(([id, n]) => n > (counts.get(id) ?? 0)).map(([id, count]) => ({ id, count })),
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) console.log(JSON.stringify(inventario(process.cwd()), null, 2));
