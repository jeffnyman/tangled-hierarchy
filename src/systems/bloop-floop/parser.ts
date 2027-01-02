import { err, ok, type Result } from '../shared/result'
import type { Block, Expression, Language, Procedure, Program, Statement, Target } from './ast'
import {
  describeToken,
  tokenize,
  type Keyword,
  type Position,
  type Punctuation,
  type SyntaxProblem,
  type Token,
} from './lexer'

/** Thrown inside the parser and turned into a result at the edge. */
class Problem extends Error {
  readonly position: Position

  constructor(position: Position, message: string) {
    super(message)
    this.position = position
  }
}

type ValueType = 'number' | 'truth'

/** What's in scope while one procedure is being read. */
interface Scope {
  readonly name: string
  readonly parameters: readonly string[]
  readonly isTest: boolean
  /** Every block number used so far in this procedure. */
  readonly used: Set<number>
  /** The blocks currently open, outermost first, and whether each is the body of a loop. */
  readonly open: { readonly number: number; readonly isLoop: boolean }[]
}

/**
 * Reads a program, or explains the first thing wrong with it.
 *
 * This checks a good deal more than grammar. By the time a program comes
 * out of here, every block is properly closed, every QUIT and ABORT names
 * a block it's actually inside, every procedure it calls was defined
 * earlier, and numbers and YES/NO answers are never mixed up. That leaves
 * very little that can go wrong while it runs.
 */
export function parse(source: string, language: Language): Result<Program, SyntaxProblem> {
  const tokens = tokenize(source)
  if (!tokens.ok) return tokens

  try {
    return ok(new Parser(tokens.value, language).program())
  } catch (problem) {
    if (problem instanceof Problem) {
      return err({ position: problem.position, message: problem.message })
    }
    throw problem
  }
}

class Parser {
  private index = 0
  private readonly defined: Procedure[] = []
  private readonly tokens: readonly Token[]
  private readonly language: Language

  constructor(tokens: readonly Token[], language: Language) {
    this.tokens = tokens
    this.language = language
  }

  private get token(): Token {
    const token = this.tokens[this.index] ?? this.tokens[this.tokens.length - 1]
    if (!token) throw new Error('A token list always ends with an end token.')
    return token
  }

  private atEnd(): boolean {
    return this.token.kind === 'end'
  }

  private isKeyword(word: Keyword, token: Token = this.token): boolean {
    return token.kind === 'keyword' && token.word === word
  }

  private isSymbol(symbol: Punctuation, token: Token = this.token): boolean {
    return token.kind === 'punctuation' && token.symbol === symbol
  }

  private fail(message: string, position: Position = this.token.position): never {
    throw new Problem(position, message)
  }

  private keyword(word: Keyword, context: string): Position {
    const token = this.token
    if (!this.isKeyword(word)) {
      this.fail(`${context}, there should be ${word}. Instead there's ${describeToken(token)}.`)
    }
    this.index += 1
    return token.position
  }

  private symbol(symbol: Punctuation, context: string): Position {
    const token = this.token
    if (!this.isSymbol(symbol)) {
      this.fail(`${context}, there should be "${symbol}". Instead there's ${describeToken(token)}.`)
    }
    this.index += 1
    return token.position
  }

  private blockNumber(context: string): number {
    const token = this.token
    if (token.kind !== 'number') {
      return this.fail(`${context}, there should be a block number. Instead there's ${describeToken(token)}.`)
    }
    this.index += 1
    return Number(token.value)
  }

  program(): Program {
    if (this.atEnd()) {
      this.fail('There is no program here yet. A program is one or more procedures, each starting with DEFINE PROCEDURE.')
    }

    while (!this.atEnd()) {
      this.defined.push(this.procedure())
    }

    return { language: this.language, procedures: this.defined }
  }

