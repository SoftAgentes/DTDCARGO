import ts from "typescript";

/** Extrae el JSX real del listado sin importar ni ejecutar consultas o permisos. */
export function extraerEncabezado(source: string, file: string) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const page = ast.statements.find(ts.isFunctionDeclaration);
  const statement = page?.body?.statements.find(ts.isReturnStatement);
  const expression = statement?.expression;
  const root = expression && ts.isParenthesizedExpression(expression) ? expression.expression : expression;
  if (!root || !ts.isJsxElement(root)) throw new Error(`Listado sin raíz JSX: ${file}`);
  const header = root.children.find(child => ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child));
  if (!header) throw new Error(`Listado sin encabezado: ${file}`);
  return { text: header.getText(ast), start: header.getStart(ast), end: header.end };
}
