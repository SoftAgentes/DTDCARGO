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
const clave = (file, signature) => file + '|' + signature;
export function familia(p) {
  if (/^border.*Radius$/.test(p)) return 'radio';
  if (/^(padding|margin)(Top|Right|Bottom|Left|Inline|Block|InlineStart|InlineEnd|BlockStart|BlockEnd)?$/.test(p) || /^(gap|rowGap|columnGap)$/.test(p)) return 'espacio';
  if (p === 'fontSize') return 'texto';
  if (/^(min|max)?(Width|Height)$/.test(p) || /^(width|height|inlineSize|blockSize|minInlineSize|maxInlineSize|minBlockSize|maxBlockSize)$/.test(p)) return 'geometria';
}
function visitarLiterales(file, source, tokens, observar) {
  const sites = [];
  function add(prop, raw, context, nodo, traza) {
    raw = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' ');
    const family = familia(prop);
    if (!family) return;
    // Solo listas explícitas de longitudes, porcentajes y cero. calc/var quedan fuera.
    const token = tokens && /^var\(--r-[a-z]+\)$/.test(raw);
    if (!token && !raw.trim().split(/[\s/]+/).every(v => /^-?(?:\d*\.)?\d+(?:px|rem|em|%|vh|vw|vmin|vmax|ch|ex)?$/.test(v))) return;
    const classification = token ? 'token' : raw.split(/[\s/]+/).every(v => parseFloat(v) === 0) ? 'cero' : raw.includes('%') ? 'porcentaje' : family === 'geometria' ? 'geometria funcional por revisar' : 'pendiente de adopcion';
    const site = { file, context, family, prop, raw, classification, signature: hash(context + '|' + prop + '|' + raw) };
    sites.push(site);
    observar?.(site, nodo, traza);
  }
  if (file.endsWith('.css')) {
    css.parse(source, { from: file }).walkDecls(d => {
      const parents = []; for (let p = d.parent; p; p = p.parent) parents.push((p.selector || `${p.name || ''} ${p.params || ''}`).replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' '));
      add(d.prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), d.value, parents.join('|'), d);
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
    function object(n, seen = new Set(), support = []) {
      n = unwrap(n); if (!n || seen.has(n)) return;
      seen.add(n);
      if (ts.isIdentifier(n)) { support.push(n); return object(binding(n), seen, support); }
      if (ts.isObjectLiteralExpression(n)) return n;
      if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
        support.push(n); const parent = object(n.expression, seen, support);
        const key = ts.isPropertyAccessExpression(n) ? n.name.text : n.argumentExpression?.text;
        const property = parent?.properties.find(p => ts.isPropertyAssignment(p) && propertyName(p.name) === key);
        return property && object(property.initializer, seen, support);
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
    function style(n, container, use, seen = new Set(), trace = []) {
      n = unwrap(n); if (!n || seen.has(n)) return;
      seen = new Set([...seen, n]);
      if (ts.isConditionalExpression(n)) { style(n.whenTrue, container, use, seen, [...trace, n.whenTrue]); style(n.whenFalse, container, use, seen, [...trace, n.whenFalse]); return; }
      const support = []; const obj = object(n, new Set(), support); if (!obj) return;
      if (seen.has(obj) && obj !== n) return;
      for (const p of obj.properties) {
        if (ts.isSpreadAssignment(p)) { style(p.expression, container, use, new Set([...seen, obj]), [...trace, ...support, p]); continue; }
        if (!ts.isPropertyAssignment(p)) continue;
        const prop = propertyName(p.name), v = unwrap(p.initializer);
        const literal = x => ts.isNumericLiteral(x) || ts.isStringLiteralLike(x) ? x.text : ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(x.operand) ? '-' + x.operand.text : null;
        for (const x of ts.isConditionalExpression(v) ? [v.whenTrue, v.whenFalse] : [v]) {
          const raw = literal(unwrap(x)); if (raw !== null) add(prop, raw.trim(), container, use, [...trace, ...support, p, x]);
        }
      }
    }
    function visit(n) {
      if (ts.isJsxAttribute(n) && n.name.getText(ast) === 'style' && n.initializer && ts.isJsxExpression(n.initializer)) style(n.initializer.expression, context(n), n);
      ts.forEachChild(n, visit);
    }
    visit(ast);
  }
  return sites;
}

export function reagrupar(sites) {
  const grouped = new Map();
  for (const { file, context, family, prop, raw, classification, signature } of sites) {
    const key = clave(file, signature);
    const previous = grouped.get(key);
    if (previous) previous.count++;
    else grouped.set(key, { file, context, family, prop, raw, classification, signature, count: 1 });
  }
  return [...grouped.values()];
}

export function analizar(file, source, { tokens = false } = {}) {
  return reagrupar(visitarLiterales(file, source, tokens));
}
export function inventario(root) {
  return execFileSync('git', ['ls-files', '--', 'app/studio'], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(f => /\.(tsx|css)$/.test(f) && !/(\/__tests__\/|\.(test|spec|stories)\.tsx$|\/fixtures\/)/.test(f)).flatMap(f => analizar(f, fs.readFileSync(path.join(root, f), 'utf8')));
}
export function introducciones(actual, base) {
  const frozen = new Map(base.map(s => [s.file + '|' + s.signature, s.count]));
  return actual.filter(s => s.count > (frozen.get(s.file + '|' + s.signature) || 0));
}

// Predicado sintáctico acotado; no resuelve tipos ni efectos de sentencias de valor.
// Se incluye en la huella cruda para invalidar conciliaciones del contrato anterior.
function aliasTipoLocalPrevio(statement) {
  const block = statement.parent;
  return ts.isTypeAliasDeclaration(statement) && ts.isBlock(block)
    && ts.isFunctionLike(block.parent) && block.parent.body === block
    && !statement.modifiers?.length
    && !statement.getSourceFile().parseDiagnostics.length;
}

function guardasPrevias(block, child, unsupported) {
  const branches = [];
  const simple = statement => ts.isVariableStatement(statement) || ts.isExpressionStatement(statement)
    || ts.isFunctionDeclaration(statement) || ts.isEmptyStatement(statement);
  for (const statement of block.statements) {
    if (statement === child) break;
    if (simple(statement)) continue;
    if (aliasTipoLocalPrevio(statement)) continue;
    if (ts.isIfStatement(statement)) {
      const thenEnds = salidaGarantizada(statement.thenStatement);
      const elseEnds = salidaGarantizada(statement.elseStatement);
      const rest = thenEnds ? statement.elseStatement : statement.thenStatement;
      if (thenEnds !== elseEnds && (!rest || simple(rest))) {
        branches.push(rama('if', statement.expression, thenEnds ? 'after-else' : 'after-then'));
        continue;
      }
    }
    unsupported.add(ts.SyntaxKind[statement.kind] + ' previo');
  }
  return branches;
}

// FIN DEL SCANNER CRUDO F9

const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const expresion = ts.createPrinter({ removeComments: true });
const archivoBase = 'scripts/qa/fixtures/higiene-estilos-base.json';
const digestBase = 'a2460d2c0e1c2621504dbc7ffcf98c0c042e62475d5c09e605a704e66e96f567';
const commitHistorico = '60d2a7a14925731f7df15b242b6d98fda4b8ceb1';
const protocolo = 'f9-sitios-v2';
const digestRevisado = null; // Solo se sustituye en un cambio revisado de autoridad, no desde datos de entrada.
const globalSearch = 'app/studio/_components/wiring/GlobalSearchModal.tsx';
const cssCarga = 'app/studio/(app)/_components/OperacionCargando.module.css';
const componenteCarga = 'app/studio/(app)/_components/EsqueletoOperacion.tsx';

function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}