  private procedure(): Procedure {
    const position = this.token.position

    if (!this.isKeyword('DEFINE')) {
      this.fail(`A procedure starts with DEFINE PROCEDURE. Instead there's ${describeToken(this.token)}.`)
    }
    this.index += 1
    this.keyword('PROCEDURE', 'After DEFINE')

    const nameToken = this.token
    if (nameToken.kind !== 'quoted') {
      return this.fail(
        `After DEFINE PROCEDURE, there should be the procedure's name in quotation marks, as in DEFINE PROCEDURE "MINUS". Instead there's ${describeToken(nameToken)}.`,
      )
    }
    this.index += 1
    const name = nameToken.name

    if (this.defined.some((procedure) => procedure.name === name)) {
      this.fail(`There's already a procedure called ${name}. Each one needs its own name.`, nameToken.position)
    }

    this.symbol('[', `After the name ${name}`)
    const parameters: string[] = []

    while (!this.isSymbol(']')) {
      const parameter = this.token
      if (parameter.kind !== 'name' || parameter.name.endsWith('?') || parameter.name.includes('-')) {
        return this.fail(
          `A parameter is a plain name like N or M. Instead there's ${describeToken(parameter)}.`,
        )
      }
      if (parameters.includes(parameter.name)) {
        this.fail(`${name} has two parameters called ${parameter.name}. Each one needs its own name.`)
      }
      parameters.push(parameter.name)
      this.index += 1
      if (!this.isSymbol(']')) this.symbol(',', 'Between parameters')
    }

    this.symbol(']', 'After the parameters')
    this.symbol(':', `After ${name}'s parameters`)

    const scope: Scope = { name, parameters, isTest: name.endsWith('?'), used: new Set(), open: [] }
    const body = this.block(scope, false)

    if (!this.isSymbol('.')) {
      this.fail(
        `A procedure ends with a period after its last END, as in BLOCK ${body.number}: END. Instead there's ${describeToken(this.token)}.`,
      )
    }
    this.index += 1

    return { name, parameters, isTest: scope.isTest, body, position }
  }

  private block(scope: Scope, isLoop: boolean): Block {
    const position = this.token.position

    if (!this.isKeyword('BLOCK')) {
      this.fail(`There should be a block here, starting with BLOCK and a number. Instead there's ${describeToken(this.token)}.`)
    }
    this.index += 1

    const number = this.blockNumber('After BLOCK')

    if (scope.used.has(number)) {
      this.fail(
        `${scope.name} already has a BLOCK ${number}. Every block in a procedure needs its own number, so that QUIT and ABORT can say which one they mean.`,
        position,
      )
    }
    scope.used.add(number)

    this.symbol(':', `After BLOCK ${number}`)
    this.keyword('BEGIN', `After BLOCK ${number}:`)

    scope.open.push({ number, isLoop })
    const statements: Statement[] = []

    for (;;) {
      if (this.atEnd()) {
        this.fail(`The program stops before BLOCK ${number} is closed. It needs a BLOCK ${number}: END.`)
      }

      // BLOCK n: END closes this block. BLOCK n: BEGIN can't appear here on
      // its own, since a nested block always follows a LOOP, MU-LOOP, or IF.
      if (this.isKeyword('BLOCK')) {
        const after = this.tokens[this.index + 3]
        if (after && this.isKeyword('END', after)) break
        this.fail(
          'A block inside another block has to follow a LOOP, a MU-LOOP, or an IF. This one is on its own.',
        )
      }

      statements.push(this.statement(scope))
    }

    const end = this.token.position
    this.index += 1
    const closing = this.blockNumber('After BLOCK')

    if (closing !== number) {
      this.fail(
        `This END says BLOCK ${closing}, but the block it closes began as BLOCK ${number}. Blocks have to be closed in the reverse of the order they were opened.`,
        end,
      )
    }

    this.symbol(':', `After BLOCK ${number}`)
    this.keyword('END', `After BLOCK ${number}:`)
    scope.open.pop()

    return { number, statements, position, end }
  }

  /** A block that's the body of a loop or the consequence of an IF. The semicolon after it is optional. */
  private nestedBlock(scope: Scope, isLoop: boolean): Block {
    const block = this.block(scope, isLoop)
    if (this.isSymbol(';')) this.index += 1
    return block
  }

