/**
 * The strings of Typographical Number Theory, as trees.
 *
 * There are two layers. Terms are the things that stand for numbers: 0,
 * variables, and whatever S, +, and · build from them. Formulas are the
 * things that can be true or false: an equation between two terms, and
 * whatever ~, the connectives, and the quantifiers build from equations.
 */

export type Term =
  | { readonly kind: 'zero' }
  /** The name is the letter with its primes, as in a or b′′. */
  | { readonly kind: 'variable'; readonly name: string }
  | { readonly kind: 'successor'; readonly of: Term }
  | { readonly kind: 'sum' | 'product'; readonly left: Term; readonly right: Term }

export type Connective = 'and' | 'or' | 'implies'
export type Quantifier = 'forall' | 'exists'

export type Formula =
  | { readonly kind: 'equals'; readonly left: Term; readonly right: Term }
  | { readonly kind: 'not'; readonly operand: Formula }
  | { readonly kind: Connective; readonly left: Formula; readonly right: Formula }
  | { readonly kind: Quantifier; readonly variable: string; readonly body: Formula }

export const SYMBOLS = {
  and: '∧',
  or: '∨',
  implies: '⊃',
  not: '~',
  forall: '∀',
  exists: '∃',
  prime: '′',
  product: '·',
  sum: '+',
} as const

export const VARIABLE_LETTERS = ['a', 'b', 'c', 'd', 'e'] as const

export const ZERO: Term = { kind: 'zero' }
export const variable = (name: string): Term => ({ kind: 'variable', name })
export const successor = (of: Term): Term => ({ kind: 'successor', of })
export const sum = (left: Term, right: Term): Term => ({ kind: 'sum', left, right })
export const product = (left: Term, right: Term): Term => ({ kind: 'product', left, right })

export const equals = (left: Term, right: Term): Formula => ({ kind: 'equals', left, right })
export const not = (operand: Formula): Formula => ({ kind: 'not', operand })
export const and = (left: Formula, right: Formula): Formula => ({ kind: 'and', left, right })
export const or = (left: Formula, right: Formula): Formula => ({ kind: 'or', left, right })
export const implies = (left: Formula, right: Formula): Formula => ({ kind: 'implies', left, right })
export const forall = (name: string, body: Formula): Formula => ({ kind: 'forall', variable: name, body })
export const exists = (name: string, body: Formula): Formula => ({ kind: 'exists', variable: name, body })

/** The numeral for a number: that many S's in front of a 0. */
export function numeral(value: number): Term {
  let term = ZERO
  for (let count = 0; count < value; count += 1) term = successor(term)
  return term
}

/** The number a numeral stands for, or null if the term isn't a numeral. */
export function numeralValue(term: Term): number | null {
  let value = 0
  let current = term
  while (current.kind === 'successor') {
    value += 1
    current = current.of
  }
  return current.kind === 'zero' ? value : null
}

export function formatTerm(term: Term): string {
  switch (term.kind) {
    case 'zero':
      return '0'
    case 'variable':
      return term.name
    case 'successor':
      return `S${formatTerm(term.of)}`
    default:
      return `(${formatTerm(term.left)}${SYMBOLS[term.kind]}${formatTerm(term.right)})`
  }
}

/** Writes a formula out as the string of symbols it is. */
export function format(formula: Formula): string {
  switch (formula.kind) {
    case 'equals':
      return `${formatTerm(formula.left)}=${formatTerm(formula.right)}`
    case 'not':
      return SYMBOLS.not + format(formula.operand)
    case 'forall':
    case 'exists':
      return `${SYMBOLS[formula.kind]}${formula.variable}:${format(formula.body)}`
    default:
      return `<${format(formula.left)}${SYMBOLS[formula.kind]}${format(formula.right)}>`
  }
}

export const sameTerm = (a: Term, b: Term) => formatTerm(a) === formatTerm(b)
export const sameFormula = (a: Formula, b: Formula) => format(a) === format(b)