export function fuenteCanonica(bytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n/g, '\n');
  exigir(!/[\r\uFEFF]/.test(text), 'FUENTE_CODIFICACION: CR suelto o BOM interno');
  return text;
}

function abrirJsx(nodo) {
  if (ts.isJsxElement(nodo)) return nodo.openingElement;
  return ts.isJsxSelfClosingElement(nodo) ? nodo : undefined;
}

function imprimir(nodo) {
  while (ts.isParenthesizedExpression(nodo)) nodo = nodo.expression;
  return expresion.printNode(ts.EmitHint.Unspecified, nodo, nodo.getSourceFile());
}

// Solo los atributos directos y efectivamente determinados por el nodo son anclas.
function atributos(nodo) {
  const props = abrirJsx(nodo).attributes.properties;
  const result = new Map();
  for (const attr of props) {
    if (!ts.isJsxAttribute(attr)) {
      result.clear(); // Un spread posterior puede sobreescribir cualquier ancla anterior.
      continue;
    }
    const name = attr.name.getText();
    const value = attr.initializer;
    result.set(name, !value ? 'true' : ts.isStringLiteral(value) ? JSON.stringify(value.text)
      : ts.isJsxExpression(value) && value.expression ? imprimir(value.expression) : null);
  }
  return result;
}

const envolturasExpresion = new Set([
  ts.SyntaxKind.ParenthesizedExpression, ts.SyntaxKind.AsExpression, ts.SyntaxKind.TypeAssertionExpression,
  ts.SyntaxKind.SatisfiesExpression, ts.SyntaxKind.NonNullExpression,
]);

const transparentes = new Set([
  ...envolturasExpresion, ts.SyntaxKind.JsxExpression, ts.SyntaxKind.JsxElement, ts.SyntaxKind.JsxFragment,
  ts.SyntaxKind.ReturnStatement, ts.SyntaxKind.SourceFile, ts.SyntaxKind.VariableDeclaration,
  ts.SyntaxKind.VariableDeclarationList, ts.SyntaxKind.VariableStatement,
]);

function rama(kind, expression, arm) {
  return { kind, expression: imprimir(expression), arm };
}

function preparacion(statement) {
  if (ts.isVariableStatement(statement) || ts.isExpressionStatement(statement) || ts.isEmptyStatement(statement)) return true;
  if (ts.isBlock(statement)) return statement.statements.every(preparacion);
  return ts.isIfStatement(statement) && preparacion(statement.thenStatement)
    && (!statement.elseStatement || preparacion(statement.elseStatement));
}

function salidaGarantizada(statement) {
  if (!statement) return false;
  if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) return true;
  if (!ts.isBlock(statement) || !statement.statements.length) return false;
  const body = [...statement.statements];
  return body.slice(0, -1).every(preparacion) && salidaGarantizada(body.at(-1));
}

function descriptorJsx(nodo) {
  const branches = [];
  const namedScopes = [];
  const unsupported = new Set();
  let containerTag = '';
  for (let child = nodo, parent = nodo.parent; parent; child = parent, parent = parent.parent) {
    if (!containerTag && abrirJsx(parent)) containerTag = abrirJsx(parent).tagName.getText();
    if (ts.isFunctionLike(parent)) {
      const name = parent.name ?? (ts.isVariableDeclaration(parent.parent) ? parent.parent.name : null);
      if (name) namedScopes.unshift(name.getText());
      if (parent.body !== child) unsupported.add('FunctionLike fuera del cuerpo');
    } else if (ts.isIfStatement(parent) && child !== parent.expression) {
      branches.unshift(rama('if', parent.expression, child === parent.thenStatement ? 'then' : 'else'));
    } else if (ts.isBinaryExpression(parent) && parent.right === child && parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
      branches.unshift(rama('and', parent.left, 'right'));
    } else if (ts.isConditionalExpression(parent) && parent.condition !== child) {
      branches.unshift(rama('conditional', parent.condition, child === parent.whenTrue ? 'true' : 'false'));
    } else if (ts.isBlock(parent)) {
      branches.unshift(...guardasPrevias(parent, child, unsupported));
    } else if (ts.isCallExpression(parent) && parent.arguments[0] === child
      && (ts.isArrowFunction(child) || ts.isFunctionExpression(child))
      && !parent.questionDotToken && ts.isPropertyAccessExpression(parent.expression)
      && !parent.expression.questionDotToken && ['map', 'flatMap'].includes(parent.expression.name.text)) {
      branches.unshift(rama('collection', parent.expression, 'callback'));
    } else if (!transparentes.has(parent.kind)) {
      unsupported.add(ts.SyntaxKind[parent.kind]);
    }
  }
  const children = ts.isJsxElement(nodo) ? [...nodo.children] : [];
  return {
    kind: 'jsx', tag: abrirJsx(nodo).tagName.getText(), namedScopes, containerTag, branches, unsupported: [...unsupported],
    attributes: atributos(nodo),
    directText: children.filter(ts.isJsxText).map(n => n.getText()).join(' ').replace(/\s+/g, ' ').trim(),
    children: children.filter(n => abrirJsx(n)),
    expressions: children.filter(ts.isJsxExpression).flatMap(n => n.expression ? [imprimir(n.expression)] : []),
  };
}

