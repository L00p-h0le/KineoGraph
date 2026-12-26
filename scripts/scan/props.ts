import ts from "typescript"
import type { Prop } from "../../lib/types.ts"
import { plain } from "./find.ts"

export type Read = { exportName: string; isDefault: boolean; props: Prop[]; inheritsHtml: boolean }

export function createProgram(files: string[]) {
  return ts.createProgram(files, {
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    allowImportingTsExtensions: true,
  })
}

const external = (node: ts.Node) => node.getSourceFile().fileName.includes("/node_modules/")

type Value = { value: unknown } | undefined

/** Works out a value written in code, without running it. Undefined when it cannot. */
function evaluate(checker: ts.TypeChecker, node: ts.Expression, depth = 0): Value {
  const next = (n: ts.Expression) => evaluate(checker, n, depth + 1)
  if (depth > 20) return
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return next(node.expression)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return { value: node.text }
  if (ts.isNumericLiteral(node)) return { value: Number(node.text) }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return { value: true }
  if (node.kind === ts.SyntaxKind.FalseKeyword) return { value: false }
  if (node.kind === ts.SyntaxKind.NullKeyword) return { value: null }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) {
    const inner = next(node.operand)
    return inner && typeof inner.value === "number" ? { value: -inner.value } : undefined
  }
  if (ts.isArrayLiteralExpression(node)) {
    const items = node.elements.map(next)
    return items.every((i) => i !== undefined) ? { value: items.map((i) => i.value) } : undefined
  }
  if (ts.isObjectLiteralExpression(node)) {
    const out: Record<string, unknown> = {}
    for (const p of node.properties) {
      if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) return
      const inner = next(p.initializer)
      if (!inner) return
      out[p.name.text] = inner.value
    }
    return { value: out }
  }
  if (ts.isIdentifier(node)) {
    let symbol = checker.getSymbolAtLocation(node)
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
    const declared = symbol?.valueDeclaration
    if (declared && ts.isVariableDeclaration(declared) && declared.initializer && ts.getCombinedNodeFlags(declared) & ts.NodeFlags.Const)
      return next(declared.initializer)
  }
  if (ts.isPropertyAccessExpression(node)) {
    const owner = next(node.expression)?.value
    if (owner && typeof owner === "object" && node.name.text in owner) return { value: (owner as Record<string, unknown>)[node.name.text] }
  }
}

