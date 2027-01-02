/**
 * The formulas of the Propositional Calculus, as trees.
 *
 * A well-formed string is one of four things: an atom (P, Q, or R, with any
 * number of primes after it), a tilde in front of a formula, or two formulas
 * joined by ∧, ∨, or ⊃ and wrapped in angle brackets. The tree has one kind
 * of node for each.
 */

export type Letter = 'P' | 'Q' | 'R'
export type Connective = 'and' | 'or' | 'implies'

export type Formula =
  | { readonly kind: 'atom'; readonly letter: Letter; readonly primes: number }
  | { readonly kind: 'not'; readonly operand: Formula }
  | { readonly kind: Connective; readonly left: Formula; readonly right: Formula }

export const SYMBOLS = {
  and: '∧',
  or: '∨',
  implies: '⊃',
  not: '~',
  prime: '′',
  open: '<',
  close: '>',
} as const

export const atom = (letter: Letter, primes = 0): Formula => ({ kind: 'atom', letter, primes })
export const not = (operand: Formula): Formula => ({ kind: 'not', operand })
export const and = (left: Formula, right: Formula): Formula => ({ kind: 'and', left, right })
export const or = (left: Formula, right: Formula): Formula => ({ kind: 'or', left, right })
export const implies = (left: Formula, right: Formula): Formula => ({ kind: 'implies', left, right })

/** Writes a formula out as the string of symbols it is. */
export function format(formula: Formula): string {
  switch (formula.kind) {
    case 'atom':
      return formula.letter + SYMBOLS.prime.repeat(formula.primes)
    case 'not':
      return SYMBOLS.not + format(formula.operand)
    default:
      return `<${format(formula.left)}${SYMBOLS[formula.kind]}${format(formula.right)}>`
  }
}

/** Two formulas are the same formula when they're the same string. */
export function sameFormula(a: Formula, b: Formula): boolean {
  return format(a) === format(b)
}

/** One step down into a formula: into what a tilde negates, or into one side of a connective. */
export type Turn = 'operand' | 'left' | 'right'

/** The way down from a whole formula to one of the formulas inside it. Empty means the whole thing. */
export type Path = readonly Turn[]

function child(formula: Formula, turn: Turn): Formula | null {
  if (formula.kind === 'atom') return null
  if (formula.kind === 'not') return turn === 'operand' ? formula.operand : null
  return turn === 'left' ? formula.left : turn === 'right' ? formula.right : null
}

/** The formula found by following a path, or null if the path doesn't lead anywhere. */
export function subformulaAt(formula: Formula, path: Path): Formula | null {
  let current: Formula | null = formula
  for (const turn of path) {
    if (!current) return null
    current = child(current, turn)
  }
  return current
}

/** A copy of a formula with the part at the end of a path swapped for something else. */
export function replaceAt(formula: Formula, path: Path, replacement: Formula): Formula {
  const [turn, ...rest] = path
  if (turn === undefined) return replacement

  const inner = child(formula, turn)
  if (!inner) throw new RangeError('That path does not lead to a part of this formula.')

  const replaced = replaceAt(inner, rest, replacement)

  if (formula.kind === 'not') return not(replaced)
  if (formula.kind === 'atom') throw new RangeError('An atom has no parts.')
  return turn === 'left'
    ? { ...formula, left: replaced }
    : { ...formula, right: replaced }
}

/** The path to every formula inside a formula, starting with the whole thing. */
export function pathsOf(formula: Formula): Path[] {
  const inner = (turn: Turn, part: Formula) => pathsOf(part).map((path) => [turn, ...path])

  switch (formula.kind) {
    case 'atom':
      return [[]]
    case 'not':
      return [[], ...inner('operand', formula.operand)]
    default:
      return [[], ...inner('left', formula.left), ...inner('right', formula.right)]
  }
}

/**
 * Reads a formula aloud, with ∧ as "and," ∨ as "or," ⊃ as "if ... then,"
 * and ~ as "not." The atoms stay as they are. They stand for whole
 * statements, and the system never says which.
 */
export function readAloud(formula: Formula): string {
  const inner = (part: Formula): string => {
    switch (part.kind) {
      case 'atom':
        return format(part)
      case 'not':
        return `not ${inner(part.operand)}`
      case 'and':
        return `(${inner(part.left)} and ${inner(part.right)})`
      case 'or':
        return `(${inner(part.left)} or ${inner(part.right)})`
      case 'implies':
        return `(if ${inner(part.left)} then ${inner(part.right)})`
    }
  }

  const sentence = inner(formula)
  return sentence.startsWith('(') ? sentence.slice(1, -1) : sentence
}