export function extraerSitios(file, source) {
  const rows = [];
  visitarLiterales(file, source, false, (site, use, trace) => {
    const span = (start, end) => [Buffer.byteLength(source.slice(0, start)), Buffer.byteLength(source.slice(0, end))];
    let owner, fragment, useSpan, declarationTrace;
    if (use.type === 'decl') {
      const rule = use.parent;
      fragment = rule.toString();
      useSpan = span(use.source.start.offset, use.source.end.offset);
      declarationTrace = [useSpan];
      const atRules = [];
      for (let p = rule.parent; p?.type === 'atrule'; p = p.parent) atRules.unshift('@' + p.name + ' ' + p.params);
      owner = { kind: 'css', selector: rule.selector, atRules, important: !!use.important };
    } else {
      const opening = use.parent.parent;
      const node = ts.isJsxOpeningElement(opening) ? opening.parent : opening;
      owner = descriptorJsx(node);
      const descendantIds = [];
      const descendants = [];
      function collect(n) {
        if (n !== node && abrirJsx(n)) {
          const attrs = Object.fromEntries(atributos(n));
          const value = attrs.id;
          descendants.push({ tag: abrirJsx(n).tagName.getText(), attributes: attrs });
          if (value) descendantIds.push(value);
        }
        ts.forEachChild(n, collect);
      }
      ts.forEachChild(node, collect);
      owner.descendantIds = descendantIds;
      owner.descendants = descendants;
      delete owner.children;
      delete owner.expressions;
      owner.attributes = Object.fromEntries(owner.attributes);
      fragment = node.getText();
      useSpan = span(node.getStart(), node.end);
      declarationTrace = trace.map(n => span(n.getStart(), n.end));
      fragment += '\0' + trace.map(n => n.getText()).join('\0');
    }
    rows.push({ ...site, owner, anchor: { useSpan, declarationTrace, fragmentSha256: sha256(fragment) } });
  });
  return rows;
}

function parseExpression(source) {
  const ast = ts.createSourceFile('selector.ts', '(' + source + ');', ts.ScriptTarget.Latest, true);
  exigir(!ast.parseDiagnostics.length && ast.statements.length === 1 && ts.isExpressionStatement(ast.statements[0]),
    'SELECTOR_EXPRESION');
  return imprimir(ast.statements[0].expression);
}

function compararSelector(selector, owner) {
  if (selector.kind !== owner.kind) return false;
  if (selector.kind === 'css') {
    return selector.selector === owner.selector && selector.important === owner.important
      && serializar(selector.atRules) === serializar(owner.atRules);
  }
  return selector.tag === owner.tag && owner.namedScopes.at(-1) === selector.namedScope
    && (!selector.containerTag || selector.containerTag === owner.containerTag)
    && (selector.directTextEquals === null || selector.directTextEquals === owner.directText)
    && selector.descendantIds.every(value => owner.descendantIds.includes(parseExpression(value)))
    && selector.descendantAttributes.every(rule => owner.descendants.filter(child => child.tag === rule.tag
      && Object.entries(rule.attributeAstEquals).every(([name, value]) => child.attributes[name] === parseExpression(value))).length === 1)
    && owner.unsupported.length === 0
    && owner.branches.length === selector.branches.length && selector.branches.every((branch, i) => {
      const actual = owner.branches[i];
      return actual?.kind === branch.kind && actual.arm === branch.arm && actual.expression === parseExpression(branch.expression);
    })
    && Object.entries(selector.attributeAstEquals).every(([name, value]) => owner.attributes[name] === parseExpression(value));
}


function serializar(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(serializar).join(',') + ']';
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + serializar(value[k])).join(',') + '}';
}

export function digestConciliacion(manifest) {
  return sha256(serializar(manifest));
}

