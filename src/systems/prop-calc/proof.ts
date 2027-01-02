import { err, ok, type Result } from '../shared/result'
import {
  and,
  format,
  implies,
  not,
  or,
  pathsOf,
  replaceAt,
  sameFormula,
  subformulaAt,
  type Formula,
  type Path,
} from './formula'

/**
 * The four rules that swap one form of a formula for another. Each one works
 * in both directions, and each can be applied to a whole line or to any
 * formula inside it.
 *
 * The book states the double-tilde rule as working anywhere inside a
 * theorem, and says of the other three only that the two forms are
 * "interchangeable." This project reads all four the same way.
 */
export type RewriteRule = 'double-tilde' | 'contrapositive' | 'de-morgan' | 'switcheroo'

/**
 * Which way a rewrite goes. Forward is the direction each rule is written
 * in below, and backward is the reverse.
 *
 * - double-tilde: x becomes ~~x
 * - contrapositive: <x⊃y> becomes <~y⊃~x>
 * - de-morgan: <~x∧~y> becomes ~<x∨y>
 * - switcheroo: <x∨y> becomes <~x⊃y>
 */
export type Direction = 'forward' | 'backward'

export const RULE_NAMES = {
  joining: 'Joining',
  separation: 'Separation',
  'double-tilde': 'Double-tilde',
  fantasy: 'Fantasy',
  'carry-over': 'Carry-over',
  detachment: 'Detachment',
  contrapositive: 'Contrapositive',
  'de-morgan': "De Morgan's",
  switcheroo: 'Switcheroo',
} as const

export type RuleName = keyof typeof RULE_NAMES

/** The rules as the book gives them, for showing next to a derivation. */
export const RULES: readonly { readonly rule: RuleName; readonly statement: string }[] = [
  { rule: 'joining', statement: 'If x and y are theorems, then <x∧y> is a theorem.' },
  { rule: 'separation', statement: 'If <x∧y> is a theorem, then both x and y are theorems.' },
  {
    rule: 'double-tilde',
    statement:
      'The string ~~ can be deleted from any theorem. It can also be inserted into any theorem, as long as the result is well-formed.',
  },
  {
    rule: 'fantasy',
    statement: 'If y can be derived when x is assumed to be a theorem, then <x⊃y> is a theorem.',
  },
  {
    rule: 'carry-over',
    statement: 'Inside a fantasy, any theorem from the reality one level up can be brought in and used.',
  },
  { rule: 'detachment', statement: 'If x and <x⊃y> are both theorems, then y is a theorem.' },
  { rule: 'contrapositive', statement: '<x⊃y> and <~y⊃~x> are interchangeable.' },
  { rule: 'de-morgan', statement: '<~x∧~y> and ~<x∨y> are interchangeable.' },
  { rule: 'switcheroo', statement: '<x∨y> and <~x⊃y> are interchangeable.' },
]

/** One way of adding a line to a derivation. Lines are referred to by position, counting from zero. */
export type Move =
  | { readonly kind: 'push'; readonly premise: Formula }
  | { readonly kind: 'pop' }
  | { readonly kind: 'carry-over'; readonly line: number }
  | { readonly kind: 'joining'; readonly left: number; readonly right: number }
  | { readonly kind: 'separation'; readonly line: number; readonly side: 'left' | 'right' }
  | { readonly kind: 'detachment'; readonly premise: number; readonly implication: number }
  | {
      readonly kind: 'rewrite'
      readonly rule: RewriteRule
      readonly direction: Direction
      readonly line: number
      /** Which formula inside the line to rewrite. Empty means the whole line. */
      readonly path: Path
    }

/** Where a line came from. */
export type Justification =
  | { readonly kind: 'premise' }
  | { readonly kind: 'fantasy'; readonly premise: number; readonly conclusion: number }
  | Exclude<Move, { kind: 'push' } | { kind: 'pop' }>

