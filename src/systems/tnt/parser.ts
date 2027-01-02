import { err, ok, type Result } from '../shared/result'
import {
  compoundProblem,
  format,
  formatTerm,
  quantificationProblem,
  SYMBOLS,
  type Connective,
  type Formula,
  type Quantifier,
  type Term,
} from './formula'

export type ParseErrorKind =
  | 'empty'
  | 'illegal-symbol'
  | 'square-bracket'
  | 'unfinished'
  | 'expected-term'
  | 'expected-formula'
  | 'expected-operator'
  | 'expected-close'
  | 'expected-equals'
  | 'expected-variable'
  | 'expected-colon'
  | 'stray-prime'
  | 'missing-brackets'
  | 'not-well-formed'
  | 'trailing'

export interface ParseError {
  readonly kind: ParseErrorKind
  /** Zero-based index of the symbol the trouble is at, after tidying up. */
  readonly position: number
  readonly message: string
}

/** Things people can type on an ordinary keyboard, and the symbols they become. */
const SUBSTITUTIONS: readonly (readonly [RegExp, string])[] = [
  [/\s+/g, ''],
  [/forall/gi, SYMBOLS.forall],
  [/exists/gi, SYMBOLS.exists],
  [/->|=>|→|⇒/g, SYMBOLS.implies],
  [/\/\\|&&?|\^/g, SYMBOLS.and],
  [/\\\/|\|\|?|[vV]/g, SYMBOLS.or],
  [/[!¬]/g, SYMBOLS.not],
  [/['’`]/g, SYMBOLS.prime],
  [/[*.•]/g, SYMBOLS.product],
  [/A/g, SYMBOLS.forall],
  [/E/g, SYMBOLS.exists],
  [/s/g, 'S'],
]

/**
 * Turns keyboard shorthand into the system's own symbols. A capital A (or
 * the word "forall") gives ∀, a capital E (or "exists") gives ∃, -> gives
 * ⊃, & gives ∧, | or a lowercase v gives ∨, ! gives ~, * or a period gives
 * ·, and an apostrophe gives a prime. Spaces are dropped.
 */
export function normalizeInput(input: string): string {
  let text = input
  for (const [pattern, replacement] of SUBSTITUTIONS) {
    text = text.replace(pattern, replacement)
  }
  return text
}

const CONNECTIVES: Readonly<Record<string, Connective>> = {
  [SYMBOLS.and]: 'and',
  [SYMBOLS.or]: 'or',
  [SYMBOLS.implies]: 'implies',
}

const QUANTIFIERS: Readonly<Record<string, Quantifier>> = {
  [SYMBOLS.forall]: 'forall',
  [SYMBOLS.exists]: 'exists',
}

const OPERATORS: Readonly<Record<string, 'sum' | 'product'>> = {
  [SYMBOLS.sum]: 'sum',
  [SYMBOLS.product]: 'product',
}

const LETTERS = new Set(['a', 'b', 'c', 'd', 'e'])

const LEGAL = new Set([
  '0', 'S', '=', '(', ')', '<', '>', ':',
  SYMBOLS.prime, SYMBOLS.not,
  ...LETTERS,
  ...Object.keys(CONNECTIVES),
  ...Object.keys(QUANTIFIERS),
  ...Object.keys(OPERATORS),
])

const ALPHABET = '0, S, a through e, ′, +, ·, =, ~, ∧, ∨, ⊃, ∀, ∃, a colon, parentheses, and angle brackets'

class Failure extends Error {
  readonly error: ParseError

  constructor(kind: ParseErrorKind, position: number, message: string) {
    super(message)
    this.error = { kind, position, message }
  }
}

class Reader {
  private readonly symbols: readonly string[]

  constructor(input: string) {
    this.symbols = [...normalizeInput(input)]

    if (this.symbols.length === 0) {
      throw new Failure('empty', 0, 'There is nothing here yet.')
    }

    for (const [position, symbol] of this.symbols.entries()) {
      if (symbol === '[' || symbol === ']') {
        throw new Failure(
          'square-bracket',
          position,
          'Square brackets are never part of a formula. They belong to derivations, where they mark pushing into a fantasy and popping back out.',
        )
      }
      if (!LEGAL.has(symbol)) {
        throw new Failure(
          'illegal-symbol',
          position,
          /[f-z]/.test(symbol)
            ? `"${symbol}" (symbol ${position + 1}) isn't a symbol of TNT. The only letters for variables are a, b, c, d, and e. If you need more, add primes: a′, a′′, and so on.`
            : `"${symbol}" (symbol ${position + 1}) isn't a symbol of TNT. The symbols are ${ALPHABET}.`,
        )
      }
    }
  }

  private at(position: number): string | undefined {
    return this.symbols[position]
  }

  private written(from: number, to: number): string {
    return this.symbols.slice(from, to).join('')
  }

  /** Reads one term starting at a position, and reports where it ended. */
  term(start: number): { term: Term; end: number } {
    const symbol = this.at(start)

    if (symbol === undefined) {
      throw new Failure(
        'unfinished',
        start,
        'The string stops where there should be a term: 0, a variable, or something built from those with S, +, and ·.',
      )
    }

    if (symbol === '0') return { term: { kind: 'zero' }, end: start + 1 }

    if (LETTERS.has(symbol)) {
      let end = start + 1
      while (this.at(end) === SYMBOLS.prime) end += 1
      return { term: { kind: 'variable', name: this.written(start, end) }, end }
    }

    if (symbol === 'S') {
      const inner = this.term(start + 1)
      return { term: { kind: 'successor', of: inner.term }, end: inner.end }
    }

    if (symbol === '(') {
      const left = this.term(start + 1)
      const between = this.at(left.end)
      const operator = between === undefined ? undefined : OPERATORS[between]

      if (between === undefined) {
        throw new Failure(
          'unfinished',
          left.end,
          `The string stops partway through. After ${this.written(start, left.end)} there should be a + or a ·, then another term, then a closing parenthesis.`,
        )
      }
      if (!operator) {
        throw new Failure(
          'expected-operator',
          left.end,
          between === '='
            ? `Parentheses hold two terms with a + or a · between them, and nothing else. An equation never goes inside them. After ${this.written(start + 1, left.end)} there should be a + or a ·.`
            : `Parentheses always hold two terms with a + or a · between them. After ${this.written(start + 1, left.end)} there should be one of those, and instead there's "${between}".`,
        )
      }

      const right = this.term(left.end + 1)
      const closing = this.at(right.end)

      if (closing === undefined) {
        throw new Failure(
          'unfinished',
          right.end,
          `The string stops before the parenthesis that opened at symbol ${start + 1} is closed.`,
        )
      }
      if (closing !== ')') {
        throw new Failure(
          'expected-close',
          right.end,
          closing in OPERATORS
            ? `Parentheses hold exactly two terms. To combine three, you have to say how they group, as in ((a+b)+c) or (a+(b+c)). There should be a closing parenthesis after ${this.written(start, right.end)}.`
            : `There should be a closing parenthesis after ${this.written(start, right.end)}, and instead there's "${closing}".`,
        )
      }

      return { term: { kind: operator, left: left.term, right: right.term }, end: right.end + 1 }
    }

    if (symbol === SYMBOLS.prime) {
      throw new Failure(
        'stray-prime',
        start,
        'A prime can only come right after a variable (or after another prime). This one has nothing to attach to.',
      )
    }

    throw new Failure(
      'expected-term',
      start,
      `There should be a term at symbol ${start + 1}: 0, a variable, or something built from those with S, +, and ·. Instead there's "${symbol}".`,
    )
  }

  /** Reads one formula starting at a position, and reports where it ended. */
  formula(start: number): { formula: Formula; end: number } {
    const symbol = this.at(start)

    if (symbol === undefined) {
      throw new Failure(
        'unfinished',
        start,
        'The string stops before the formula is finished. There should be another formula here.',
      )
    }

    if (symbol === SYMBOLS.not) {
      const operand = this.formula(start + 1)
      return { formula: { kind: 'not', operand: operand.formula }, end: operand.end }
    }

    const quantifier = QUANTIFIERS[symbol]
    if (quantifier) {
      const letter = this.at(start + 1)
      if (letter === undefined || !LETTERS.has(letter)) {
        throw new Failure(
          'expected-variable',
          start + 1,
          `A ${symbol} is always followed by a variable and then a colon, as in ${symbol}a:. ${letter === undefined ? 'The string stops here instead.' : `Instead there's "${letter}".`}`,
        )
      }

      let end = start + 2
      while (this.at(end) === SYMBOLS.prime) end += 1
      const name = this.written(start + 1, end)

      if (this.at(end) !== ':') {
        throw new Failure(
          'expected-colon',
          end,
          `A quantifier is written ${symbol}${name}: with a colon after the variable. ${this.at(end) === undefined ? 'The string stops before the colon.' : `Instead of the colon there's "${this.at(end)}".`}`,
        )
      }

      const body = this.formula(end + 1)
      const problem = quantificationProblem(name, body.formula)
      if (problem) throw new Failure('not-well-formed', start, problem)

      return { formula: { kind: quantifier, variable: name, body: body.formula }, end: body.end }
    }

    if (symbol === '<') {
      const left = this.formula(start + 1)
      const between = this.at(left.end)
      const connective = between === undefined ? undefined : CONNECTIVES[between]

      if (between === undefined) {
        throw new Failure(
          'unfinished',
          left.end,
          `The string stops partway through. After ${this.written(start, left.end)} there should be a ∧, ∨, or ⊃, then another formula, then a closing bracket.`,
        )
      }
      if (!connective) {
        throw new Failure(
          'expected-operator',
          left.end,
          `Angle brackets always hold two formulas with a ∧, ∨, or ⊃ between them. After ${this.written(start + 1, left.end)} there should be one of those, and instead there's "${between}".`,
        )
      }

      const right = this.formula(left.end + 1)
      const closing = this.at(right.end)

      if (closing === undefined) {
        throw new Failure(
          'unfinished',
          right.end,
          `The string stops before the bracket that opened at symbol ${start + 1} is closed.`,
        )
      }
      if (closing !== '>') {
        throw new Failure(
          'expected-close',
          right.end,
          closing in CONNECTIVES
            ? `Angle brackets hold exactly two formulas. To combine three, you have to say how they group. There should be a closing bracket after ${this.written(start, right.end)}.`
            : `There should be a closing bracket after ${this.written(start, right.end)}, and instead there's "${closing}".`,
        )
      }

      const problem = compoundProblem(left.formula, right.formula)
      if (problem) throw new Failure('not-well-formed', start, problem)

      return { formula: { kind: connective, left: left.formula, right: right.formula }, end: right.end + 1 }
    }

    if (symbol === '>' || symbol === ')' || symbol === ':' || symbol === '=' || symbol in CONNECTIVES || symbol in OPERATORS) {
      throw new Failure(
        'expected-formula',
        start,
        `There should be a formula at symbol ${start + 1}, and instead there's "${symbol}".`,
      )
    }

    // Anything else has to be an equation: a term, an equals sign, a term.
    const left = this.term(start)
    const sign = this.at(left.end)

    if (sign === undefined) {
      throw new Failure(
        'expected-equals',
        left.end,
        `${this.written(start, left.end)} is a term. It names a number, but it doesn't say anything. The smallest formula is an equation, one term = another.`,
      )
    }
    if (sign !== '=') {
      throw new Failure(
        'expected-equals',
        left.end,
        sign in OPERATORS
          ? `Every ${sign} comes wrapped in parentheses, together with the terms on either side of it. It's (a${sign}b), never just a${sign}b.`
          : `After the term ${this.written(start, left.end)} there should be an equals sign, and instead there's "${sign}".`,
      )
    }

    const right = this.term(left.end + 1)
    return { formula: { kind: 'equals', left: left.term, right: right.term }, end: right.end }
  }

  /** Complains about whatever is left over after a complete term or formula. */
  finish(end: number, what: 'term' | 'formula'): void {
    const next = this.at(end)
    if (next === undefined) return

    if (next in CONNECTIVES) {
      throw new Failure(
        'missing-brackets',
        end,
        `Every ${next} comes wrapped in angle brackets, together with the formulas on either side of it.`,
      )
    }
    if (next in OPERATORS) {
      throw new Failure(
        'missing-brackets',
        end,
        `Every ${next} comes wrapped in parentheses, together with the terms on either side of it. It's (a${next}b), never just a${next}b.`,
      )
    }
    if (next === '=' && what === 'formula') {
      throw new Failure(
        'trailing',
        end,
        'An equation has exactly one equals sign. To say that three things are equal takes two equations, joined with ∧.',
      )
    }
    if (next === SYMBOLS.prime) {
      throw new Failure('stray-prime', end, 'A prime can only come right after a variable (or after another prime).')
    }

    throw new Failure(
      'trailing',
      end,
      `${this.written(0, end)} is a complete ${what}, but there's more after it. A ${what} has to be the whole string.`,
    )
  }
}

function attempt<T>(read: () => T): Result<T, ParseError> {
  try {
    return ok(read())
  } catch (problem) {
    if (problem instanceof Failure) return err(problem.error)
    throw problem
  }
}

/**
 * Reads a string as a well-formed formula of TNT, or explains why it isn't
 * one.
 */
export function parseFormula(input: string): Result<Formula, ParseError> {
  return attempt(() => {
    const reader = new Reader(input)
    const { formula, end } = reader.formula(0)
    reader.finish(end, 'formula')
    return formula
  })
}

/** Reads a string as a term, or explains why it isn't one. */
export function parseTerm(input: string): Result<Term, ParseError> {
  return attempt(() => {
    const reader = new Reader(input)
    const { term, end } = reader.term(0)
    reader.finish(end, 'term')
    return term
  })
}

/** What a string of TNT symbols turned out to be. */
export type Reading =
  | { readonly kind: 'formula'; readonly formula: Formula; readonly text: string }
  | { readonly kind: 'term'; readonly term: Term; readonly text: string }
  | { readonly kind: 'neither'; readonly error: ParseError }

/** Reads a string as a formula if it is one, as a term if it's that instead, and otherwise says what's wrong. */
export function read(input: string): Reading {
  const formula = parseFormula(input)
  if (formula.ok) return { kind: 'formula', formula: formula.value, text: format(formula.value) }

  const term = parseTerm(input)
  if (term.ok) return { kind: 'term', term: term.value, text: formatTerm(term.value) }

  return { kind: 'neither', error: formula.error }
}