function leerJson(text) {
  // JSON.parse no distingue claves repetidas. El lexer conserva su escritura hasta validarlas.
  const token = /[ \r\t\n]*("(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9][0-9]*)|true|false|null|[{}\[\]:,])/y;
  let pos = 0;
  function next() {
    token.lastIndex = pos;
    const m = token.exec(text);
    exigir(m, 'JSON_SINTAXIS en ' + pos);
    pos = token.lastIndex;
    return m[1];
  }
  function value(first, depth = 0) {
    exigir(depth < 64, 'JSON_PROFUNDIDAD');
    if (first === '[' || first === '{') {
      const object = first === '{';
      const end = object ? '}' : ']';
      const items = [];
      const keys = new Set();
      let current = next();
      if (current !== end) {
        while (true) {
          if (object) {
            exigir(current.startsWith('"'), 'JSON_CLAVE');
            const key = JSON.parse(current);
            exigir(!keys.has(key) && !['__proto__', 'prototype', 'constructor'].includes(key), 'JSON_CLAVE_DUPLICADA_O_RESERVADA ' + key);
            keys.add(key);
            exigir(next() === ':', 'JSON_SEPARADOR');
            items.push([key, value(next(), depth + 1)]);
          } else items.push(value(current, depth + 1));
          const delimiter = next();
          if (delimiter === end) break;
          exigir(delimiter === ',', 'JSON_SEPARADOR');
          current = next();
        }
      }
      return object ? Object.fromEntries(items) : items;
    }
    exigir(first === 'null' || first === 'true' || first === 'false' || /^[\d"-]/.test(first), 'JSON_VALOR');
    const result = JSON.parse(first);
    exigir(typeof result !== 'number' || (Number.isSafeInteger(result) && !Object.is(result, -0)), 'JSON_ENTERO_SEGURO');
    return result;
  }
  const result = value(next());
  exigir(/^[ \r\t\n]*$/.test(text.slice(pos)), 'JSON_FINAL');
  return result;
}

function campos(value, names, label) {
  const expected = names.split(' ');
  exigir(value && Object.getPrototypeOf(value) === Object.prototype
    && Object.keys(value).length === expected.length && expected.every(key => Object.hasOwn(value, key)), 'ESQUEMA ' + label);
}

const esTexto = value => typeof value === 'string' && value.length > 0;
const entero = value => Number.isSafeInteger(value) && value >= 0;
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const objetoGit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const firma = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const idValido = value => typeof value === 'string' && /^[a-zA-Z0-9._-]+$/.test(value);

function ruta(value) {
  exigir(esTexto(value) && !/[\\:\u0000-\u001f|]/.test(value) && value.split('/').every(p => p !== '' && p !== '.' && p !== '..'),
    'RUTA_NO_CANONICA ' + String(value));
  return value;
}

function indice(rows, key, label, ordered = false) {
  exigir(Array.isArray(rows), 'ESQUEMA array ' + label);
  const result = new Map();
  let previous;
  for (const row of rows) {
    exigir(row && typeof row === 'object' && !Array.isArray(row), 'ESQUEMA fila ' + label);
    const k = key(row);
    exigir(!result.has(k), 'DUPLICADO ' + label + ' ' + k);
    exigir(!ordered || previous === undefined || previous < k, 'ORDEN_CANONICO ' + label + ' ' + k);
    result.set(k, row);
    previous = k;
  }
  return result;
}

function textosOrdenados(values) {
  return values.every((value, i) => esTexto(value) && (i === 0 || values[i - 1] < value));
}

function validarSelector(selector) {
  if (selector?.kind === 'css') {
    campos(selector, 'kind selector atRules important', 'selector CSS');
    exigir(esTexto(selector.selector) && Array.isArray(selector.atRules) && selector.atRules.every(esTexto)
      && typeof selector.important === 'boolean', 'SELECTOR_CSS');
    return;
  }
  campos(selector, 'kind tag namedScope containerTag branches attributeAstEquals directTextEquals descendantIds descendantAttributes', 'selector JSX');
  exigir(selector.kind === 'jsx' && esTexto(selector.tag) && esTexto(selector.namedScope)
    && typeof selector.containerTag === 'string' && (selector.directTextEquals === null || esTexto(selector.directTextEquals))
    && Array.isArray(selector.branches) && Array.isArray(selector.descendantIds)
    && textosOrdenados(selector.descendantIds)
    && selector.attributeAstEquals && Object.getPrototypeOf(selector.attributeAstEquals) === Object.prototype, 'SELECTOR_JSX');
  function atributosSelector(row) {
    exigir(row.attributeAstEquals && Object.getPrototypeOf(row.attributeAstEquals) === Object.prototype, 'SELECTOR_ATRIBUTO');
    for (const [name, value] of Object.entries(row.attributeAstEquals)) {
      exigir(/^[\w:-]+$/.test(name) && esTexto(value), 'SELECTOR_ATRIBUTO');
      parseExpression(value);
    }
  }
  atributosSelector(selector);
  for (const value of selector.descendantIds) parseExpression(value);
  indice(selector.descendantAttributes, row => {
    campos(row, 'tag attributeAstEquals', 'descendiente');
    exigir(esTexto(row.tag), 'SELECTOR_DESCENDIENTE');
    atributosSelector(row);
    exigir(Object.keys(row.attributeAstEquals).length, 'SELECTOR_DESCENDIENTE');
    return serializar(row);
  }, 'descendientes', true);

  const arms = { and: ['right'], conditional: ['true', 'false'], if: ['then', 'else', 'after-then', 'after-else'], collection: ['callback'] };
  for (const branch of selector.branches) {
    campos(branch, 'kind expression arm', 'rama');
    exigir(esTexto(branch.expression) && typeof branch.kind === 'string' && Object.hasOwn(arms, branch.kind) && arms[branch.kind].includes(branch.arm), 'SELECTOR_RAMA');
    parseExpression(branch.expression);
  }
}

function validarSitio(row) {
  campos(row, 'siteId selector anchor', 'sitio');
  exigir(idValido(row.siteId), 'SITIO_ID');
  validarSelector(row.selector);
  campos(row.anchor, 'useSpan declarationTrace fragmentSha256', 'ancla');
  const span = value => Array.isArray(value) && value.length === 2 && value.every(entero) && value[0] < value[1];
  exigir(span(row.anchor.useSpan) && Array.isArray(row.anchor.declarationTrace) && row.anchor.declarationTrace.length
    && row.anchor.declarationTrace.every(span) && digest(row.anchor.fragmentSha256), 'ANCLA_FORMA ' + row.siteId);
  return row.siteId;
}

function validarReferencia(row) {
  campos(row, 'path signature siteId', 'referencia al sitio');
  exigir(firma(row.signature) && idValido(row.siteId), 'REFERENCIA_SITIO');
  return clave(ruta(row.path), row.signature);
}

function coordenada(file, anchor) {
  return serializar([file, anchor.useSpan, anchor.declarationTrace]);
}

function uno(rows, label) {
  exigir(rows.length === 1, 'ANCLA_' + (rows.length ? 'AMBIGUA ' : 'HUERFANA ') + label + ' (' + rows.length + ')');
  return rows[0];
}

export function huellaScannerCrudo(bytes = fs.readFileSync(new URL(import.meta.url))) {
  const parts = fuenteCanonica(bytes).split('\n// FIN DEL SCANNER CRUDO F9\n');
  exigir(parts.length === 2 && parts[0].length, 'SCANNER_TRAMO');
  return sha256(parts[0]);
}

function validarCabecera(text, esperado) {
  exigir(typeof text === 'string' && !/[\r\uFEFF]/.test(text), 'MANIFIESTO_CODIFICACION');
  const manifest = leerJson(text);
  campos(manifest, 'schemaVersion reviewed', 'manifiesto');
  exigir(manifest.schemaVersion === 1, 'MANIFIESTO_VERSION');
  if (manifest.reviewed === null) {
    exigir(esperado === null, 'AUTORIDAD_AUSENTE');
    return null;
  }
  const model = validarCuerpo(manifest.reviewed);
  exigir(digest(esperado) && digestConciliacion(manifest) === esperado, 'AUTORIDAD_DIGEST');
  exigir(model.scannerSha256 === huellaScannerCrudo(), 'SCANNER_HUELLA ' + protocolo);
  return model;
}

function fuentesSelladas(rows, historic) {
  return indice(rows, row => {
    campos(row, historic ? 'path gitBlob gitPayloadSha256 sourceUtf8LfNoBomSha256 byteLength'
      : 'path sourceUtf8LfNoBomSha256', 'fuente');
    exigir(digest(row.sourceUtf8LfNoBomSha256) && (!historic || objetoGit(row.gitBlob)
      && digest(row.gitPayloadSha256) && entero(row.byteLength)), 'HUELLA_FUENTE ' + row.path);
    return ruta(row.path);
  }, historic ? 'fuentes históricas' : 'fuentes actuales', true);
}

function validarEvidencia(rows, sources) {
  return indice(rows, row => {
    campos(row, 'id decisionId scenario assertion result evidenceSha256 paths', 'evidencia');
    exigir(idValido(row.id) && idValido(row.decisionId) && esTexto(row.scenario) && esTexto(row.assertion)
      && row.result === 'PASO' && digest(row.evidenceSha256) && Array.isArray(row.paths) && row.paths.length
      && textosOrdenados(row.paths) && row.paths.every(p => sources.has(ruta(p))), 'EVIDENCIA_INCOMPLETA ' + row.id);
    return row.id;
  }, 'evidencia', true);
}

function vincularEvidencia(row, evidence, paths) {
  const record = evidence.get(row.evidenceId);
  exigir(record && record.decisionId === row.decisionId && paths.every(p => record.paths.includes(p)),
    'EVIDENCIA_NO_VINCULADA ' + row.id);
}


const rutasObligacion = new Map([
  ['globalsearch.dos-anclas', [globalSearch]],
  ['carga.srOnly', [cssCarga, componenteCarga]],
]);

function validarCuerpo(model) {
  campos(model, 'baselineDigest historicalCommit scannerProtocol scannerSha256 historicalSources currentSources buckets retained movements functionalQuotas obligations evidence', 'autoridad');
  exigir(model.baselineDigest === digestBase && model.historicalCommit === commitHistorico && model.scannerProtocol === protocolo,
    'AUTORIDAD_PROCEDENCIA');
  exigir(digest(model.scannerSha256), 'SCANNER_HUELLA_FORMA');

  const historical = fuentesSelladas(model.historicalSources, true);
  const sources = fuentesSelladas(model.currentSources, false);
  const sets = new Map();
  indice(model.buckets, row => {
    campos(row, 'path signature descriptor historicalCount expectedCurrentCount historicalSites expectedCurrentSites', 'conjunto');
    campos(row.descriptor, 'context prop raw', 'descriptor');
    const { context, prop, raw } = row.descriptor;
    const file = ruta(row.path);
    exigir(typeof context === 'string' && esTexto(prop) && esTexto(raw)
      && row.signature === hash([context, prop, raw].join('|')), 'FIRMA_PREIMAGEN ' + file);
    const key = clave(file, row.signature);
    const historic = indice(row.historicalSites, validarSitio, 'sitios históricos ' + key, true);
    const current = indice(row.expectedCurrentSites, validarSitio, 'sitios actuales ' + key, true);
    exigir(entero(row.historicalCount) && entero(row.expectedCurrentCount)
      && row.historicalCount === historic.size && row.expectedCurrentCount === current.size, 'CONJUNTO_FORMA ' + key);
    exigir(sources.has(file) && (!historic.size || historical.has(file)), 'CONJUNTO_SIN_FUENTE ' + key);
    sets.set(key, { row, historic, current });
    return key;
  }, 'conjuntos', true);
  const retained = indice(model.retained, row => {
    campos(row, 'from to', 'retenido');
    validarReferencia(row.to);
    return validarReferencia(row.from) + '|' + row.from.siteId;
  }, 'retenidos', true);
  const evidence = validarEvidencia(model.evidence, sources);
  const idAprobado = row => {
    exigir(idValido(row.id) && idValido(row.evidenceId) && idValido(row.decisionId), 'APROBACION_FORMA ' + row.id);
    return row.id;
  };
  const movements = indice(model.movements, row => {
    campos(row, 'id from to units evidenceId decisionId', 'traslado');
    validarReferencia(row.from);
    validarReferencia(row.to);
    exigir(row.units === 1, 'CUPO_FORMA ' + row.id);
    const id = idAprobado(row);
    vincularEvidencia(row, evidence, [row.from.path, row.to.path]);
    return id;
  }, 'traslados', true);
  const functionalQuotas = indice(model.functionalQuotas, row => {
    campos(row, 'id to units purpose evidenceId decisionId groupId', 'cuota');
    validarReferencia(row.to);
    exigir(row.units === 1 && esTexto(row.purpose) && (row.groupId === null || row.groupId === 'carga.srOnly'), 'CUOTA_PROPOSITO ' + row.id);
    exigir(!movements.has(row.id), 'CUPO_FORMA ' + row.id);
    const id = idAprobado(row);
    vincularEvidencia(row, evidence, row.groupId ? rutasObligacion.get(row.groupId) : [row.to.path]);
    return id;
  }, 'cuotas', true);
  const obligations = indice(model.obligations, row => {
    campos(row, 'id evidenceId decisionId', 'obligación');
    const id = idAprobado(row);
    const paths = rutasObligacion.get(id);
    exigir(paths, 'OBLIGACION_DESCONOCIDA ' + row.id);
    vincularEvidencia(row, evidence, paths);
    return id;
  }, 'obligaciones', true);
  return { scannerSha256: model.scannerSha256, historical, sources, sets, retained, movements, functionalQuotas, obligations };
}

function prepararBuckets({ historical, sources, sets }, baseline, read, raw) {

  const baselineKeys = indice(baseline, b => clave(b.file, b.signature), 'baseline');
  const cache = new Map();
  function sitios(file) {
    if (!cache.has(file)) {
      const source = read(file);
      const seal = sources.get(file);
      exigir(seal && sha256(source) === seal.sourceUtf8LfNoBomSha256, 'FUENTE_CADUCADA ' + file);
      const sites = extraerSitios(file, source);
      const grouped = reagrupar(sites);
      const scanned = raw.filter(s => s.file === file);
      exigir(serializar(grouped) === serializar(scanned), 'INVENTARIO_NO_RECONCILIA ' + file);
      cache.set(file, sites);
    }
    return cache.get(file);
  }
  const historicalPhysical = new Set();
  const currentPhysical = new Set();
  const buckets = new Map();
  for (const [key, { row, historic, current }] of sets) {
    const base = baselineKeys.get(key);
    const { path: file, signature } = row;
    const B = base?.count ?? 0;

    exigir(row.historicalCount === B && historic.size === B, 'CONJUNTO_BASE_INCOMPLETO ' + key);
    if (base) exigir(['context', 'prop', 'raw'].every(k => base[k] === row.descriptor[k]), 'FIRMA_COLISION ' + key);
    const actual = sitios(file).filter(s => s.signature === signature);
    for (const site of actual) exigir(!site.owner.unsupported?.length,
      'FLUJO_NO_MODELADO ' + key + ' ' + site.owner.unsupported?.join(', '));
    exigir(actual.every(s => ['context', 'prop', 'raw'].every(k => s[k] === row.descriptor[k])), 'FIRMA_COLISION ' + key);
    exigir(row.expectedCurrentCount === actual.length && current.size === actual.length, 'CONJUNTO_ACTUAL_INCOMPLETO ' + key);

    const matched = new Map();
    const oldSelectors = new Set();
    for (const [id, record] of historic) {
      const seal = historical.get(file);
      exigir(seal && [record.anchor.useSpan, ...record.anchor.declarationTrace].every(([, end]) => end <= seal.byteLength),
        'ORIGEN_SIN_PROCEDENCIA ' + key + ' ' + id);
      const physical = coordenada(file, record.anchor);
      const selector = serializar(record.selector);
      exigir(!historicalPhysical.has(physical) && !oldSelectors.has(selector), 'ANCLA_HISTORICA_REPETIDA ' + key + ' ' + id);
      historicalPhysical.add(physical);
      oldSelectors.add(selector);
    }
    for (const [id, record] of current) {
      const site = uno(actual.filter(s => compararSelector(record.selector, s.owner)), key + ' ' + id);
      const physical = coordenada(file, site.anchor);
      exigir(!currentPhysical.has(physical), 'SITIO_REAL_REPETIDO ' + key + ' ' + id);
      exigir(serializar(record.anchor) === serializar(site.anchor), 'ANCLA_CADUCADA ' + key + ' ' + id);
      currentPhysical.add(physical);
      matched.set(id, site);
    }
    buckets.set(key, { file, historic, current: matched, actual, B, retainedOld: new Set(), retainedNew: new Set(),
      out: 0, incoming: 0, quota: 0 });
  }
  for (const file of sources.keys()) sitios(file);
  return buckets;
}

function extremo(buckets, ref, side) {
  const key = clave(ref.path, ref.signature);
  const bucket = buckets.get(key);
  const site = bucket?.[side].get(ref.siteId);
  exigir(site, (side === 'historic' ? 'ORIGEN_NO_HISTORICO ' : 'DESTINO_NO_ACTUAL ') + key + ' ' + ref.siteId);
  return { key, bucket, site, physical: coordenada(ref.path, site.anchor) };
}

function validarGrafo(edges) {
  const finished = new Set();
  const visiting = new Set();
  function visit(key) {
    exigir(!visiting.has(key), 'CICLO_TRASLADO ' + key);
    if (finished.has(key)) return;
    visiting.add(key);
    for (const destination of edges.get(key) ?? []) visit(destination);
    visiting.delete(key);
    finished.add(key);
  }
  for (const key of edges.keys()) visit(key);
}

function aplicarContabilidad(model, buckets) {
  const usedOld = new Set();
  const usedNew = new Set();
  const edges = new Map();
  const movements = [];
  const quotas = [];
  for (const row of model.retained.values()) {

    const old = extremo(buckets, row.from, 'historic');
    const current = extremo(buckets, row.to, 'current');
    exigir(old.key === current.key && compararSelector(old.site.selector, current.site.owner), 'RETENIDO_IDENTIDAD ' + old.key);
    exigir(!old.bucket.retainedNew.has(row.to.siteId), 'RETENIDO_DUPLICADO ' + old.key);
    const present = uno(old.bucket.actual.filter(s => compararSelector(old.site.selector, s.owner)), old.key + ' retenido');
    exigir(present === current.site, 'RETENIDO_IDENTIDAD ' + old.key);
    old.bucket.retainedOld.add(row.from.siteId);
    old.bucket.retainedNew.add(row.to.siteId);
  }

  function destino(row) {
    const end = extremo(buckets, row.to, 'current');
    exigir(!end.bucket.retainedNew.has(row.to.siteId) && !usedNew.has(end.physical), 'DESTINO_YA_CONSUMIDO ' + end.key + ' ' + row.to.siteId);
    usedNew.add(end.physical);
    return end;
  }
  for (const row of model.movements.values()) {
    const old = extremo(buckets, row.from, 'historic');
    const current = destino(row);
    exigir(old.key !== current.key, 'AUTOARISTA ' + old.key);
    // El protocolo inicial admite traslados dentro de la misma ruta.
    exigir(row.from.path === row.to.path, 'TRASLADO_RUTA ' + old.key);
    exigir(!usedOld.has(old.physical) && !old.bucket.retainedOld.has(row.from.siteId), 'ORIGEN_YA_CONSUMIDO ' + old.key);
    const origin = model.sets.get(old.key).row.descriptor;
    exigir(origin.prop === current.site.prop && origin.raw === current.site.raw, 'TRASLADO_VALOR ' + old.key);
    usedOld.add(old.physical);
    const receivers = edges.get(old.key) ?? [];
    receivers.push(current.key);
    edges.set(old.key, receivers);
    movements.push({ old, current });
  }
  for (const row of model.functionalQuotas.values()) {
    const current = destino(row);
    quotas.push({ current, group: row.groupId });
  }
  validarGrafo(edges);
  for (const { old, current } of movements) {
    for (const site of old.bucket.actual.filter(s => compararSelector(old.site.selector, s.owner))) {
      const physical = coordenada(old.bucket.file, site.anchor);
      exigir(!usedNew.has(physical), 'REENCADENAMIENTO ' + old.key);
      throw new Error('ORIGEN_PRESENTE ' + old.key);
    }
    old.bucket.out++;
    current.bucket.incoming++;
  }
  for (const { current } of quotas) current.bucket.quota++;

  const residual = [];
  for (const [key, bucket] of buckets) {
    // Acreditar una baja no habilita mantener el mismo sitio en su ubicación anterior.
    for (const [id, site] of bucket.historic) {
      if (!bucket.retainedOld.has(id)) exigir(!bucket.actual.some(s => compararSelector(site.selector, s.owner)), 'BAJA_NO_ACREDITADA ' + key + ' ' + id);
    }
    exigir(bucket.out <= bucket.B - bucket.retainedOld.size, 'CAPACIDAD_HISTORICA ' + key);
    const surplus = [...bucket.current].filter(([id, site]) => !bucket.retainedNew.has(id)
      && !usedNew.has(coordenada(bucket.file, site.anchor))).map(([id]) => id);
    const limit = bucket.B - bucket.out + bucket.incoming + bucket.quota;
    if (surplus.length || bucket.actual.length > limit) {
      residual.push({ key, file: bucket.file, excess: Math.max(surplus.length, bucket.actual.length - limit), siteIds: surplus });
    }
  }
  return { residual, quotas, movements: movements.length };
}


const miembrosSrOnly = new Map([
  ['width', '1px'], ['height', '1px'], ['padding', '0'], ['margin', '-1px'],
]);

function recorrerJsx(file, source) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  exigir(!ast.parseDiagnostics.length, 'FUENTE_TSX ' + file);
  const rows = [];
  function visit(node) {
    if (abrirJsx(node)) rows.push({ ...descriptorJsx(node), node });
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return { ast, rows };
}

const templateError = '`${listboxId}-error`';
const hints = ['navigate', 'select', 'toggle'].map(n => 't("chrome.search.kbd_' + n + '")');

function estiloInline(owner) {
  const initializer = owner.attributes.get('style') ?? '';
  // Exigir el literal directo y el valor efectivo. No inferir un spread o un binding.
  const source = ts.createSourceFile('style.ts', '(' + initializer + ');', ts.ScriptTarget.Latest, true);
  const value = source.statements[0]?.expression?.expression;
  if (source.parseDiagnostics.length || !value || !ts.isObjectLiteralExpression(value)
    || !value.properties.every(ts.isPropertyAssignment)) return new Map();
  return indice(value.properties, p => p.name.text, 'estilo directo');
}

function verificarGlobalSearch(source) {
  const { rows } = recorrerJsx(globalSearch, source);
  const divs = rows.filter(d => d.tag === 'div' && d.namedScopes.includes('GlobalSearchModal'));
  const errorChild = row => row.children.find(node => {
    const p = descriptorJsx(node);
    return p.tag === 'p' && p.attributes.get('id') === templateError
      && p.expressions.includes('searchError.message');
  });
  const wrapper = uno(divs.filter(row => row.branches.at(-1)?.kind === 'and'
    && row.branches.at(-1)?.expression === 'searchError' && errorChild(row)), globalSearch + ' searchError');
  const footer = uno(divs.filter(row => {
    const exprs = row.children.map(descriptorJsx).filter(child => child.tag === 'span').flatMap(child => child.expressions);
    return hints.every(hint => exprs.includes(hint));
  }), globalSearch + ' footer');
  const valor = (row, prop) => estiloInline(row).get(prop)?.initializer.text;
  exigir(wrapper !== footer && valor(footer, 'borderTop') === '1px solid var(--border)'
    && valor(footer, 'padding') === '8px 18px', 'GLOBAL_SEARCH_FOOTER ' + globalSearch);
  // El reintento es parte del dueño del wrapper, fuera de la firma de spacing.
  const retry = rows.filter(row => row.tag === 'button' && row.directText === 'Reintentar búsqueda'
    && row.branches.at(-1)?.expression === 'searchError.kind === "service"');
  const retryOwner = uno(retry, globalSearch + ' reintentar');
  exigir(retryOwner.branches.at(-2)?.expression === 'searchError'
    && wrapper.expressions.some(text => text.includes('runSearch(value, scope)')), 'GLOBAL_SEARCH_REINTENTO ' + globalSearch);
  const raw = valor(wrapper, 'padding');
  exigir(raw === '8px 18px' || raw === 'var(--s-2) var(--s-4)', 'GLOBAL_SEARCH_WRAPPER ' + globalSearch);
  const reset = estiloInline(descriptorJsx(errorChild(wrapper))).get('margin')?.initializer;
  exigir(reset && ts.isNumericLiteral(reset) && reset.text === '0', 'GLOBAL_SEARCH_RESET ' + globalSearch);
  return raw === 'var(--s-2) var(--s-4)';
}

function esRetornoDirecto(node, component) {
  let value = node;
  while (envolturasExpresion.has(value.parent.kind) && value.parent.expression === value) value = value.parent;
  const ret = value.parent;
  return ts.isReturnStatement(ret) && ret.expression === value && ret.parent === component.body;
}

function verificarSrOnly(styles, consumer) {
  const rules = [];
  css.parse(styles, { from: cssCarga }).walkRules(rule => {
    if (/\.srOnly(?![\w-])/.test(rule.selector)) rules.push(rule);
  });
  const rule = uno(rules, cssCarga + ' .srOnly');
  const expected = [['position', 'absolute'], ...miembrosSrOnly, ['overflow', 'hidden'], ['clip-path', 'inset(50%)'],
    ['white-space', 'nowrap'], ['border', '0']];
  const actual = rule.nodes.filter(n => n.type !== 'comment');
  exigir(rule.selector === '.srOnly' && rule.parent.type === 'root'
    && actual.every(n => n.type === 'decl' && !n.important)
    && serializar(actual.map(n => [n.prop, n.value])) === serializar(expected), 'SR_ONLY_REGLA ' + cssCarga);

  const { ast, rows } = recorrerJsx(componenteCarga, consumer);
  const imports = ast.statements.filter(n => ts.isImportDeclaration(n) && n.importClause?.name?.text === 'styles'
    && !n.importClause.isTypeOnly && ts.isStringLiteral(n.moduleSpecifier) && n.moduleSpecifier.text === './OperacionCargando.module.css');
  exigir(imports.length === 1, 'SR_ONLY_IMPORT ' + componenteCarga);
  const declaration = imports[0].importClause;
  const options = { noLib: true, noResolve: true, types: [], target: ts.ScriptTarget.Latest };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = file => file === componenteCarga ? ast : undefined;
  host.fileExists = file => file === componenteCarga;
  host.readFile = () => undefined;
  const checker = ts.createProgram([componenteCarga], options, host).getTypeChecker();
  const binding = checker.getSymbolAtLocation(declaration.name);
  exigir(binding?.declarations?.length === 1 && binding.declarations[0] === declaration, 'SR_ONLY_IMPORT ' + componenteCarga);

  function usaModulo(node, property) {
    const attributes = abrirJsx(node).attributes.properties.filter(prop => ts.isJsxAttribute(prop) && prop.name.getText() === 'className');
    const initializer = attributes[0]?.initializer;
    if (attributes.length !== 1 || !initializer || !ts.isJsxExpression(initializer)) return false;
    let expression = initializer.expression;
    while (expression && ts.isParenthesizedExpression(expression)) expression = expression.expression;
    return expression && ts.isPropertyAccessExpression(expression) && !expression.questionDotToken
      && ts.isIdentifier(expression.expression) && expression.name.text === property
      && checker.getSymbolAtLocation(expression.expression) === binding;
  }

  const component = uno(ast.statements.filter(n => ts.isFunctionDeclaration(n)
    && n.name?.text === 'EsqueletoOperacion' && n.body), componenteCarga + ' EsqueletoOperacion');
  const owners = rows.filter(row => row.attributes.get('className') === 'styles.srOnly');
  const status = uno(owners, componenteCarga + ' styles.srOnly');
  const section = uno(rows.filter(row => row.tag === 'section' && row.namedScopes.length === 1
    && ts.findAncestor(row.node.parent, ts.isFunctionLike) === component && !row.unsupported.length && !row.branches.length
    && row.attributes.get('aria-busy') === '"true"' && row.attributes.get('data-loading-shape') === 'forma'),
  componenteCarga + ' carga');
  const children = section.children.map(node => ({ ...descriptorJsx(node), node }));
  const structures = children.filter(row => row.tag === 'div' && row.attributes.get('className') === 'styles.structure'
    && row.attributes.get('aria-hidden') === '"true"');
  exigir(esRetornoDirecto(section.node, component) && status.tag === 'span' && status.attributes.get('role') === '"status"' && status.directText === 'Cargando contenido…'
    && children.filter(row => row.attributes.get('role') === '"status"').length === 1
    && section.children.includes(status.node) && usaModulo(status.node, 'srOnly')
    && structures.length === 1 && usaModulo(structures[0].node, 'structure'), 'SR_ONLY_CONSUMIDOR ' + componenteCarga);
}

export function verificarObligaciones(read, evidenceIds = new Set()) {
  const results = [];
  function verify(id, files, check, pending) {
    try {
      const ready = check();
      const evidence = evidenceIds.has(id);
      results.push({ id, files, status: ready && evidence ? 'PASO' : 'PENDIENTE',
        reason: ready ? (evidence ? '' : 'EVIDENCIA_REVISADA_AUSENTE') : pending });
    } catch (error) {
      results.push({ id, files, status: 'FALLO', reason: error.message });
    }
  }
  verify('globalsearch.dos-anclas', [globalSearch], () => verificarGlobalSearch(read(globalSearch)), 'ADOPCION_DEL_WRAPPER');
  verify('carga.srOnly', [cssCarga, componenteCarga], () => {
    verificarSrOnly(read(cssCarga), read(componenteCarga));
    return true;
  }, 'PATRON_PENDIENTE');
  return results;
}

export function validarModeloConciliacion(text, options) {
  const model = validarCabecera(text, options.expectedDigest);
  return conciliarModelo(model, options);
}

function conciliarModelo(model, { baseline, read, raw }) {
  const rawDelta = introducciones(raw, baseline);
  const baseCounts = new Map(baseline.map(b => [clave(b.file, b.signature), b.count]));
  const delta = rawDelta.map(row => {
    const key = clave(row.file, row.signature);
    return { key, file: row.file, excess: row.count - (baseCounts.get(key) ?? 0) };
  });
  if (!model) return { rawDelta, residual: delta, activeCredits: 0, obligations: verificarObligaciones(read) };

  const buckets = prepararBuckets(model, baseline, read, raw);
  const approvalIds = new Set(model.obligations.keys());
  const accounting = aplicarContabilidad(model, buckets);

  const group = accounting.quotas.filter(q => q.group === 'carga.srOnly');
  const member = q => q.current.bucket.file === cssCarga && q.current.site.owner.selector === '.srOnly'
    && miembrosSrOnly.get(q.current.site.prop) === q.current.site.raw;
  exigir(accounting.quotas.every(q => member(q) === (q.group === 'carga.srOnly')), 'SR_ONLY_CUOTAS ' + cssCarga);
  const obligations = verificarObligaciones(read, approvalIds);
  for (const o of obligations) exigir(!approvalIds.has(o.id) || o.status === 'PASO', 'OBLIGACION_INCOMPATIBLE ' + o.files.join(',') + ' ' + o.reason);
  if (group.length || approvalIds.has('carga.srOnly')) {
    exigir(group.length === 4 && new Set(group.map(q => q.current.site.prop)).size === 4
      && obligations.find(o => o.id === 'carga.srOnly').status === 'PASO', 'SR_ONLY_GRUPO_INCOMPLETO ' + cssCarga);
  }
  return { rawDelta, residual: [...delta.filter(d => !buckets.has(d.key)), ...accounting.residual],
    activeCredits: accounting.movements + accounting.quotas.length, obligations };
}

export function conciliarRepositorio(root) {
  const input = fs.readFileSync(new URL('./fixtures/higiene-conciliacion-0688.json', import.meta.url));
  exigir(!/[\r\uFEFF]/.test(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(input)), 'MANIFIESTO_CODIFICACION');
  const model = validarCabecera(fuenteCanonica(input), digestRevisado);
  const baselineBytes = fs.readFileSync(path.join(root, archivoBase));
  exigir(sha256(baselineBytes) === digestBase, 'BASELINE_DIGEST ' + archivoBase);
  const base = JSON.parse(baselineBytes);
  exigir(base.schema === 2 && base.base === commitHistorico && base.sites.length === 7646
    && new Set(base.sites.map(b => clave(b.file, b.signature))).size === 7646, 'BASELINE_FORMATO ' + archivoBase);
  const pathRoot = fs.realpathSync(root);
  const tracked = new Set(execFileSync('git', ['ls-files', '-z', '--', 'app/studio'], { cwd: root, encoding: 'utf8' }).split('\0'));
  const cache = new Map();
  const read = file => {
    ruta(file);
    if (!cache.has(file)) {
      const actual = path.join(pathRoot, ...file.split('/'));
      exigir(tracked.has(file) && fs.lstatSync(actual).isFile() && fs.realpathSync(actual) === actual, 'RUTA_NO_VERSIONADA_O_ALIAS ' + file);
      cache.set(file, fuenteCanonica(fs.readFileSync(actual)));
    }
    return cache.get(file);
  };
  const raw = inventario(root);
  return conciliarModelo(model, { baseline: base.sites, read, raw });
}
