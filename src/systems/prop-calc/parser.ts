import { err, ok, type Result } from '../shared/result'
import { SYMBOLS, type Connective, type Formula, type Letter } from './formula'

export type ParseErrorKind =
  | 'empty'
  | 'illegal-symbol'
  | 'square-bracket'
  | 'unfinished'
  | 'expected-formula'
  | 'stray-prime'
  | 'missing-brackets'
  | 'expected-connective'
  | 'expected-close'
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
  [/->|=>|→|⇒/g, SYMBOLS.implies],
  [/\/\\|&&?|\^/g, SYMBOLS.and],
  [/\\\/|\|\|?|[vV]/g, SYMBOLS.or],
  [/[!¬]/g, SYMBOLS.not],
  [/['’`]/g, SYMBOLS.prime],
]

/**
 * Turns keyboard shorthand into the system's own symbols. Typing -> gives ⊃,
 * & gives ∧, | or a lowercase v gives ∨, ! gives ~, and an apostrophe gives
 * a prime. Lowercase p, q, and r become capitals, and spaces are dropped.
 *
 * Nobody should have to hunt for ⊃ on a keyboard.
 */
export function normalizeInput(input: string): string {
  let text = input
  for (const [pattern, replacement] of SUBSTITUTIONS) {
    text = text.replace(pattern, replacement)
  }
  return text.replace(/[pqr]/g, (letter) => letter.toUpperCase())
}

const CONNECTIVES: Readonly<Record<string, Connective>> = {
  [SYMBOLS.and]: 'and',
  [SYMBOLS.or]: 'or',
  [SYMBOLS.implies]: 'implies',
}

const LEGAL = new Set(['<', '>', 'P', 'Q', 'R', SYMBOLS.prime, SYMBOLS.not, ...Object.keys(CONNECTIVES)])

const isLetter = (symbol: string | undefined): symbol is Letter =>
  symbol === 'P' || symbol === 'Q' || symbol === 'R'

/**
 * Reads a string as a formula, or explains why it isn't one.
 *
 * The formation rules are strict on purpose. Every ∧, ∨, and ⊃ comes wrapped
 * in its own pair of angle brackets, so a formula can only ever be read one
 * way.
 */
export function parseFormula(input: string): Result<Formula, ParseError> {
  const symbols = [...normalizeInput(input)]

  const fail = (kind: ParseErrorKind, position: number, message: string) =>
    err<ParseError>({ kind, position, message })

  if (symbols.length === 0) {
    return fail('empty', 0, 'There is nothing here yet. The shortest formulas are P, Q, and R.')
  }

  for (const [position, symbol] of symbols.entries()) {
    if (symbol === '[' || symbol === ']') {
      return fail(
        'square-bracket',
        position,
        'Square brackets are never part of a formula. They belong to derivations, where they mark pushing into a fantasy and popping back out.',
      )
    }
    if (!LEGAL.has(symbol)) {
      return fail(
        'illegal-symbol',
        position,
        `"${symbol}" (symbol ${position + 1}) isn't a symbol of the Propositional Calculus. A formula is made of P, Q, R, ′, ~, ∧, ∨, ⊃, and angle brackets.`,
      )
    }
  }

  const written = (from: number, to: number) => symbols.slice(from, to).join('')

  /** Reads one formula starting at a position, and reports where it ended. */
  function formulaAt(start: number): Result<{ formula: Formula; end: number }, ParseError> {
    const symbol = symbols[start]

    if (symbol === undefined) {
      return fail(
        'unfinished',
        start,
        'The string stops before the formula is finished. There should be another formula here.',
      )
    }

    if (isLetter(symbol)) {
      let end = start + 1
      while (symbols[end] === SYMBOLS.prime) end += 1
      return ok({ formula: { kind: 'atom', letter: symbol, primes: end - start - 1 }, end })
    }

    if (symbol === SYMBOLS.not) {
      const operand = formulaAt(start + 1)
      if (!operand.ok) return operand
      return ok({ formula: { kind: 'not', operand: operand.value.formula }, end: operand.value.end })
    }

    if (symbol === '<') {
      const left = formulaAt(start + 1)
      if (!left.ok) return left

      const between = symbols[left.value.end]
      const connective = between === undefined ? undefined : CONNECTIVES[between]

      if (between === undefined) {
        return fail(
          'unfinished',
          left.value.end,
          `The string stops partway through. After ${written(start, left.value.end)} there should be a ∧, ∨, or ⊃, then another formula, then a closing bracket.`,
        )
      }
      if (!connective) {
        return fail(
          'expected-connective',
          left.value.end,
          `Angle brackets always hold two formulas with a ∧, ∨, or ⊃ between them. After ${written(start + 1, left.value.end)} there should be one of those, and instead there's "${between}".`,
        )
      }

      const right = formulaAt(left.value.end + 1)
      if (!right.ok) return right

      const closing = symbols[right.value.end]

      if (closing === undefined) {
        return fail(
          'unfinished',
          right.value.end,
          `The string stops before the bracket that opened at symbol ${start + 1} is closed.`,
        )
      }
      if (closing !== '>') {
        return fail(
          'expected-close',
          right.value.end,
          closing in CONNECTIVES
            ? `Angle brackets hold exactly two formulas. To combine three, you have to say how they group, as in <<P∧Q>∧R> or <P∧<Q∧R>>. There should be a closing bracket after ${written(start, right.value.end)}.`
            : `There should be a closing bracket after ${written(start, right.value.end)}, and instead there's "${closing}".`,
        )
      }

      return ok({
        formula: { kind: connective, left: left.value.formula, right: right.value.formula },
        end: right.value.end + 1,
      })
    }

    if (symbol === SYMBOLS.prime) {
      return fail(
        'stray-prime',
        start,
        'A prime can only come right after P, Q, or R (or after another prime). This one has nothing to attach to.',
      )
    }

    return fail(
      'expected-formula',
      start,
      symbol === '>'
        ? `There should be a formula at symbol ${start + 1}, and instead there's a closing bracket.`
        : `There should be a formula at symbol ${start + 1}, and instead there's "${symbol}". A ∧, ∨, or ⊃ has to sit between two formulas, inside angle brackets.`,
    )
  }

  const whole = formulaAt(0)
  if (!whole.ok) return whole

  const { formula, end } = whole.value
  const next = symbols[end]

  if (next === undefined) return ok(formula)

  if (next in CONNECTIVES) {
    return fail(
      'missing-brackets',
      end,
      `Every ${next} comes wrapped in angle brackets, together with the formulas on either side of it. It's <P${next}Q>, never just P${next}Q.`,
    )
  }
  if (next === SYMBOLS.prime) {
    return fail(
      'stray-prime',
      end,
      'A prime can only come right after P, Q, or R (or after another prime). This one comes after a closing bracket.',
    )
  }

  return fail(
    'trailing',
    end,
    `${written(0, end)} is a complete formula, but there's more after it. A formula has to be the whole string.`,
  )
}