/** The variables in a term, in the order they first appear. */
export function variablesOfTerm(term: Term): string[] {
  switch (term.kind) {
    case 'zero':
      return []
    case 'variable':
      return [term.name]
    case 'successor':
      return variablesOfTerm(term.of)
    default:
      return [...new Set([...variablesOfTerm(term.left), ...variablesOfTerm(term.right)])]
  }
}

/**
 * The variables that are free in a formula: the ones that appear without a
 * quantifier governing them. A formula with a free variable isn't true or
 * false. It's a statement about whatever that variable turns out to be.
 */
export function freeVariables(formula: Formula): string[] {
  switch (formula.kind) {
    case 'equals':
      return [...new Set([...variablesOfTerm(formula.left), ...variablesOfTerm(formula.right)])]
    case 'not':
      return freeVariables(formula.operand)
    case 'forall':
    case 'exists':
      return freeVariables(formula.body).filter((name) => name !== formula.variable)
    default:
      return [...new Set([...freeVariables(formula.left), ...freeVariables(formula.right)])]
  }
}

/** The variables that have a quantifier somewhere in a formula. */
export function quantifiedVariables(formula: Formula): string[] {
  switch (formula.kind) {
    case 'equals':
      return []
    case 'not':
      return quantifiedVariables(formula.operand)
    case 'forall':
    case 'exists':
      return [...new Set([formula.variable, ...quantifiedVariables(formula.body)])]
    default:
      return [...new Set([...quantifiedVariables(formula.left), ...quantifiedVariables(formula.right)])]
  }
}

/** Every variable that shows up anywhere in a formula, free or not. */
export function allVariables(formula: Formula): string[] {
  return [...new Set([...freeVariables(formula), ...quantifiedVariables(formula)])]
}

/** A formula with no free variables. These are the ones that say something definite. */
export const isClosed = (formula: Formula) => freeVariables(formula).length === 0

export function substituteInTerm(term: Term, name: string, replacement: Term): Term {
  switch (term.kind) {
    case 'zero':
      return term
    case 'variable':
      return term.name === name ? replacement : term
    case 'successor':
      return successor(substituteInTerm(term.of, name, replacement))
    default:
      return {
        kind: term.kind,
        left: substituteInTerm(term.left, name, replacement),
        right: substituteInTerm(term.right, name, replacement),
      }
  }
}

/** A copy of a formula with every free appearance of a variable replaced by a term. */
export function substitute(formula: Formula, name: string, replacement: Term): Formula {
  switch (formula.kind) {
    case 'equals':
      return equals(
        substituteInTerm(formula.left, name, replacement),
        substituteInTerm(formula.right, name, replacement),
      )
    case 'not':
      return not(substitute(formula.operand, name, replacement))
    case 'forall':
    case 'exists':
      return formula.variable === name
        ? formula
        : { ...formula, body: substitute(formula.body, name, replacement) }
    default:
      return {
        kind: formula.kind,
        left: substitute(formula.left, name, replacement),
        right: substitute(formula.right, name, replacement),
      }
  }
}

/**
 * Why a quantifier can't go in front of a formula, or null if it can. The
 * variable being quantified has to be free in what follows.
 */
export function quantificationProblem(name: string, body: Formula): string | null {
  if (freeVariables(body).includes(name)) return null

  return quantifiedVariables(body).includes(name)
    ? `A quantifier on ${name} has to be followed by a formula in which ${name} is free, and in ${format(body)} it already has a quantifier of its own.`
    : `A quantifier on ${name} has to be followed by a formula in which ${name} is free, and ${name} doesn't appear in ${format(body)} at all.`
}

/**
 * Why two formulas can't be joined by a connective, or null if they can.
 * A variable can't be free on one side and quantified on the other.
 */
export function compoundProblem(left: Formula, right: Formula): string | null {
  const clash = (free: Formula, quantified: Formula) => {
    const bound = quantifiedVariables(quantified)
    return freeVariables(free).find((name) => bound.includes(name))
  }

  const name = clash(left, right) ?? clash(right, left)
  if (name === undefined) return null

  const [free, quantified] = clash(left, right) !== undefined ? [left, right] : [right, left]
  return `Two formulas can only be put in angle brackets together if no variable is free in one and quantified in the other. Here ${name} is free in ${format(free)} and quantified in ${format(quantified)}.`
}

