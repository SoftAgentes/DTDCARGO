import ts from 'typescript';
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const canon = 'app/studio/_components/ui/EncabezadoPagina.tsx';
const compact = (s: string) => s.replace(/\s+/g, ' ').trim();
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
type State = { titles: string[]; canonical: number; guards: string[]; unknown: string[] };
type Unit = { ast: ts.SourceFile; defs: Map<string, ts.Node>; refs: Map<string, [string, string]>; exports: Map<string,string> };
const zero = (): State => ({ titles: [], canonical: 0, guards: [], unknown: [] });
const unique = (xs: State[]) => [...new Map(xs.map(x => [JSON.stringify(x), x])).values()];
/** Reconoce únicamente la salida incondicional de Next, compartida por gates QA. */
export function nextNotFoundOnly(ast:ts.SourceFile):boolean {
  const fn=ast.statements.find(s=>ts.isFunctionDeclaration(s)&&s.modifiers?.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword));
  if(!fn||!ts.isFunctionDeclaration(fn)||fn.asteriskToken||!fn.body||!fn.modifiers?.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword)) return false;
  if(ast.statements.some(s=>s!==fn&&!ts.isImportDeclaration(s)&&!ts.isEmptyStatement(s))) return false;
  let expression:ts.Expression|undefined;
  if(ts.isBlock(fn.body)) {
    const statements=fn.body.statements.filter(s=>!ts.isEmptyStatement(s));
    if(statements.length!==1) return false;
    const statement=statements[0];
    if(ts.isExpressionStatement(statement)||ts.isReturnStatement(statement)) expression=statement.expression;
  } else expression=fn.body;
  if(!expression||!ts.isCallExpression(expression)||!ts.isIdentifier(expression.expression)||expression.arguments.length||expression.questionDotToken) return false;
  const local=expression.expression.text;
  const boundNames=(name:ts.BindingName):string[]=>ts.isIdentifier(name)?[name.text]:name.elements.flatMap(e=>ts.isBindingElement(e)?boundNames(e.name):[]);
  if(fn.name?.text===local||fn.parameters.some(p=>boundNames(p.name).includes(local))) return false;
  return ast.statements.some(s=>ts.isImportDeclaration(s)&&ts.isStringLiteral(s.moduleSpecifier)&&s.moduleSpecifier.text==='next/navigation'&&s.importClause&&!s.importClause.isTypeOnly&&s.importClause.namedBindings&&ts.isNamedImports(s.importClause.namedBindings)&&s.importClause.namedBindings.elements.some(e=>!e.isTypeOnly&&e.name.text===local&&(e.propertyName?.text??e.name.text)==='notFound'));
}
export function inventory(root: string, supplied?: Record<string,string>) {
  const sources = new Map<string,string>();
  function walk(dir: string) {
    for (const e of readdirSync(resolve(root,dir), {withFileTypes:true})) {
      const f = `${dir}/${e.name}`;
      if(e.isDirectory() && !['__tests__','node_modules'].includes(e.name)) walk(f);
      else if(e.isFile() && f.endsWith('.tsx') && !/\.(test|spec)\.tsx$/.test(f)) sources.set(f,readFileSync(resolve(root,f),'utf8'));
    }
  }
  if(supplied) Object.entries(supplied).forEach(([f,s])=>sources.set(f,s)); else walk('app/studio');
  const units = new Map<string,Unit>();
  const binders=new WeakMap<ts.SourceFile,ts.TypeChecker>();
  const stableSymbols=new Map<ts.Symbol,boolean>();
  function sameStableSymbol(u:Unit,call:ts.Identifier,declaration:ts.Identifier):boolean {
    let checker=binders.get(u.ast);
    if(!checker) {
      // Solo vinculación léxica del mismo AST: no libs, resolución de imports,
      // evaluación de código ni certificación de una función por su nombre.
      const options:ts.CompilerOptions={noLib:true,noResolve:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.Preserve};
      const host=ts.createCompilerHost(options,true);
      host.getCurrentDirectory=()=>root;
      host.getSourceFile=file=>resolve(root,file)===resolve(root,u.ast.fileName)?u.ast:undefined;
      checker=ts.createProgram([u.ast.fileName],options,host).getTypeChecker();
      binders.set(u.ast,checker);
    }
    const expected=checker.getSymbolAtLocation(declaration),actual=checker.getSymbolAtLocation(call);
    if(!expected||actual!==expected||expected.declarations?.length!==1)return false;
    if(!stableSymbols.has(expected)) {
      let stable=true;
      // Lista positiva de usos del símbolo, no catálogo parcial de escrituras.
      // Patrones, bucles, updates, aliases y escapes quedan fuera sin interpretar
      // sus destinos: solo declaración y llamadas directas demuestran identidad.
      const references=(node:ts.Node)=>{
        if(ts.isIdentifier(node)) {
          const parent=node.parent;
          const symbol=ts.isShorthandPropertyAssignment(parent)&&parent.name===node
            ?checker!.getShorthandAssignmentValueSymbol(parent)
            :ts.isExportSpecifier(parent)?checker!.getExportSpecifierLocalTargetSymbol(parent)
              :checker!.getSymbolAtLocation(node);
          if(symbol===expected&&node!==declaration&&!(ts.isCallExpression(parent)&&parent.expression===node&&!parent.questionDotToken))stable=false;
        }
        ts.forEachChild(node,references);
      };
      references(u.ast);stableSymbols.set(expected,stable);
    }
    return stableSymbols.get(expected)===true;
  }
  const objectShapes=new WeakMap<State[],Map<string,State[]>>();
  const sites: {id:string; file:string; owner:string; kind:string; line:number}[] = [];
  let routeContext:string|undefined;
  function target(file:string, name:string) {
    if(!name.startsWith('.')&&!name.startsWith('@/')) return `externo:${name}`;
    const base = name.startsWith('@/') ? name.slice(2) : relative(root,resolve(root,dirname(file),name)).replaceAll('\\','/');
    return [base,`${base}.tsx`,`${base}.ts`,`${base}/index.tsx`,`${base}/index.ts`].find(x=>sources.has(x)||(existsSync(resolve(root,x))&&statSync(resolve(root,x)).isFile())) ?? `externo:${base}`;
  }
  function unit(file:string):Unit|undefined {
    if(file.startsWith('externo:')) return;
    if(units.has(file)) return units.get(file);
    const source = sources.get(file) ?? (existsSync(resolve(root,file)) ? readFileSync(resolve(root,file),'utf8') : undefined);
    if(source===undefined) return;
    const ast = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
    if((ast as ts.SourceFile & {parseDiagnostics:ts.Diagnostic[]}).parseDiagnostics.length) throw Error(`TSX inválido: ${file}`);
    const u:Unit={ast,defs:new Map(),refs:new Map(),exports:new Map()}; units.set(file,u);
    for(const s of ast.statements) {
      if(ts.isImportDeclaration(s)&&s.importClause&&ts.isStringLiteral(s.moduleSpecifier)) {
        const dest=target(file,s.moduleSpecifier.text), c=s.importClause;
        if(c.name) u.refs.set(c.name.text,[dest,'default']);
        if(c.namedBindings&&ts.isNamedImports(c.namedBindings)) for(const n of c.namedBindings.elements) u.refs.set(n.name.text,[dest,n.propertyName?.text??n.name.text]);
      }
      if(ts.isFunctionDeclaration(s)) {
        const n=s.name?.text??'default'; u.defs.set(n,s);
        if(s.modifiers?.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword)) u.exports.set('default',n);
      }
      if(ts.isVariableStatement(s)) for(const d of s.declarationList.declarations) if(ts.isIdentifier(d.name)&&d.initializer) u.defs.set(d.name.text,d.initializer);
      if(ts.isExportAssignment(s)&&ts.isIdentifier(s.expression)) u.exports.set('default',s.expression.text);
      if(ts.isExportDeclaration(s)&&s.exportClause&&ts.isNamedExports(s.exportClause)) for(const e of s.exportClause.elements) {
        if(s.moduleSpecifier&&ts.isStringLiteral(s.moduleSpecifier)) u.refs.set(e.name.text,[target(file,s.moduleSpecifier.text),e.propertyName?.text??e.name.text]);
        else u.exports.set(e.name.text,e.propertyName?.text??e.name.text);
      }
    }
    return u;
  }
  function binding(file:string,name:string,seen=new Set<string>()):[string,string]|undefined {
    const key=`${file}#${name}`; if(seen.has(key)) return; seen.add(key);
    const u=unit(file); if(!u) return;
    const actual=u.exports.get(name)??name;
    if(u.refs.has(actual)){ const [f,n]=u.refs.get(actual)!; return binding(f,n,seen); }
    const d=u.defs.get(actual);
    if(d&&ts.isIdentifier(d)) return binding(file,d.text,seen);
    return d ? [file,actual] : undefined;
  }
  const ids=new Map<ts.Node,string>();
  for(const file of sources.keys()) {
    const u=unit(file)!; const counts=new Map<string,number>();
    function visit(n:ts.Node,owner:string) {
      if(ts.isFunctionDeclaration(n)&&n.name) owner=n.name.text;
      if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)) owner=n.name.text;
      if(ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n)) {
        const open=ts.isJsxElement(n)?n.openingElement:n;
        const tag=open.tagName.getText(u.ast);
        const ref=binding(file,tag);
        const kind=tag==='h1'?'literal':ref?.[0]===canon?'canonical':null;
        if(kind){
          const content=ts.isJsxElement(n)?n.children.map(c=>c.getText(u.ast)).join(''):'';
          const base=`${file}#${owner}#${kind}#${hash(kind==='literal'?compact(content):'EncabezadoPagina')}`;
          const occurrence=(counts.get(base)??0)+1; counts.set(base,occurrence);
          const id=`${base}#${occurrence}`; ids.set(n,id);
          sites.push({id,file,owner,kind,line:u.ast.getLineAndCharacterOfPosition(n.getStart()).line+1});
        }
      }
      ts.forEachChild(n,c=>visit(c,owner));
    }
    visit(u.ast,'default');
  }
  function combine(a:State[],b:State[]):State[] {
    function compatible(guards:string[]) {
      // Normalizar solo para comparar: las identidades históricas de escenarios no cambian.
      guards=guards.map(g=>g.replace(/\?!([A-Za-z_$][\w$]*):(sí|no)$/u,(_,name,answer)=>`?${name}:${answer==='sí'?'no':'sí'}`));
      const values=new Map<string,string>();
      for(const g of guards) {
        const m=g.match(/^(.*\?)([\w.]+)\s*===\s*(["'][^"']+["']):(sí|no)$/);
        if(!m||m[4]!=='sí') continue;
        const key=m[1]+m[2]; if(values.has(key)&&values.get(key)!==m[3]) return false; values.set(key,m[3]);
      }
      return !guards.some(g=>g.endsWith(':sí')&&guards.includes(g.slice(0,-3)+':no'));
    }
    const xs=a.flatMap(x=>b.map(y=>({titles:[...x.titles,...y.titles],canonical:x.canonical+y.canonical,guards:[...x.guards,...y.guards],unknown:[...new Set([...x.unknown,...y.unknown])]}))).filter(s=>compatible(s.guards));
    const result=unique(xs);
    if(result.length>128) return [{titles:[],canonical:0,guards:[],unknown:['combinación excede 128; requiere render']}];
    return result;
  }
  function branch(a:State[],b:State[],label:string):State[] {
    if(JSON.stringify(a)===JSON.stringify(b)) return a;
    // Las condiciones que no cambian títulos no crean escenarios artificiales.
    const shape=(x:State[])=>JSON.stringify(x.map(s=>[s.titles,s.canonical,s.unknown]));
    if(shape(a)===shape(b)) return a;
    return [...a.map(s=>({...s,guards:[...s.guards,`${label}:sí`]})),...b.map(s=>({...s,guards:[...s.guards,`${label}:no`]}))];
  }
  function component(file:string,name:string,stack:Set<string>,children:State[]=[zero()],inspectCanonical=false,props=new Map<string,State[]>()):State[] {
    const ref=binding(file,name);
    if(!ref) return [zero()]; // Importación opaca; queda explícita en límites del contrato.
    const [f,n]=ref,key=`${f}#${n}`;
    if(f===canon&&!inspectCanonical) return ['titulo','eyebrow','subtitulo','acciones'].reduce((acc,p)=>combine(acc,props.get(p)??[zero()]),[{...zero(),titles:[`canonical:${key}`],canonical:1}]);
    if(stack.has(key)) return [{...zero(),unknown:[`recursión:${key}`]}];
    const u=unit(f)!;let d=u.defs.get(n)!;
    // Solo envoltorios React conocidos; otros HOC siguen requiriendo render.
    while(ts.isCallExpression(d)&&ts.isIdentifier(d.expression)&&['memo','forwardRef'].includes(u.refs.get(d.expression.text)?.[1]??'')&&u.refs.get(d.expression.text)?.[0]==='externo:react'&&d.arguments[0]) d=d.arguments[0];
    const next=new Set([...stack,key]);
    const locals=new Map<string,ts.Expression>();
    const constants=new Set<string>();
    const propBindings=new Map<string,State[]>();
    const propObjects=new Set<string>();
    const opaquePropObjects=new Set<string>();
    const restSpreads=new Map<string,Map<string,State[]>>();
    const bindsProps=props.size>0||/^[A-Z]/.test(n)||n==='default';
    if(!props.has('children')) props.set('children',children);
    // Solo el objeto rest usado en un spread. Su acceso computado/directo sigue opaco.
    // Una llamada local con parámetro desestructurado no recibe la identidad del
    // objeto; cualquier otro escape, alias o escritura impide certificar el spread.
    function restSpreadSafe(name:string):boolean {
      let safe=true;
      const unwrap=(x:ts.Node):ts.Node=>ts.isParenthesizedExpression(x)||ts.isAsExpression(x)||ts.isTypeAssertionExpression(x)||ts.isNonNullExpression(x)||ts.isSatisfiesExpression(x)?unwrap(x.expression):x;
      const same=(x:ts.Node):boolean=>{x=unwrap(x);return ts.isIdentifier(x)&&x.text===name;};
      const containsRest=(x:ts.Node):boolean=>{
        x=unwrap(x);
        if(same(x))return true;
        if(ts.isPropertyAccessExpression(x))return containsRest(x.expression);
        return x.getChildren(u.ast).some(containsRest);
      };
      // Si el receptor no se puede modelar (coma, condicional, llamada…), su
      // referencia a rest basta para conservar opacidad frente a una escritura.
      const rooted=(x:ts.Node):boolean=>containsRest(unwrap(x));
      const carriesIdentity=(x:ts.Node):boolean=>{
        if(same(x))return true;
        if(ts.isArrowFunction(x)||ts.isFunctionExpression(x))return false; // El recorrido visita su cuerpo.
        if(ts.isPropertyAccessExpression(x)||ts.isElementAccessExpression(x))return false;
        return x.getChildren(u.ast).some(carriesIdentity);
      };
      const visit=(node:ts.Node)=>{
        if(ts.isVariableDeclaration(node)&&node.initializer&&carriesIdentity(node.initializer))safe=false;
        if(ts.isBinaryExpression(node)&&node.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&node.operatorToken.kind<=ts.SyntaxKind.LastAssignment&&(rooted(node.left)||carriesIdentity(node.right)))safe=false;
        if(ts.isDeleteExpression(node)&&rooted(node.expression))safe=false;
        if((ts.isPostfixUnaryExpression(node)||ts.isPrefixUnaryExpression(node))&&[ts.SyntaxKind.PlusPlusToken,ts.SyntaxKind.MinusMinusToken].includes(node.operator)&&rooted(node.operand))safe=false;
        if(ts.isReturnStatement(node)&&node.expression&&same(node.expression))safe=false;
        if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&rooted(node.expression.expression))safe=false;
        if(ts.isCallExpression(node))node.arguments.forEach((arg,i)=>{
          if(!carriesIdentity(arg))return;
          const ref=ts.isIdentifier(node.expression)?u.refs.get(node.expression.text):undefined;
          // React solo compara identidades en la lista de dependencias; el cuerpo
          // del callback también se inspecciona y no queda exento de escrituras.
          if(i===1&&ts.isArrayLiteralExpression(arg)&&ref?.[0]==='externo:react'&&['useEffect','useLayoutEffect'].includes(ref[1])&&ts.isIdentifier(node.expression)) {
            const local=node.expression;
            const imported=u.ast.statements.flatMap(s=>ts.isImportDeclaration(s)&&ts.isStringLiteral(s.moduleSpecifier)&&s.moduleSpecifier.text==='react'&&s.importClause&&!s.importClause.isTypeOnly&&s.importClause.namedBindings&&ts.isNamedImports(s.importClause.namedBindings)?[...s.importClause.namedBindings.elements]:[]).find(e=>!e.isTypeOnly&&e.name.text===local.text);
            if(imported&&sameStableSymbol(u,local,imported.name))return;
          }
          if(!same(arg)){safe=false;return;}
          const callee=ts.isIdentifier(node.expression)?u.defs.get(node.expression.text):undefined;
          if(!callee||!ts.isFunctionDeclaration(callee)||!callee.name||!ts.isIdentifier(node.expression)||!sameStableSymbol(u,node.expression,callee.name)){safe=false;return;}
          const param=callee&&ts.isFunctionDeclaration(callee)?callee.parameters[i]?.name:undefined;
          if(!param||!ts.isObjectBindingPattern(param)||param.elements.some(e=>e.dotDotDotToken||!ts.isIdentifier(e.name)||!!e.propertyName&&ts.isComputedPropertyName(e.propertyName))){safe=false;return;}
          const names=new Set(param.elements.map(e=>e.name.getText(u.ast)));
          // Solo flags leídos como condiciones: no retorno/reenvío/transformación
          // de una contribución JSX escondida en una propiedad desestructurada.
          const flagsOnly=(x:ts.Node)=>{
            if(ts.isIdentifier(x)&&names.has(x.text)) {
              let cursor:ts.Node=x,condition=false;
              while(cursor.parent&&cursor.parent!==callee) {
                const parent=cursor.parent;
                if(ts.isIfStatement(parent)&&parent.expression===cursor){condition=true;break;}
                if(!ts.isParenthesizedExpression(parent)&&!ts.isBinaryExpression(parent)&&!(ts.isPrefixUnaryExpression(parent)&&parent.operator===ts.SyntaxKind.ExclamationToken))break;
                cursor=parent;
              }
              if(!condition)safe=false;
            }
            ts.forEachChild(x,flagsOnly);
          };
          if(callee&&ts.isFunctionDeclaration(callee)&&callee.body)flagsOnly(callee.body);else safe=false;
        });
        ts.forEachChild(node,visit);
      };
      visit(d);return safe;
    }
    function destructure(pattern:ts.ObjectBindingPattern) {
      const staticKey=(e:ts.BindingElement)=>e.propertyName?(ts.isIdentifier(e.propertyName)||ts.isStringLiteral(e.propertyName)?e.propertyName.text:undefined):ts.isIdentifier(e.name)?e.name.text:undefined;
      const removed=pattern.elements.filter(e=>!e.dotDotDotToken).map(staticKey);
      for(const e of pattern.elements) if(ts.isIdentifier(e.name)) {
        if(e.dotDotDotToken) {
          opaquePropObjects.add(e.name.text);
          if(removed.every(k=>k!==undefined)&&restSpreadSafe(e.name.text))restSpreads.set(e.name.text,new Map([...props].filter(([key])=>!removed.includes(key))));
        }
        else propBindings.set(e.name.text,props.get(e.propertyName?.getText(u.ast)??e.name.text)??(e.initializer?expr(e.initializer):[zero()]));
      }
    }
    if(bindsProps&&(ts.isFunctionDeclaration(d)||ts.isArrowFunction(d)||ts.isFunctionExpression(d))) {
      const param=d.parameters[0]?.name;
      if(param&&ts.isObjectBindingPattern(param)) destructure(param);
      else if(param&&ts.isIdentifier(param)) propObjects.add(param.text);
    }
    function value(e:ts.Expression,seen=new Set<string>()):string|boolean|undefined {
      if(ts.isParenthesizedExpression(e)) return value(e.expression,seen);
      if(ts.isStringLiteral(e)) return e.text;
      if(ts.isIdentifier(e)&&locals.has(e.text)&&!seen.has(e.text)) return value(locals.get(e.text)!,new Set([...seen,e.text]));
      if(ts.isCallExpression(e)&&ts.isIdentifier(e.expression)&&u.refs.get(e.expression.text)?.[0]==='externo:next/navigation'&&u.refs.get(e.expression.text)?.[1]==='usePathname') return routeContext;
      if(ts.isCallExpression(e)&&ts.isPropertyAccessExpression(e.expression)&&e.expression.name.text==='replace') {
        const input=value(e.expression.expression,seen),[pattern,replacement]=e.arguments;
        if(typeof input==='string'&&pattern&&pattern.kind===ts.SyntaxKind.RegularExpressionLiteral&&replacement&&ts.isStringLiteral(replacement)) {
          const text=pattern.getText(u.ast),end=text.lastIndexOf('/');return input.replace(new RegExp(text.slice(1,end),text.slice(end+1)),replacement.text);
        }
      }
      if(ts.isBinaryExpression(e)) {
        const l=value(e.left,seen),r=value(e.right,seen);
        if(e.operatorToken.kind===ts.SyntaxKind.QuestionQuestionToken) return l;
        if(l!==undefined&&r!==undefined) {
          if(e.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken)return l===r;
          if(e.operatorToken.kind===ts.SyntaxKind.ExclamationEqualsEqualsToken)return l!==r;
        }
      }
      return undefined;
    }
    function objectProps(e:ts.Expression,seen=new Set<string>()):Map<string,State[]>|undefined {
      if(ts.isParenthesizedExpression(e)||ts.isAsExpression(e)) return objectProps(e.expression,seen);
      if(ts.isIdentifier(e)) {
        if(propObjects.has(e.text)) return new Map(props);
        if(restSpreads.has(e.text)) return new Map(restSpreads.get(e.text)!);
        if(propBindings.has(e.text))return objectShapes.get(propBindings.get(e.text)!);
        if(!constants.has(e.text)||seen.has(e.text)) return;
        const name=e.text,initial=locals.get(name);if(!initial)return;
        // No se demuestra inmutabilidad si el objeto escapa o tiene escrituras locales.
        let unsafe=false;
        const inspect=(node:ts.Node)=>{
          if(ts.isVariableDeclaration(node)&&node.initializer&&ts.isIdentifier(node.initializer)&&node.initializer.text===name)unsafe=true;
          if(ts.isCallExpression(node)&&node.arguments.some(a=>ts.isIdentifier(a)&&a.text===name))unsafe=true;
          if(ts.isBinaryExpression(node)&&node.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&node.operatorToken.kind<=ts.SyntaxKind.LastAssignment&&node.left.getText(u.ast).match(new RegExp(`^${name.replace(/[$]/g,'\\$&')}(?:\\.|\\[|$)`)))unsafe=true;
          if((ts.isDeleteExpression(node)||ts.isPostfixUnaryExpression(node)||ts.isPrefixUnaryExpression(node))&&node.getText(u.ast).includes(name))unsafe=true;
          ts.forEachChild(node,inspect);
        };
        inspect(d);if(unsafe)return;
        return objectProps(initial,new Set([...seen,name]));
      }
      if(!ts.isObjectLiteralExpression(e))return;
      const result=new Map<string,State[]>();
      for(const p of e.properties) {
        if(ts.isSpreadAssignment(p)) {const inner=objectProps(p.expression,seen);if(!inner)return;for(const [k,v] of inner)result.set(k,v);}
        else if(ts.isPropertyAssignment(p)&&!ts.isComputedPropertyName(p.name))result.set(ts.isStringLiteral(p.name)?p.name.text:p.name.getText(u.ast),spreadValue(p.initializer));
        else if(ts.isShorthandPropertyAssignment(p))result.set(p.name.text,expr(p.name));
        else return; // getters, métodos y claves computadas requieren render.
      }
      return result;
    }
    function spreadValue(e:ts.Expression):State[] {return expr(e);}
    function expr(e:ts.Node|undefined):State[] {
      if(!e) return [zero()];
      if(ts.isParenthesizedExpression(e)||ts.isAsExpression(e)||ts.isNonNullExpression(e)||ts.isAwaitExpression(e)) return expr(e.expression);
      if(ts.isJsxFragment(e)) return many(e.children);
      if(ts.isJsxExpression(e)) return expr(e.expression);
      if(ts.isObjectLiteralExpression(e)) {const state=[zero()],shape=objectProps(e);if(shape)objectShapes.set(state,shape);return state;}
      if((ts.isPropertyAccessExpression(e)||ts.isElementAccessExpression(e))&&ts.isIdentifier(e.expression)&&opaquePropObjects.has(e.expression.text)) return [{...zero(),unknown:[`rest de props no resuelto:${key}`]}];
      if(ts.isPropertyAccessExpression(e)&&ts.isIdentifier(e.expression)&&propObjects.has(e.expression.text)) return props.get(e.name.text)??[zero()];
      if(ts.isPropertyAccessExpression(e)&&ts.isIdentifier(e.expression)&&propBindings.has(e.expression.text)) {
        const shape=objectShapes.get(propBindings.get(e.expression.text)!);
        if(shape)return shape.get(e.name.text)??[zero()];
      }
      if(ts.isElementAccessExpression(e)&&ts.isIdentifier(e.expression)&&propObjects.has(e.expression.text)) {
        if(ts.isStringLiteral(e.argumentExpression)) return props.get(e.argumentExpression.text)??[zero()];
        return [{...zero(),unknown:[`prop computada:${key}`]}];
      }
      if(ts.isIdentifier(e)) {
        if(propBindings.has(e.text)) return propBindings.get(e.text)!;
        if(e.text==='children') return children;
        const v=locals.get(e.text);
        if(v&&ts.isObjectLiteralExpression(v)) {
          const shape=objectProps(e);if(!shape)return [{...zero(),unknown:[`objeto local no resuelto:${key}:${e.text}`]}];
          const state=[zero()];objectShapes.set(state,shape);return state;
        }
        if(v&&v!==e) {locals.delete(e.text);const r=expr(v);locals.set(e.text,v);return r;}
        return [zero()];
      }
      if(ts.isConditionalExpression(e)) {const known=value(e.condition);return typeof known==='boolean'?expr(known?e.whenTrue:e.whenFalse):branch(expr(e.whenTrue),expr(e.whenFalse),`${key}?${compact(e.condition.getText(u.ast))}`);}
      if(ts.isBinaryExpression(e)&&[ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(e.operatorToken.kind)) return e.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken?branch(expr(e.right),[zero()],`${key}?${compact(e.left.getText(u.ast))}`):branch(expr(e.left),expr(e.right),`${key}?${compact(e.left.getText(u.ast))}`);
      if(ts.isJsxElement(e)||ts.isJsxSelfClosingElement(e)) {
        const open=ts.isJsxElement(e)?e.openingElement:e,tag=open.tagName.getText(u.ast);
        const kids=ts.isJsxElement(e)?many(e.children):[zero()];
        if(tag==='h1') return combine([{...zero(),titles:[ids.get(e)??`${key}#h1`]}],kids);
        if(/^[a-z]/.test(tag)||['Fragment','Suspense','React.Fragment'].includes(tag)) return kids;
        const passed=new Map<string,State[]>();let opaque=false;
        for(const a of open.attributes.properties) {
          if(ts.isJsxAttribute(a)) {
            const values=a.initializer&&ts.isJsxExpression(a.initializer)?expr(a.initializer):[zero()];
            passed.set(a.name.getText(u.ast),objectShapes.has(values)||values.some(s=>s.titles.length||s.unknown.length)?values:[zero()]);
          }
          else {const spread=objectProps(a.expression);if(spread)for(const [k,v] of spread)passed.set(k,v);else opaque=true;}
        }
        if(ts.isJsxElement(e)&&e.children.some(c=>!ts.isJsxText(c)||c.text.trim())) passed.set('children',kids);
        const r=component(f,tag,next,kids,false,passed);
        if(opaque) return r.map(s=>({...s,unknown:[...s.unknown,`spread no resuelto:${key}->${tag}`]}));
        // Un componente opaco puede mostrar children: se conserva su contribución literal.
        return binding(f,tag)?r:kids;
      }
      if(ts.isCallExpression(e)) {
        if(ts.isPropertyAccessExpression(e.expression)&&e.expression.name.text==='map') {
          const cb=e.arguments[0]; if(cb&&(ts.isArrowFunction(cb)||ts.isFunctionExpression(cb))) {
            const r=ts.isBlock(cb.body)?stmts([...cb.body.statements]):expr(cb.body);
            if(r.some(s=>s.titles.length)) return r.map(s=>({...s,unknown:[...s.unknown,`repetición:${key}`]}));
          }
        }
        const rendered=e.arguments.flatMap(a=>expr(a));
        if(rendered.some(s=>s.titles.length||s.unknown.length)) return [{...zero(),unknown:[`prop o JSX transformado por llamada:${key}`]}];
        if(ts.isIdentifier(e.expression)&&binding(f,e.expression.text)) return component(f,e.expression.text,next);
      }
      return [zero()];
    }
    function many(nodes:readonly ts.Node[]):State[] {return nodes.reduce<State[]>((acc,c)=>combine(acc,expr(c)),[zero()]);}
    function stmts(ss:ts.Statement[]):State[] {
      if(!ss.length) return [zero()];
      const [s,...tail]=ss;
      if(ts.isReturnStatement(s)) return expr(s.expression);
      if(ts.isVariableStatement(s)) for(const v of s.declarationList.declarations) {
        if(ts.isIdentifier(v.name)&&v.initializer) {locals.set(v.name.text,v.initializer);if(s.declarationList.flags&ts.NodeFlags.Const)constants.add(v.name.text);if(ts.isIdentifier(v.initializer)&&propObjects.has(v.initializer.text)) propObjects.add(v.name.text);}
        if(ts.isObjectBindingPattern(v.name)&&v.initializer&&ts.isIdentifier(v.initializer)&&propObjects.has(v.initializer.text)) destructure(v.name);
      }
      if(ts.isIfStatement(s)) {
        const block=(x:ts.Statement)=>ts.isBlock(x)?[...x.statements]:[x];
        const known=value(s.expression);
        if(typeof known==='boolean') return stmts([...(known?block(s.thenStatement):s.elseStatement?block(s.elseStatement):[]),...tail]);
        return branch(stmts([...block(s.thenStatement),...tail]),stmts([...(s.elseStatement?block(s.elseStatement):[]),...tail]),`${key}?${compact(s.expression.getText(u.ast))}`);
      }
      if(ts.isSwitchStatement(s)) return s.caseBlock.clauses.flatMap(c=>stmts([...c.statements,...tail]).map(v=>({...v,guards:[...v.guards,`${key}?switch:${ts.isCaseClause(c)?compact(c.expression.getText(u.ast)):'default'}`]})));
      if(ts.isBlock(s)) return stmts([...s.statements,...tail]);
      // try/catch con UI y construcciones no soportadas se marcan para revisión, nunca se ejecutan.
      if(ts.isTryStatement(s)) {
        const inside=(node:ts.Node):boolean=>ts.isReturnStatement(node)||node.getChildren(u.ast).some(inside);
        if(inside(s)) return [{...zero(),unknown:[`try con retorno:${key}`]}];
      }
      return stmts(tail);
    }
    if(ts.isFunctionDeclaration(d)||ts.isArrowFunction(d)||ts.isFunctionExpression(d)) return d.body?(ts.isBlock(d.body)?stmts([...d.body.statements]):expr(d.body)):[zero()];
    if(ts.isCallExpression(d)) return [{...zero(),unknown:[`componente construido por llamada:${key}`]}];
    return expr(d);
  }
  const pages=[...sources.keys()].filter(f=>/\/(page|layout|error|not-found|default)\.tsx$/.test(f)||f.endsWith('/DiplomaPrint.tsx')).sort();
  const routes=pages.map(file=>{
    const route=file.replace(/^app/,'').replace(/\/\([^/]+\)/g,'').replace(/\/page\.tsx$/,'');
    routeContext=file.includes('/@')?undefined:route;
    const layouts:string[]=[]; let dir=dirname(file).replaceAll('\\','/');
    while(dir.startsWith('app/studio')) {const f=`${dir}/layout.tsx`;if(sources.has(f))layouts.unshift(f);dir=dirname(dir).replaceAll('\\','/');}
    const special=file.endsWith('/DiplomaPrint.tsx');
    let states=special?['VariantA','VariantB','VariantC','VariantD'].flatMap(n=>component(file,n,new Set()).map(s=>({...s,guards:[...s.guards,`diploma:${n}`]}))):component(file,'default',new Set());
    if(file.endsWith('/page.tsx')) for(const l of layouts.slice().reverse()) states=component(l,'default',new Set(),states);
    const u=unit(file)!;
    const redirectOnly=!/return\s*[(<]|return\s+\w/.test(u.ast.text)&&/\bredirect\s*\(/.test(u.ast.text);
    const classification=special?'impresión: cuatro variantes alternativas':file.endsWith('/layout.tsx')?'layout':/\/(error|not-found)\.tsx$/.test(file)?'estado de error':file.includes('/@')?'slot':nextNotFoundOnly(u.ast)?'notFound sin UI':redirectOnly?'redirect sin UI':file.includes('/(auth)/')?'autenticación':file.includes('/(panel)/')?'panel embebido':'módulo';
    return {file,route,classification,layouts,states:unique(states)};
  });
  const canonicalImplementation=unit(canon)?component(canon,'EncabezadoPagina',new Set(),[zero()],true):[];
  const sourceDigest=createHash('sha256').update(JSON.stringify([...sources].sort(([a],[b])=>a.localeCompare(b)).map(([f,s])=>[f,s.replace(/\r\n/g,'\n')]))).digest('hex');
  return {tsxInspected:sources.size,sites,routes,canonicalImplementation,sourceDigest};
}
export type Inventory=ReturnType<typeof inventory>;
export function snapshot(data:Inventory) {
  const pending=data.sites.filter(s=>s.kind==='literal'&&s.file!==canon).map(s=>s.id).sort();
  const screens=Object.fromEntries(data.routes.filter(r=>!['layout','redirect sin UI','notFound sin UI'].includes(r.classification)).map(r=>[r.file,{
    classification:r.classification,
    scenarios:Object.fromEntries(r.states.map(s=>[s.guards.slice().sort().join('|')||'principal',{titles:s.titles.length,origins:s.titles,canonical:s.canonical,unknown:s.unknown}])),
  }]));
  return {schemaVersion:1,base:'13f4609161a26886b906058b885028f445072037',pending,screens};
}
export function check(data:Inventory,baseline:ReturnType<typeof snapshot>,previousBaseline=baseline):string[] {
  const errors:string[]=[]; const current=snapshot(data),allowed=new Set(baseline.pending);
  if(!data.canonicalImplementation.length||data.canonicalImplementation.some(s=>s.titles.length!==1||s.unknown.length)) errors.push('CANONICO_INVALIDO EncabezadoPagina debe conservar exactamente un h1');
  for(const id of baseline.pending) if(!previousBaseline.pending.includes(id)) errors.push(`BASELINE_AMPLIADA ${id}`);
  for(const id of current.pending) if(!allowed.has(id)) errors.push(`ALTA_LITERAL ${id}`);
  // La lista se actualiza al retirar deuda: un ID obsoleto no puede quedar como crédito reutilizable.
  for(const id of baseline.pending) if(!current.pending.includes(id)) errors.push(`BAJA_POR_RECONCILIAR ${id}`);
  for(const [file,screen] of Object.entries(current.screens)) {
    const previous=previousBaseline.screens[file];
    for(const [scenario,state] of Object.entries(screen.scenarios)) {
      const before=previous?.scenarios[scenario];
      if(state.titles>1) {
        const remaining=[...(before?.origins??[])];
        if(state.origins.some(id=>{const at=remaining.indexOf(id);if(at<0)return true;remaining.splice(at,1);return false;})) errors.push(`SEGUNDO_H1_NUEVO ${file} ${scenario}`);
      }
      if(state.unknown.some(id=>!before?.unknown.includes(id))) errors.push(`RENDER_REQUERIDO ${file} ${scenario}`);
      if(state.titles>Math.max(1,before?.titles??1)) errors.push(`SEGUNDO_H1 ${file} ${scenario}`);
      if(state.titles<(before?.titles?1:0)||(!before&&state.titles===0)) errors.push(`TITULO_PERDIDO ${file} ${scenario}`);
      if(state.canonical<(before?.canonical??0)) errors.push(`DELEGACION_PERDIDA ${file} ${scenario}`);
      if(!before&&state.canonical===0&&screen.classification==='módulo') errors.push(`PENDIENTE_NUEVO ${file} ${scenario}`);
    }
  }
  if(JSON.stringify(current.screens)!==JSON.stringify(baseline.screens)) errors.push('ESCENARIOS_POR_RECONCILIAR actualizar matriz y escenarios con evidencia; no ampliar deuda');
  return errors;
}
export const baselineDigest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
type AnalysisMigration={previousSha256:string;currentSha256:string;changedRoutes:string[]};
export function applyAnalysisMigration(previous:ReturnType<typeof snapshot>,current:ReturnType<typeof snapshot>,migration:AnalysisMigration) {
  if(baselineDigest(previous)!==migration.previousSha256||baselineDigest(current)!==migration.currentSha256) return previous;
  const changed=Object.keys(current.screens).filter(k=>JSON.stringify(current.screens[k])!==JSON.stringify(previous.screens[k])).sort();
  if(JSON.stringify(changed)!==JSON.stringify(migration.changedRoutes.slice().sort())) return previous;
  // Solo la reinterpretación certificada de escenarios; pendientes conserva el ratchet anterior.
  return {...previous,screens:{...previous.screens,...Object.fromEntries(changed.map(k=>[k,current.screens[k]]))}};
}
export function matrix(data:Inventory):string {
  return '# SDD-0688 · Matriz AST de encabezados\n\nGenerada con TypeScript; escenarios estáticos posibles, no renders observados. Las filas de layout, error e impresión son superficies auxiliares, no URLs adicionales. Ver [alcance y límites](encabezados-contrato.md).\n\n| Ruta o superficie | Archivo | Clase | h1 posibles | Canónicos posibles | Layouts | Revisión de render |\n|---|---|---|---|---|---|---|\n'+data.routes.map(r=>`| ${r.route} | ${r.file} | ${r.classification} | ${[...new Set(r.states.map(s=>s.titles.length))].sort().join(', ')} | ${[...new Set(r.states.map(s=>s.canonical))].sort().join(', ')} | ${r.layouts.join('<br>')} | ${[...new Set(r.states.flatMap(s=>s.unknown))].join('; ')||'Ver límites del contrato'} |`).join('\n')+'\n';
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
  const data=inventory(root),base=resolve(root,'docs/specs/0688-rebrand-simetria-pantallas/encabezados-pendientes.json');
  if(process.argv.includes('--inventario')) console.log(JSON.stringify(data,null,2));
  else if(process.argv.includes('--escribir-matriz')) writeFileSync(resolve(root,'docs/specs/0688-rebrand-simetria-pantallas/encabezados-matriz.md'),matrix(data));
  else {
    const baseline=JSON.parse(readFileSync(base,'utf8'));
    let previous=baseline;
    const manifest='docs/specs/0688-rebrand-simetria-pantallas/encabezados-pendientes.json';
    const git=(args:string[])=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']});
    if(process.env.QA_ENCABEZADOS_BASE) previous=JSON.parse(git(['show',`${process.env.QA_ENCABEZADOS_BASE}:${manifest}`]));
    else {
        const revisions=git(['log','-2','--format=%H','--',manifest]).trim().split(/\r?\n/).filter(Boolean);
        for(const ref of revisions) {
          const candidate=JSON.parse(git(['show',`${ref}:${manifest}`]));
          previous=candidate;
          if(JSON.stringify(candidate.pending)!==JSON.stringify(baseline.pending)||JSON.stringify(candidate.screens)!==JSON.stringify(baseline.screens)) break;
        }
    }
    const migration=JSON.parse(readFileSync(resolve(root,'docs/specs/0688-rebrand-simetria-pantallas/encabezados-analisis-props.json'),'utf8'));
    previous=applyAnalysisMigration(previous,baseline,migration);
    const errors=check(data,baseline,previous);console.log(`AST: ${data.tsxInspected} TSX; ${data.sites.filter(s=>s.kind==='literal').length} h1; ${data.sites.filter(s=>s.kind==='canonical').length} canónicos; ${data.routes.length} entradas de matriz`);errors.forEach(e=>console.error(e));process.exitCode=errors.length?1:0;
  }
}