export interface Line {
  readonly formula: Formula
  /** The formula written out. */
  readonly text: string
  /**
   * The fantasies this line sits inside, outermost first. Each fantasy has
   * its own number. A line with an empty scope is out in reality, and is a
   * theorem.
   */
  readonly scope: readonly number[]
  readonly justification: Justification
}

/**
 * A derivation, as far as it has gotten.
 *
 * Nothing here is ever changed in place. Each move hands back a new
 * derivation one line longer, and the old one is still good.
 */
export interface Proof {
  readonly lines: readonly Line[]
  /** The fantasies that are open right now, outermost first. */
  readonly scope: readonly number[]
  /** How many fantasies have been opened so far, open or closed. */
  readonly fantasies: number
}

export const EMPTY_PROOF: Proof = { lines: [], scope: [], fantasies: 0 }

export type MoveErrorKind =
  | 'no-such-line'
  | 'fantasy-closed'
  | 'needs-carry-over'
  | 'nothing-to-carry'
  | 'no-fantasy-open'
  | 'wrong-shape'
  | 'no-such-part'

export interface MoveError {
  readonly kind: MoveErrorKind
  readonly message: string
}

const fail = (kind: MoveErrorKind, message: string) => err<MoveError>({ kind, message })

const sameScope = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((fantasy, index) => fantasy === b[index])

const isInside = (inner: readonly number[], outer: readonly number[]) =>
  outer.length < inner.length && outer.every((fantasy, index) => fantasy === inner[index])

/** Whether a line can be used directly from where the derivation is now. */
export function isUsable(proof: Proof, index: number): boolean {
  const line = proof.lines[index]
  return line !== undefined && sameScope(line.scope, proof.scope)
}

/** Whether a line sits in a reality outside the current fantasy, where carry-over can reach it. */
export function canCarryOver(proof: Proof, index: number): boolean {
  const line = proof.lines[index]
  return line !== undefined && isInside(proof.scope, line.scope)
}

/** A line is a theorem when it's outside every fantasy. */
export function isTheorem(line: Line): boolean {
  return line.scope.length === 0
}

/** Fetches a line to apply a rule to, or explains why it's out of reach. */
function usableLine(proof: Proof, index: number): Result<Line, MoveError> {
  const line = proof.lines[index]

  if (!line) return fail('no-such-line', `There is no line ${index + 1} in this derivation.`)
  if (sameScope(line.scope, proof.scope)) return ok(line)

  if (isInside(proof.scope, line.scope)) {
    return fail(
      'needs-carry-over',
      `Line ${index + 1} is outside the fantasy you're in. Bring it in with the carry-over rule first, and then you can use the copy.`,
    )
  }

  return fail(
    'fantasy-closed',
    `Line ${index + 1} is inside a fantasy that isn't the one you're in. What happens in a fantasy stays there. The only thing that comes out is the <x⊃y> you get when you pop.`,
  )
}

/**
 * What one of the interchange rules turns a formula into, going one way or
 * the other. Null when the formula doesn't have the shape the rule needs.
 */
export function rewrite(formula: Formula, rule: RewriteRule, direction: Direction): Formula | null {
  const forward = direction === 'forward'

  switch (rule) {
    case 'double-tilde':
      if (forward) return not(not(formula))
      return formula.kind === 'not' && formula.operand.kind === 'not' ? formula.operand.operand : null

    case 'contrapositive':
      if (formula.kind !== 'implies') return null
      if (forward) return implies(not(formula.right), not(formula.left))
      return formula.left.kind === 'not' && formula.right.kind === 'not'
        ? implies(formula.right.operand, formula.left.operand)
        : null

    case 'de-morgan':
      if (forward) {
        return formula.kind === 'and' && formula.left.kind === 'not' && formula.right.kind === 'not'
          ? not(or(formula.left.operand, formula.right.operand))
          : null
      }
      return formula.kind === 'not' && formula.operand.kind === 'or'
        ? and(not(formula.operand.left), not(formula.operand.right))
        : null

    case 'switcheroo':
      if (forward) return formula.kind === 'or' ? implies(not(formula.left), formula.right) : null
      return formula.kind === 'implies' && formula.left.kind === 'not'
        ? or(formula.left.operand, formula.right)
        : null
  }
}