/** The first thing that keeps a formula from being well-formed, or null if nothing does. */
export function formationProblem(formula: Formula): string | null {
  switch (formula.kind) {
    case 'equals':
      return null
    case 'not':
      return formationProblem(formula.operand)
    case 'forall':
    case 'exists':
      return formationProblem(formula.body) ?? quantificationProblem(formula.variable, formula.body)
    default:
      return (
        formationProblem(formula.left) ??
        formationProblem(formula.right) ??
        compoundProblem(formula.left, formula.right)
      )
  }
}

/** One step down into a formula. */
export type Turn = 'operand' | 'left' | 'right' | 'body'

/** The way down from a whole formula to one of the formulas inside it. Empty means the whole thing. */
export type Path = readonly Turn[]

function child(formula: Formula, turn: Turn): Formula | null {
  switch (formula.kind) {
    case 'equals':
      return null
    case 'not':
      return turn === 'operand' ? formula.operand : null
    case 'forall':
    case 'exists':
      return turn === 'body' ? formula.body : null
    default:
      return turn === 'left' ? formula.left : turn === 'right' ? formula.right : null
  }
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

  switch (formula.kind) {
    case 'equals':
      throw new RangeError('An equation has no formulas inside it.')
    case 'not':
      return not(replaced)
    case 'forall':
    case 'exists':
      return { ...formula, body: replaced }
    default:
      return turn === 'left' ? { ...formula, left: replaced } : { ...formula, right: replaced }
  }
}

/** The path to every formula inside a formula, starting with the whole thing. */
export function pathsOf(formula: Formula): Path[] {
  const inner = (turn: Turn, part: Formula) => pathsOf(part).map((path) => [turn, ...path])

  switch (formula.kind) {
    case 'equals':
      return [[]]
    case 'not':
      return [[], ...inner('operand', formula.operand)]
    case 'forall':
    case 'exists':
      return [[], ...inner('body', formula.body)]
    default:
      return [[], ...inner('left', formula.left), ...inner('right', formula.right)]
  }
}

/** One place a term appears in a formula. */
export interface Occurrence {
  /** Its position among all the terms in the formula, reading left to right. */
  readonly index: number
  readonly term: Term
  readonly text: string
  /** The variables that have a quantifier governing this spot. */
  readonly bound: readonly string[]
}

/** How many terms a term is made of, counting itself and everything inside it. */
export function termSize(term: Term): number {
  switch (term.kind) {
    case 'zero':
    case 'variable':
      return 1
    case 'successor':
      return 1 + termSize(term.of)
    default:
      return 1 + termSize(term.left) + termSize(term.right)
  }
}

/**
 * Every appearance of every term in a formula, in reading order. A term
 * inside a bigger term is listed too, after the bigger one.
 */
export function occurrencesIn(formula: Formula): Occurrence[] {
  const found: Occurrence[] = []

  const visitTerm = (term: Term, bound: readonly string[]) => {
    found.push({ index: found.length, term, text: formatTerm(term), bound })
    if (term.kind === 'successor') visitTerm(term.of, bound)
    if (term.kind === 'sum' || term.kind === 'product') {
      visitTerm(term.left, bound)
      visitTerm(term.right, bound)
    }
  }

  const visit = (part: Formula, bound: readonly string[]) => {
    switch (part.kind) {
      case 'equals':
        visitTerm(part.left, bound)
        visitTerm(part.right, bound)
        return
      case 'not':
        visit(part.operand, bound)
        return
      case 'forall':
      case 'exists':
        visit(part.body, [...bound, part.variable])
        return
      default:
        visit(part.left, bound)
        visit(part.right, bound)
    }
  }

  visit(formula, [])
  return found
}