  private statement(scope: Scope): Statement {
    const token = this.token
    const { position } = token

    if (this.isKeyword('LOOP')) {
      this.index += 1
      let atMost = false

      if (this.isKeyword('AT')) {
        this.index += 1
        this.keyword('MOST', 'After LOOP AT')
        atMost = true
      }

      const count = this.expression(scope)
      this.requireType(count, 'number', scope, 'A loop needs a number of times to run')
      this.keyword('TIMES', 'After the number of times a loop runs')
      this.symbol(':', 'After TIMES')

      return { kind: 'loop', atMost, count, body: this.nestedBlock(scope, true), position }
    }

    if (this.isKeyword('MU-LOOP')) {
      if (this.language === 'bloop') {
        this.fail(
          "MU-LOOP isn't part of BlooP. It's the one thing FlooP adds: a loop with no limit on how many times it runs. Switch the language to FlooP to use it.",
        )
      }
      this.index += 1
      this.symbol(':', 'After MU-LOOP')
      return { kind: 'mu-loop', body: this.nestedBlock(scope, true), position }
    }

    if (this.isKeyword('IF')) {
      this.index += 1
      const condition = this.condition(scope)
      this.symbol(',', 'After the condition of an IF')
      this.keyword('THEN', 'After the comma in an IF')
      this.symbol(':', 'After THEN')

      const thenPosition = this.token.position
      const then: Statement = this.isKeyword('BLOCK')
        ? { kind: 'block', block: this.nestedBlock(scope, false), position: thenPosition }
        : this.statement(scope)

      return { kind: 'if', condition, then, position }
    }

    if (this.isKeyword('QUIT')) {
      this.index += 1
      this.keyword('BLOCK', 'After QUIT')
      const block = this.blockNumber('After QUIT BLOCK')

      if (!scope.open.some((open) => open.number === block)) {
        this.fail(
          `QUIT BLOCK ${block} has to be somewhere inside BLOCK ${block}. It jumps to the end of that block, and you can't jump to the end of a block you aren't in.`,
          position,
        )
      }

      this.symbol(';', `After QUIT BLOCK ${block}`)
      return { kind: 'quit', block, position }
    }

    if (this.isKeyword('ABORT')) {
      this.index += 1
      this.keyword('LOOP', 'After ABORT')
      const block = this.blockNumber('After ABORT LOOP')
      const target = scope.open.find((open) => open.number === block)

      if (!target) {
        this.fail(
          `ABORT LOOP ${block} has to be somewhere inside BLOCK ${block}. It stops the loop whose body is that block.`,
          position,
        )
      }
      if (!target.isLoop) {
        this.fail(
          `BLOCK ${block} isn't the body of a loop, so there's no loop for ABORT LOOP ${block} to stop. To leave an ordinary block early, use QUIT BLOCK ${block}.`,
          position,
        )
      }

      this.symbol(';', `After ABORT LOOP ${block}`)
      return { kind: 'abort', block, position }
    }

    if (this.isKeyword('OUTPUT') || this.isKeyword('CELL')) {
      const target = this.target()
      this.symbol('<=', 'After the thing being assigned to')
      const value = this.expression(scope)

      if (target.kind === 'cell') {
        this.requireType(value, 'number', scope, 'A CELL can only hold a number')
      } else if (scope.isTest) {
        this.requireType(
          value,
          'truth',
          scope,
          `${scope.name} ends in a question mark, so its OUTPUT has to be YES or NO`,
        )
      } else {
        this.requireType(
          value,
          'number',
          scope,
          `${scope.name} doesn't end in a question mark, so its OUTPUT has to be a number`,
        )
      }

      this.symbol(';', 'At the end of an assignment')
      return { kind: 'assign', target, value, position }
    }

    return this.fail(
      `A statement starts with CELL, OUTPUT, LOOP, ${this.language === 'floop' ? 'MU-LOOP, ' : ''}IF, QUIT, or ABORT. Instead there's ${describeToken(token)}.`,
    )
  }