const REWRITE_PHRASES: Readonly<Record<RewriteRule, string>> = {
  'double-tilde': 'the double-tilde rule',
  contrapositive: 'the contrapositive rule',
  'de-morgan': "De Morgan's rule",
  switcheroo: 'the switcheroo rule',
}

/** The shape each interchange rule needs to find, going each way. */
const NEEDED: Readonly<Record<RewriteRule, Readonly<Record<Direction, string>>>> = {
  'double-tilde': { forward: 'any formula', backward: 'a formula that starts with ~~' },
  contrapositive: { forward: 'the shape <x⊃y>', backward: 'the shape <~y⊃~x>' },
  'de-morgan': { forward: 'the shape <~x∧~y>', backward: 'the shape ~<x∨y>' },
  switcheroo: { forward: 'the shape <x∨y>', backward: 'the shape <~x⊃y>' },
}

/** The formula a move would add, or why the move isn't legal. */
function resultOf(proof: Proof, move: Exclude<Move, { kind: 'push' } | { kind: 'pop' }>): Result<Formula, MoveError> {
  switch (move.kind) {
    case 'carry-over': {
      const line = proof.lines[move.line]
      if (!line) return fail('no-such-line', `There is no line ${move.line + 1} in this derivation.`)

      if (proof.scope.length === 0) {
        return fail(
          'nothing-to-carry',
          "The carry-over rule brings a line into a fantasy, and you aren't in one.",
        )
      }
      if (sameScope(line.scope, proof.scope)) {
        return fail(
          'nothing-to-carry',
          `Line ${move.line + 1} is already in the fantasy you're in. You can use it as it is.`,
        )
      }
      if (!isInside(proof.scope, line.scope)) {
        return fail(
          'fantasy-closed',
          `The carry-over rule only goes one way: into a fantasy, from the reality outside it. Line ${move.line + 1} is inside a different fantasy, and nothing gets carried out of one.`,
        )
      }
      return ok(line.formula)
    }

    case 'joining': {
      const left = usableLine(proof, move.left)
      if (!left.ok) return left
      const right = usableLine(proof, move.right)
      if (!right.ok) return right
      return ok(and(left.value.formula, right.value.formula))
    }

    case 'separation': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line

      if (line.value.formula.kind !== 'and') {
        return fail(
          'wrong-shape',
          `The separation rule needs a line of the shape <x∧y>. Line ${move.line + 1} is ${line.value.text}, and its main connective isn't ∧.`,
        )
      }
      return ok(move.side === 'left' ? line.value.formula.left : line.value.formula.right)
    }

    case 'detachment': {
      const premise = usableLine(proof, move.premise)
      if (!premise.ok) return premise
      const implication = usableLine(proof, move.implication)
      if (!implication.ok) return implication

      if (implication.value.formula.kind !== 'implies') {
        return fail(
          'wrong-shape',
          `The rule of detachment needs two lines: x, and <x⊃y>. Line ${move.implication + 1} is ${implication.value.text}, and its main connective isn't ⊃.`,
        )
      }
      if (!sameFormula(implication.value.formula.left, premise.value.formula)) {
        return fail(
          'wrong-shape',
          `The rule of detachment needs x and <x⊃y>, with exactly the same x in both. Line ${move.implication + 1} has ${format(implication.value.formula.left)} before its ⊃, and line ${move.premise + 1} is ${premise.value.text}.`,
        )
      }
      return ok(implication.value.formula.right)
    }

    case 'rewrite': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line

      const part = subformulaAt(line.value.formula, move.path)
      if (!part) {
        return fail('no-such-part', `Line ${move.line + 1} doesn't have a part in that position.`)
      }

      const rewritten = rewrite(part, move.rule, move.direction)
      if (!rewritten) {
        return fail(
          'wrong-shape',
          `Going this way, ${REWRITE_PHRASES[move.rule]} needs ${NEEDED[move.rule][move.direction]}. ${format(part)} doesn't have it.`,
        )
      }
      return ok(replaceAt(line.value.formula, move.path, rewritten))
    }
  }
}