/** Unwraps memo(), forwardRef() and names until it reaches the function itself. */
function functionOf(checker: ts.TypeChecker, node: ts.Node | undefined, depth = 0): ts.SignatureDeclaration | undefined {
  if (!node || depth > 10) return
  if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) return node
  if (ts.isVariableDeclaration(node)) return functionOf(checker, node.initializer, depth + 1)
  if (ts.isCallExpression(node)) return functionOf(checker, node.arguments[0], depth + 1)
  if (ts.isExportAssignment(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return functionOf(checker, node.expression, depth + 1)
  if (ts.isIdentifier(node)) {
    let symbol = checker.getSymbolAtLocation(node)
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
    return functionOf(checker, symbol?.valueDeclaration, depth + 1)
  }
}

/** Defaults written as `({ size = 2 })`, or as `const { size = 2 } = props` in the body. */
function defaultsOf(fn: ts.SignatureDeclaration | undefined) {
  const out = new Map<string, ts.Expression>()
  const take = (pattern: ts.ObjectBindingPattern) => {
    for (const item of pattern.elements) {
      const name = item.propertyName ?? item.name
      if (item.initializer && ts.isIdentifier(name)) out.set(name.text, item.initializer)
    }
  }
  const first = fn?.parameters[0]?.name
  if (first && ts.isObjectBindingPattern(first)) take(first)
  const body = fn && "body" in fn ? (fn.body as ts.Node | undefined) : undefined
  if (first && ts.isIdentifier(first) && body && ts.isBlock(body))
    for (const line of body.statements)
      if (ts.isVariableStatement(line))
        for (const d of line.declarationList.declarations)
          if (ts.isObjectBindingPattern(d.name) && d.initializer && ts.isIdentifier(d.initializer) && d.initializer.text === first.text) take(d.name)
  return out
}

export function readProps(program: ts.Program, file: string, folder: string): Read | { error: string } {
  const checker = program.getTypeChecker()
  const source = program.getSourceFile(file)!
  const module = checker.getSymbolAtLocation(source)
  const fileName = file.split(/[\\/]/).pop()!.replace(/\.tsx$/, "")

  const candidates = (module ? checker.getExportsOfModule(module) : []).flatMap((exported) => {
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0]
    if (!declaration || !(symbol.flags & (ts.SymbolFlags.Value | ts.SymbolFlags.Alias))) return []
    const isDefault = exported.name === "default"
    if (!isDefault && !/^[A-Z]/.test(exported.name)) return []
    const type = checker.getTypeOfSymbol(symbol)
    const built = type.getConstructSignatures()[0]
    const signature = type.getCallSignatures()[0] ?? (built?.getReturnType().getProperty("render") ? built : undefined)
    if (!signature) return []
    const fn = functionOf(checker, declaration)
    const own = fn && (ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) ? fn.name?.text : undefined
    const written = ts.isExportAssignment(declaration) && ts.isIdentifier(declaration.expression) ? declaration.expression.text : undefined
    const name = isDefault ? (written ?? own ?? (symbol.name !== "default" ? symbol.name : pascal(fileName === "index" ? folder : fileName))) : exported.name
    return [{ name, isDefault, signature, fn, declaration }]
  })
  if (!candidates.length) return { error: "No component is exported from this file. Export a function whose name starts with a capital letter." }

  const wanted = [plain(fileName), plain(folder)]
  const named = candidates.filter((c) => !c.isDefault && wanted.includes(plain(c.name)))
  const chosen = named[0] ?? candidates.find((c) => c.isDefault) ?? (candidates.length === 1 ? candidates[0] : undefined)
  if (!chosen)
    return { error: `It could be any of these: ${candidates.map((c) => c.name).join(", ")}. Name one after the file, or make one the default export.` }

  const parameter = chosen.signature.parameters[0]
  const props: Prop[] = []
  let inheritsHtml = false
  if (parameter) {
    const defaults = defaultsOf(chosen.fn)
    const describe = (symbol: ts.Symbol, path: string, known: Value, written?: string): Prop => {
      const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(symbol, chosen.declaration))
      const choices = type.isUnion() ? type.types : [type]
      const isChoice = choices.every((t) => t.isStringLiteral() || t.isNumberLiteral())
      const members = checker.getPropertiesOfType(type).filter((p) => p.declarations?.some((d) => !external(d)))
      const kind: Prop["kind"] =
        type.flags & ts.TypeFlags.BooleanLike ? "boolean"
        : isChoice ? "choice"
        : type.flags & ts.TypeFlags.Number ? "number"
        : type.flags & ts.TypeFlags.String ? "text"
        : type.getCallSignatures().length ? "function"
        : type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection) && members.length && !checker.isArrayLikeType(type) ? "object"
        : "other"
      const tag = symbol.getJsDocTags(checker).find((t) => t.name === "default")?.text?.map((t) => t.text).join("")
      return {
        path,
        type: checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | (isChoice ? ts.TypeFormatFlags.InTypeAlias : 0)),
        required: !(symbol.flags & ts.SymbolFlags.Optional),
        description: ts.displayPartsToString(symbol.getDocumentationComment(checker)) || undefined,
        kind,
        options: isChoice ? choices.map((t) => (t as ts.StringLiteralType | ts.NumberLiteralType).value) : undefined,
        default: known?.value,
        defaultText: written ?? tag ?? (known ? JSON.stringify(known.value) : undefined),
      }
    }
    for (const symbol of checker.getPropertiesOfType(checker.getTypeOfSymbolAtLocation(parameter, chosen.declaration))) {
      const outside = symbol.declarations?.filter(external) ?? []
      if (outside.length && outside.length === symbol.declarations?.length) {
        inheritsHtml ||= outside.some((d) => ts.isInterfaceDeclaration(d.parent) && /(HTML|SVG|DOM|Aria)Attributes$/.test(d.parent.name.text))
        continue
      }
      const written = defaults.get(symbol.name)
      const known = written && evaluate(checker, written)
      const prop = describe(symbol, symbol.name, known, written?.getText())
      props.push(prop)
      if (prop.kind !== "object") continue
      const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(symbol, chosen.declaration))
      for (const inner of checker.getPropertiesOfType(type).filter((p) => p.declarations?.some((d) => !external(d)))) {
        const owner = known?.value as Record<string, unknown> | undefined
        props.push(describe(inner, `${symbol.name}.${inner.name}`, owner && inner.name in owner ? { value: owner[inner.name] } : undefined))
      }
    }
  }
  return { exportName: chosen.name, isDefault: chosen.isDefault, props, inheritsHtml }
}

const pascal = (name: string) => name.replace(/(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, __, c: string) => c.toUpperCase())