  private target(): Target {
    if (this.isKeyword('OUTPUT')) {
      this.index += 1
      return { kind: 'output' }
    }
    this.index += 1
    return { kind: 'cell', index: this.cellIndex() }
  }

  private cellIndex(): number {
    this.symbol('(', 'After CELL')
    const token = this.token

    if (token.kind !== 'number') {
      return this.fail(
        `A CELL is picked out by a plain number written in the program, as in CELL(0). Instead there's ${describeToken(token)}.`,
      )
    }

    this.index += 1
    this.symbol(')', 'After a CELL number')
    return Number(token.value)
  }

  /** What goes between IF and the comma: one test, or several combined inside braces. */
  private condition(scope: Scope): Expression {
    if (this.isSymbol('{')) return this.braced(scope)

    if (this.isKeyword('NOT')) {
      this.fail('NOT, AND, and OR only work inside braces, as in IF {NOT ...}, THEN:.')
    }

    const condition = this.test(scope)

    if (this.isKeyword('AND') || this.isKeyword('OR')) {
      this.fail('To combine tests with AND or OR, put the whole combination inside braces: { ... AND ... }.')
    }

    return condition
  }

  private braced(scope: Scope): Expression {
    this.symbol('{', 'At the start of a combined condition')
    const inside = this.either(scope)
    this.symbol('}', 'At the end of a combined condition')
    return inside
  }

  private either(scope: Scope): Expression {
    let left = this.both(scope)
    while (this.isKeyword('OR')) {
      const { position } = this.token
      this.index += 1
      left = { kind: 'logic', operator: 'OR', left, right: this.both(scope), position }
    }
    return left
  }

  private both(scope: Scope): Expression {
    let left = this.negation(scope)
    while (this.isKeyword('AND')) {
      const { position } = this.token
      this.index += 1
      left = { kind: 'logic', operator: 'AND', left, right: this.negation(scope), position }
    }
    return left
  }

  private negation(scope: Scope): Expression {
    if (this.isKeyword('NOT')) {
      const { position } = this.token
      this.index += 1
      return { kind: 'not', operand: this.negation(scope), position }
    }
    if (this.isSymbol('{')) return this.braced(scope)
    return this.test(scope)
  }

  /** A comparison of two numbers, or something that's already a YES or NO. */
  private test(scope: Scope): Expression {
    const left = this.expression(scope)
    const token = this.token

    if (token.kind === 'punctuation' && (token.symbol === '=' || token.symbol === '<' || token.symbol === '>')) {
      this.index += 1
      const right = this.expression(scope)
      const reason = `"${token.symbol}" compares two numbers`
      this.requireType(left, 'number', scope, reason)
      this.requireType(right, 'number', scope, reason)
      return { kind: 'comparison', operator: token.symbol, left, right, position: token.position }
    }

    this.requireType(left, 'truth', scope, 'A condition has to come out as YES or NO')
    return left
  }

  private expression(scope: Scope): Expression {
    let left = this.product(scope)
    while (this.isSymbol('+')) {
      const { position } = this.token
      this.index += 1
      const right = this.product(scope)
      this.requireType(left, 'number', scope, '"+" adds two numbers')
      this.requireType(right, 'number', scope, '"+" adds two numbers')
      left = { kind: 'arithmetic', operator: '+', left, right, position }
    }
    return left
  }

  private product(scope: Scope): Expression {
    let left = this.operand(scope)
    while (this.isSymbol('×')) {
      const { position } = this.token
      this.index += 1
      const right = this.operand(scope)
      this.requireType(left, 'number', scope, '"×" multiplies two numbers')
      this.requireType(right, 'number', scope, '"×" multiplies two numbers')
      left = { kind: 'arithmetic', operator: '×', left, right, position }
    }
    return left
  }