function withLine(proof: Proof, formula: Formula, scope: readonly number[], justification: Justification): Proof {
  return {
    ...proof,
    scope,
    lines: [...proof.lines, { formula, text: format(formula), scope, justification }],
  }
}

/**
 * Makes a move, if it's legal. The derivation passed in is left alone, and
 * a longer one comes back.
 */
export function play(proof: Proof, move: Move): Result<Proof, MoveError> {
  if (move.kind === 'push') {
    const scope = [...proof.scope, proof.fantasies]
    return ok({
      ...withLine(proof, move.premise, scope, { kind: 'premise' }),
      fantasies: proof.fantasies + 1,
    })
  }

  if (move.kind === 'pop') {
    if (proof.scope.length === 0) {
      return fail(
        'no-fantasy-open',
        "There's no fantasy to pop out of. You're already out in reality.",
      )
    }

    const inFantasy = (line: Line) => sameScope(line.scope, proof.scope)
    const premise = proof.lines.findIndex(inFantasy)
    const conclusion = proof.lines.reduce((last, line, index) => (inFantasy(line) ? index : last), -1)
    const first = proof.lines[premise]
    const last = proof.lines[conclusion]
    if (!first || !last) throw new Error('An open fantasy always has its premise in it.')

    return ok(
      withLine(proof, implies(first.formula, last.formula), proof.scope.slice(0, -1), {
        kind: 'fantasy',
        premise,
        conclusion,
      }),
    )
  }

  const formula = resultOf(proof, move)
  if (!formula.ok) return formula

  return ok(withLine(proof, formula.value, proof.scope, move))
}

/** Plays a whole list of moves from an empty derivation. */
export function playAll(moves: readonly Move[]): Result<Proof, MoveError> {
  let proof = EMPTY_PROOF
  for (const move of moves) {
    const next = play(proof, move)
    if (!next.ok) return next
    proof = next.value
  }
  return ok(proof)
}

export interface Option {
  readonly move: Exclude<Move, { kind: 'push' } | { kind: 'pop' }>
  /** The line the move would add, written out. */
  readonly result: string
}

const REWRITE_RULES: readonly RewriteRule[] = ['double-tilde', 'contrapositive', 'de-morgan', 'switcheroo']
const DIRECTIONS: readonly Direction[] = ['forward', 'backward']

/**
 * Everything that can be done with one line of a derivation, from where the
 * derivation is now. Joining isn't listed, since any two usable lines can be
 * joined, and that's a great many pairs.
 *
 * When a rule gives the same result from two different places in the line,
 * it's only listed once.
 */
export function optionsFor(proof: Proof, index: number): Option[] {
  const line = proof.lines[index]
  if (!line) return []

  if (canCarryOver(proof, index)) {
    return [{ move: { kind: 'carry-over', line: index }, result: line.text }]
  }
  if (!isUsable(proof, index)) return []

  const candidates: Option['move'][] = [
    { kind: 'separation', line: index, side: 'left' },
    { kind: 'separation', line: index, side: 'right' },
  ]

  proof.lines.forEach((_, other) => {
    if (!isUsable(proof, other)) return
    candidates.push({ kind: 'detachment', premise: index, implication: other })
    if (other !== index) candidates.push({ kind: 'detachment', premise: other, implication: index })
  })

  for (const rule of REWRITE_RULES) {
    for (const direction of DIRECTIONS) {
      for (const path of pathsOf(line.formula)) {
        candidates.push({ kind: 'rewrite', rule, direction, line: index, path })
      }
    }
  }

  const options: Option[] = []
  const seen = new Set<string>()

  for (const move of candidates) {
    const formula = resultOf(proof, move)
    if (!formula.ok) continue

    const result = format(formula.value)
    const key = `${move.kind === 'rewrite' ? move.rule : move.kind} ${result}`
    if (seen.has(key)) continue

    seen.add(key)
    options.push({ move, result })
  }

  return options
}