/** A copy of a formula with the chosen appearances of terms swapped for another term. */
export function replaceOccurrences(formula: Formula, indices: readonly number[], replacement: Term): Formula {
  const chosen = new Set(indices)
  let next = 0

  const inTerm = (term: Term): Term => {
    const index = next
    next += 1

    if (chosen.has(index)) {
      next += termSize(term) - 1
      return replacement
    }

    switch (term.kind) {
      case 'zero':
      case 'variable':
        return term
      case 'successor':
        return successor(inTerm(term.of))
      default: {
        const left = inTerm(term.left)
        return { kind: term.kind, left, right: inTerm(term.right) }
      }
    }
  }

  const inFormula = (part: Formula): Formula => {
    switch (part.kind) {
      case 'equals': {
        const left = inTerm(part.left)
        return equals(left, inTerm(part.right))
      }
      case 'not':
        return not(inFormula(part.operand))
      case 'forall':
      case 'exists':
        return { ...part, body: inFormula(part.body) }
      default: {
        const left = inFormula(part.left)
        return { kind: part.kind, left, right: inFormula(part.right) }
      }
    }
  }

  return inFormula(formula)
}

function readTerm(term: Term): string {
  const value = numeralValue(term)
  if (value !== null) return String(value)

  switch (term.kind) {
    case 'zero':
      return '0'
    case 'variable':
      return term.name
    case 'successor':
      return `the successor of ${readTerm(term.of)}`
    case 'sum':
      return `(${readTerm(term.left)} plus ${readTerm(term.right)})`
    case 'product':
      return `(${readTerm(term.left)} times ${readTerm(term.right)})`
  }
}

const unwrapped = (text: string) => (text.startsWith('(') && text.endsWith(')') ? text.slice(1, -1) : text)

/**
 * Reads a formula aloud the way it's meant to be taken: S as "the successor
 * of," + and · as plus and times, and the quantifiers as "for every" and
 * "there is." A string of S's ending in 0 is read as the number it stands
 * for.
 */
export function readAloud(formula: Formula): string {
  const inner = (part: Formula): string => {
    switch (part.kind) {
      case 'equals':
        return `${unwrapped(readTerm(part.left))} equals ${unwrapped(readTerm(part.right))}`
      case 'not':
        return part.operand.kind === 'equals'
          ? `${unwrapped(readTerm(part.operand.left))} does not equal ${unwrapped(readTerm(part.operand.right))}`
          : `it is not so that ${inner(part.operand)}`
      case 'forall':
        return `for every ${part.variable}, ${inner(part.body)}`
      case 'exists':
        return `there is ${/^[ae]/.test(part.variable) ? 'an' : 'a'} ${part.variable} such that ${inner(part.body)}`
      case 'and':
        return `(${inner(part.left)} and ${inner(part.right)})`
      case 'or':
        return `(${inner(part.left)} or ${inner(part.right)})`
      case 'implies':
        return `(if ${inner(part.left)} then ${inner(part.right)})`
    }
  }

  return unwrapped(inner(formula))
}

function renameInTerm(term: Term, names: ReadonlyMap<string, string>): Term {
  switch (term.kind) {
    case 'zero':
      return term
    case 'variable':
      return variable(names.get(term.name) ?? term.name)
    case 'successor':
      return successor(renameInTerm(term.of, names))
    default:
      return { kind: term.kind, left: renameInTerm(term.left, names), right: renameInTerm(term.right, names) }
  }
}

/** A copy of a formula with its variables renamed, free and quantified alike. */
export function renameVariables(formula: Formula, names: ReadonlyMap<string, string>): Formula {
  switch (formula.kind) {
    case 'equals':
      return equals(renameInTerm(formula.left, names), renameInTerm(formula.right, names))
    case 'not':
      return not(renameVariables(formula.operand, names))
    case 'forall':
    case 'exists':
      return {
        kind: formula.kind,
        variable: names.get(formula.variable) ?? formula.variable,
        body: renameVariables(formula.body, names),
      }
    default:
      return {
        kind: formula.kind,
        left: renameVariables(formula.left, names),
        right: renameVariables(formula.right, names),
      }
  }
}