  private operand(scope: Scope): Expression {
    const token = this.token
    const { position } = token

    if (token.kind === 'number') {
      this.index += 1
      return { kind: 'number', value: token.value, position }
    }

    if (this.isKeyword('YES') || this.isKeyword('NO')) {
      this.index += 1
      return { kind: 'boolean', value: this.isKeyword('YES', token), position }
    }

    if (this.isKeyword('OUTPUT')) {
      this.index += 1
      return { kind: 'output', position }
    }

    if (this.isKeyword('CELL')) {
      this.index += 1
      return { kind: 'cell', index: this.cellIndex(), position }
    }

    if (this.isSymbol('(')) {
      this.index += 1
      const inside = this.expression(scope)
      this.symbol(')', 'To close a parenthesis')
      return inside
    }

    if (token.kind === 'name') {
      this.index += 1
      return this.isSymbol('[') ? this.call(scope, token.name, position) : this.parameter(scope, token.name, position)
    }

    return this.fail(
      `There should be a value here: a number, a parameter, a CELL, OUTPUT, or a call to a procedure. Instead there's ${describeToken(token)}.`,
    )
  }

  private parameter(scope: Scope, name: string, position: Position): Expression {
    if (scope.parameters.includes(name)) return { kind: 'parameter', name, position }

    if (this.defined.some((procedure) => procedure.name === name) || name === scope.name) {
      this.fail(`${name} is a procedure, so it needs its arguments in square brackets after it, as in ${name} [...].`, position)
    }

    const known =
      scope.parameters.length === 0
        ? `${scope.name} has no parameters`
        : `${scope.name}'s ${scope.parameters.length === 1 ? 'only parameter is' : 'parameters are'} ${scope.parameters.join(' and ')}`

    return this.fail(
      `${name} isn't a name this procedure knows. ${known}. Besides those, the only places to keep a number are OUTPUT and the CELLs.`,
      position,
    )
  }

  private call(scope: Scope, name: string, position: Position): Expression {
    this.symbol('[', `After ${name}`)
    const callArguments: Expression[] = []

    while (!this.isSymbol(']')) {
      const argument = this.expression(scope)
      this.requireType(argument, 'number', scope, 'A procedure is always handed numbers')
      callArguments.push(argument)
      if (!this.isSymbol(']')) this.symbol(',', 'Between arguments')
    }
    this.index += 1

    if (name === scope.name) {
      this.fail(
        `${name} is calling itself. That isn't allowed. A procedure can only call procedures defined above it, which rules out one that calls itself, and that's part of what guarantees a BlooP procedure always finishes.`,
        position,
      )
    }

    const procedure = this.defined.find((candidate) => candidate.name === name)

    if (!procedure) {
      this.fail(
        `There's no procedure called ${name} defined above this point. A procedure has to be defined before anything can call it, so if ${name} is further down, move it up.`,
        position,
      )
    }

    if (procedure.parameters.length !== callArguments.length) {
      const takes = procedure.parameters.length
      this.fail(
        `${name} takes ${takes} ${takes === 1 ? 'number' : 'numbers'}, and here it's given ${callArguments.length}.`,
        position,
      )
    }

    return { kind: 'call', name, arguments: callArguments, position }
  }

  private typeOf(expression: Expression, scope: Scope): ValueType {
    switch (expression.kind) {
      case 'number':
      case 'cell':
      case 'parameter':
      case 'arithmetic':
        return 'number'
      case 'boolean':
      case 'comparison':
      case 'logic':
      case 'not':
        return 'truth'
      case 'output':
        return scope.isTest ? 'truth' : 'number'
      case 'call':
        return expression.name.endsWith('?') ? 'truth' : 'number'
    }
  }

  private requireType(expression: Expression, wanted: ValueType, scope: Scope, reason: string): void {
    if (this.typeOf(expression, scope) === wanted) return

    this.fail(
      wanted === 'number'
        ? `${reason}, and this is a YES-or-NO answer.`
        : `${reason}, and this is a number.`,
      expression.position,
    )
  }
}
