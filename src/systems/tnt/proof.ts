import { err, ok, type Result } from '../shared/result'
import {
  allVariables,
  and,
  equals,
  exists,
  forall,
  format,
  formationProblem,
  formatTerm,
  freeVariables,
  implies,
  not,
  occurrencesIn,
  or,
  pathsOf,
  product,
  quantifiedVariables,
  renameVariables,
  replaceAt,
  replaceOccurrences,
  sameFormula,
  sameTerm,
  subformulaAt,
  substitute,
  successor,
  sum,
  variable,
  variablesOfTerm,
  ZERO,
  type Formula,
  type Path,
  type Term,
} from './formula'

const a = variable('a')
const b = variable('b')

/** The five axioms, exactly as the book gives them. */
export const AXIOMS: readonly Formula[] = [
  forall('a', not(equals(successor(a), ZERO))),
  forall('a', equals(sum(a, ZERO), a)),
  forall('a', forall('b', equals(sum(a, successor(b)), successor(sum(a, b))))),
  forall('a', equals(product(a, ZERO), ZERO)),
  forall('a', forall('b', equals(product(a, successor(b)), sum(product(a, b), a)))),
]

export type AxiomNumber = 1 | 2 | 3 | 4 | 5

/**
 * The same five axioms in austere TNT, where a is the only letter and the
 * second variable is a′. These are the spellings that have Gödel numbers.
 */
export const AUSTERE_AXIOMS: readonly Formula[] = AXIOMS.map((axiom) =>
  renameVariables(axiom, new Map([['b', 'a′']])),
)

/**
 * The rules that swap one form for another, anywhere inside a line. The
 * first four come over from the Propositional Calculus unchanged. The
 * fifth, interchange, is TNT's own.
 *
 * Forward is the direction each is written in here:
 *
 * - double-tilde: x becomes ~~x
 * - contrapositive: <x⊃y> becomes <~y⊃~x>
 * - de-morgan: <~x∧~y> becomes ~<x∨y>
 * - switcheroo: <x∨y> becomes <~x⊃y>
 * - interchange: ∀u:~x becomes ~∃u:x
 */
export type RewriteRule = 'double-tilde' | 'contrapositive' | 'de-morgan' | 'switcheroo' | 'interchange'
export type Direction = 'forward' | 'backward'

export const RULE_NAMES = {
  axiom: 'Axiom',
  joining: 'Joining',
  separation: 'Separation',
  'double-tilde': 'Double-tilde',
  fantasy: 'Fantasy',
  'carry-over': 'Carry-over',
  detachment: 'Detachment',
  contrapositive: 'Contrapositive',
  'de-morgan': "De Morgan's",
  switcheroo: 'Switcheroo',
  specification: 'Specification',
  generalization: 'Generalization',
  interchange: 'Interchange',
  existence: 'Existence',
  symmetry: 'Symmetry',
  transitivity: 'Transitivity',
  'add-s': 'Add S',
  'drop-s': 'Drop S',
  induction: 'Induction',
} as const

export type RuleName = keyof typeof RULE_NAMES

/** The rules TNT adds to the ones it takes over from the Propositional Calculus. */
export const RULES: readonly { readonly rule: RuleName; readonly statement: string }[] = [
  {
    rule: 'specification',
    statement:
      'If ∀u:x is a theorem, then so is x, and so is x with every u replaced by one and the same term. The term must not contain any variable that is quantified in x.',
  },
  {
    rule: 'generalization',
    statement:
      "If x is a theorem in which the variable u is free, then ∀u:x is a theorem. Inside a fantasy, no generalizing on a variable that is free in the fantasy's premise.",
  },
  { rule: 'interchange', statement: '∀u:~ and ~∃u: are interchangeable anywhere inside a theorem.' },
  {
    rule: 'existence',
    statement:
      'If a term appears in a theorem, any or all of its appearances can be replaced by a variable that appears nowhere else in the theorem, with ∃ and that variable put in front. The term may contain variables only if they are free.',
  },
  { rule: 'symmetry', statement: 'If r=s is a theorem, then so is s=r.' },
  { rule: 'transitivity', statement: 'If r=s and s=t are theorems, then so is r=t.' },
  { rule: 'add-s', statement: 'If r=t is a theorem, then Sr=St is a theorem.' },
  { rule: 'drop-s', statement: 'If Sr=St is a theorem, then r=t is a theorem.' },
  {
    rule: 'induction',
    statement:
      'Let X{u} be a formula in which u is free. If ∀u:<X{u}⊃X{Su/u}> and X{0/u} are both theorems, then ∀u:X{u} is a theorem.',
  },
]

/** One way of adding a line to a derivation. Lines are referred to by position, counting from zero. */
export type Move =
  | { readonly kind: 'push'; readonly premise: Formula }
  | { readonly kind: 'pop' }
  /** Writes down an axiom. With austere set, it's spelled with a′ where the usual spelling has b. */
  | { readonly kind: 'axiom'; readonly axiom: AxiomNumber; readonly austere?: boolean }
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
  /** Strips the leading quantifier and puts a term in for its variable. */
  | { readonly kind: 'specification'; readonly line: number; readonly term: Term }
  | { readonly kind: 'generalization'; readonly line: number; readonly variable: string }
  | {
      readonly kind: 'existence'
      readonly line: number
      /** Which appearances of a term to replace, as numbered by occurrencesIn. */
      readonly occurrences: readonly number[]
      /** The new variable to put in their place. */
      readonly variable: string
    }
  | { readonly kind: 'symmetry'; readonly line: number }
  | { readonly kind: 'transitivity'; readonly first: number; readonly second: number }
  | { readonly kind: 'add-s'; readonly line: number }
  | { readonly kind: 'drop-s'; readonly line: number }
  | { readonly kind: 'induction'; readonly step: number; readonly base: number }

export type LineMove = Exclude<Move, { kind: 'push' } | { kind: 'pop' }>

/** Where a line came from. */
export type Justification =
  | { readonly kind: 'premise' }
  | { readonly kind: 'fantasy'; readonly premise: number; readonly conclusion: number }
  | LineMove

export interface Line {
  readonly formula: Formula
  /** The formula written out. */
  readonly text: string
  /**
   * The fantasies this line sits inside, outermost first. A line with an
   * empty scope is out in reality, and is a theorem.
   */
  readonly scope: readonly number[]
  readonly justification: Justification
}

/**
 * A derivation, as far as it has gotten. Nothing here is ever changed in
 * place. Each move hands back a new derivation one line longer.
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
  | 'variable-not-free'
  | 'free-in-premise'
  | 'would-be-captured'
  | 'variable-in-use'
  | 'term-not-free'
  | 'not-well-formed'

export interface MoveError {
  readonly kind: MoveErrorKind
  readonly message: string
}

const fail = (kind: MoveErrorKind, message: string) => err<MoveError>({ kind, message })

const sameScope = (one: readonly number[], other: readonly number[]) =>
  one.length === other.length && one.every((fantasy, index) => fantasy === other[index])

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

/** The premises of the fantasies that are open right now, outermost first, with their line numbers. */
export function openPremises(proof: Proof): { readonly index: number; readonly line: Line }[] {
  return proof.scope.flatMap((fantasy) => {
    const index = proof.lines.findIndex(
      (line) => line.justification.kind === 'premise' && line.scope.at(-1) === fantasy,
    )
    const line = proof.lines[index]
    return line ? [{ index, line }] : []
  })
}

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

    case 'interchange':
      if (forward) {
        return formula.kind === 'forall' && formula.body.kind === 'not'
          ? not(exists(formula.variable, formula.body.operand))
          : null
      }
      return formula.kind === 'not' && formula.operand.kind === 'exists'
        ? forall(formula.operand.variable, not(formula.operand.body))
        : null
  }
}

const REWRITE_PHRASES: Readonly<Record<RewriteRule, string>> = {
  'double-tilde': 'the double-tilde rule',
  contrapositive: 'the contrapositive rule',
  'de-morgan': "De Morgan's rule",
  switcheroo: 'the switcheroo rule',
  interchange: 'the rule of interchange',
}

const NEEDED: Readonly<Record<RewriteRule, Readonly<Record<Direction, string>>>> = {
  'double-tilde': { forward: 'any formula', backward: 'a formula that starts with ~~' },
  contrapositive: { forward: 'the shape <x⊃y>', backward: 'the shape <~y⊃~x>' },
  'de-morgan': { forward: 'the shape <~x∧~y>', backward: 'the shape ~<x∨y>' },
  switcheroo: { forward: 'the shape <x∨y>', backward: 'the shape <~x⊃y>' },
  interchange: { forward: 'the shape ∀u:~x', backward: 'the shape ~∃u:x' },
}

const list = (names: readonly string[]) =>
  names.length <= 1
    ? names.join('')
    : `${names.slice(0, -1).join(', ')}${names.length > 2 ? ',' : ''} and ${names.at(-1) ?? ''}`

/** The formula a move would add, or why the move isn't legal. */
function resultOf(proof: Proof, move: LineMove): Result<Formula, MoveError> {
  switch (move.kind) {
    case 'axiom': {
      const axiom = (move.austere ? AUSTERE_AXIOMS : AXIOMS)[move.axiom - 1]
      if (!axiom) return fail('no-such-line', `There are five axioms, and ${move.axiom} isn't one of their numbers.`)
      return ok(axiom)
    }

    case 'carry-over': {
      const line = proof.lines[move.line]
      if (!line) return fail('no-such-line', `There is no line ${move.line + 1} in this derivation.`)

      if (proof.scope.length === 0) {
        return fail('nothing-to-carry', "The carry-over rule brings a line into a fantasy, and you aren't in one.")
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
      if (!part) return fail('no-such-part', `Line ${move.line + 1} doesn't have a part in that position.`)

      const rewritten = rewrite(part, move.rule, move.direction)
      if (!rewritten) {
        return fail(
          'wrong-shape',
          `Going this way, ${REWRITE_PHRASES[move.rule]} needs ${NEEDED[move.rule][move.direction]}. ${format(part)} doesn't have it.`,
        )
      }
      return ok(replaceAt(line.value.formula, move.path, rewritten))
    }

    case 'specification': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line
      const { formula } = line.value

      if (formula.kind !== 'forall') {
        return fail(
          'wrong-shape',
          `The rule of specification needs a line that starts with ∀ and a variable. Line ${move.line + 1} is ${line.value.text}, and it doesn't. (A ∀ deeper inside the line doesn't count. The quantifier has to govern the whole line.)`,
        )
      }

      const quantified = quantifiedVariables(formula.body)
      const caught = variablesOfTerm(move.term).filter((name) => quantified.includes(name))

      if (caught.length > 0) {
        return fail(
          'would-be-captured',
          `The term ${formatTerm(move.term)} contains ${list(caught)}, and ${caught.length === 1 ? 'that variable is' : 'those variables are'} quantified in ${format(formula.body)}. Putting the term in would hand ${caught.length === 1 ? 'its' : 'their'} meaning over to a quantifier that has nothing to do with it. The term you put in for ${formula.variable} must not contain any variable that is quantified in what follows the ∀${formula.variable}:.`,
        )
      }
      return ok(substitute(formula.body, formula.variable, move.term))
    }

    case 'generalization': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line

      if (!freeVariables(line.value.formula).includes(move.variable)) {
        return fail(
          'variable-not-free',
          quantifiedVariables(line.value.formula).includes(move.variable)
            ? `You can only generalize on a variable that is free in the line, and in ${line.value.text} the variable ${move.variable} already has a quantifier.`
            : `You can only generalize on a variable that is free in the line, and ${move.variable} doesn't appear in ${line.value.text}.`,
        )
      }

      const blocking = openPremises(proof).find(({ line: premise }) =>
        freeVariables(premise.formula).includes(move.variable),
      )
      if (blocking) {
        return fail(
          'free-in-premise',
          `No generalizing on ${move.variable} here. You're inside a fantasy whose premise, ${blocking.line.text} on line ${blocking.index + 1}, has ${move.variable} free in it. The premise assumes something about one particular ${move.variable}, and nothing that follows from it is entitled to say "for every ${move.variable}." Once you've popped out of that fantasy, the restriction is gone.`,
        )
      }
      return ok(forall(move.variable, line.value.formula))
    }

    case 'existence': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line
      const { formula } = line.value

      const every = occurrencesIn(formula)
      const chosen = [...new Set(move.occurrences)].sort((one, other) => one - other)
      const picked = chosen.map((index) => every[index])
      const first = picked[0]

      if (!first || picked.some((occurrence) => !occurrence)) {
        return fail('no-such-part', 'The rule of existence needs at least one appearance of a term to replace.')
      }
      if (picked.some((occurrence) => occurrence?.text !== first.text)) {
        return fail(
          'wrong-shape',
          'The rule of existence replaces appearances of one and the same term. These are different terms.',
        )
      }
      if (allVariables(formula).includes(move.variable)) {
        return fail(
          'variable-in-use',
          `The variable you bring in has to be one that doesn't already appear in the line, and ${move.variable} appears in ${line.value.text}. Pick a different one.`,
        )
      }

      const names = variablesOfTerm(first.term)
      const caught = names.filter((name) => picked.some((occurrence) => occurrence?.bound.includes(name)))
      if (caught.length > 0) {
        return fail(
          'term-not-free',
          `The term ${first.text} contains ${list(caught)}, which ${caught.length === 1 ? 'is' : 'are'} governed by a quantifier where the term sits. A term can only be replaced this way if every variable in it is free. Otherwise the new ∃${move.variable}: would be standing outside the quantifier that says what ${list(caught)} ${caught.length === 1 ? 'is' : 'are'}.`,
        )
      }

      return ok(exists(move.variable, replaceOccurrences(formula, chosen, variable(move.variable))))
    }

    case 'symmetry': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line

      if (line.value.formula.kind !== 'equals') {
        return fail(
          'wrong-shape',
          `The symmetry rule turns r=s into s=r, so it needs a line that is a bare equation. Line ${move.line + 1} is ${line.value.text}. If the equation is behind a ∀, use specification to get it out first.`,
        )
      }
      return ok(equals(line.value.formula.right, line.value.formula.left))
    }

    case 'transitivity': {
      const first = usableLine(proof, move.first)
      if (!first.ok) return first
      const second = usableLine(proof, move.second)
      if (!second.ok) return second

      if (first.value.formula.kind !== 'equals' || second.value.formula.kind !== 'equals') {
        const culprit = first.value.formula.kind !== 'equals' ? move.first : move.second
        return fail(
          'wrong-shape',
          `The transitivity rule needs two bare equations, r=s and s=t. Line ${culprit + 1} isn't a bare equation.`,
        )
      }
      if (!sameTerm(first.value.formula.right, second.value.formula.left)) {
        return fail(
          'wrong-shape',
          `The transitivity rule needs r=s and s=t, with exactly the same s in the middle. Line ${move.first + 1} ends with ${formatTerm(first.value.formula.right)}, and line ${move.second + 1} starts with ${formatTerm(second.value.formula.left)}.`,
        )
      }
      return ok(equals(first.value.formula.left, second.value.formula.right))
    }

    case 'add-s': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line

      if (line.value.formula.kind !== 'equals') {
        return fail(
          'wrong-shape',
          `Adding S turns r=t into Sr=St, so it needs a line that is a bare equation. Line ${move.line + 1} is ${line.value.text}.`,
        )
      }
      return ok(equals(successor(line.value.formula.left), successor(line.value.formula.right)))
    }

    case 'drop-s': {
      const line = usableLine(proof, move.line)
      if (!line.ok) return line
      const { formula } = line.value

      if (formula.kind !== 'equals' || formula.left.kind !== 'successor' || formula.right.kind !== 'successor') {
        return fail(
          'wrong-shape',
          `Dropping S turns Sr=St into r=t, so it needs a bare equation with an S at the front of both sides. Line ${move.line + 1} is ${line.value.text}.`,
        )
      }
      return ok(equals(formula.left.of, formula.right.of))
    }

    case 'induction': {
      const step = usableLine(proof, move.step)
      if (!step.ok) return step
      const base = usableLine(proof, move.base)
      if (!base.ok) return base
      const { formula } = step.value

      if (formula.kind !== 'forall' || formula.body.kind !== 'implies') {
        return fail(
          'wrong-shape',
          `The rule of induction needs a line of the shape ∀u:<X{u}⊃X{Su/u}>: for every u, if X holds of u then it holds of Su. Line ${move.step + 1} is ${step.value.text}, which isn't that shape.`,
        )
      }

      const name = formula.variable
      const claim = formula.body.left

      if (!freeVariables(claim).includes(name)) {
        return fail(
          'wrong-shape',
          `In line ${move.step + 1}, the part before the ⊃ is ${format(claim)}, and ${name} isn't free in it. Induction on ${name} needs a statement about ${name}.`,
        )
      }

      const next = substitute(claim, name, successor(variable(name)))
      if (!sameFormula(formula.body.right, next)) {
        return fail(
          'wrong-shape',
          `In line ${move.step + 1}, what comes after the ⊃ has to be what comes before it with every ${name} replaced by S${name}. That would be ${format(next)}, and what's there is ${format(formula.body.right)}.`,
        )
      }

      const start = substitute(claim, name, ZERO)
      if (!sameFormula(base.value.formula, start)) {
        return fail(
          'wrong-shape',
          `Induction needs a first case to stand on: ${format(claim)} with every ${name} replaced by 0, which is ${format(start)}. Line ${move.base + 1} is ${base.value.text}.`,
        )
      }

      return ok(forall(name, claim))
    }
  }
}

/** Refuses a result that the formation rules don't allow, which joining and the fantasy rule can produce. */
function wellFormed(formula: Formula): Result<Formula, MoveError> {
  const problem = formationProblem(formula)
  return problem
    ? fail('not-well-formed', `That would give ${format(formula)}, which isn't well-formed. ${problem}`)
    : ok(formula)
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
    const premise = wellFormed(move.premise)
    if (!premise.ok) return premise

    const scope = [...proof.scope, proof.fantasies]
    return ok({
      ...withLine(proof, move.premise, scope, { kind: 'premise' }),
      fantasies: proof.fantasies + 1,
    })
  }

  if (move.kind === 'pop') {
    if (proof.scope.length === 0) {
      return fail('no-fantasy-open', "There's no fantasy to pop out of. You're already out in reality.")
    }

    const inFantasy = (line: Line) => sameScope(line.scope, proof.scope)
    const premise = proof.lines.findIndex(inFantasy)
    const conclusion = proof.lines.reduce((last, line, index) => (inFantasy(line) ? index : last), -1)
    const first = proof.lines[premise]
    const last = proof.lines[conclusion]
    if (!first || !last) throw new Error('An open fantasy always has its premise in it.')

    const formula = wellFormed(implies(first.formula, last.formula))
    if (!formula.ok) return formula

    return ok(
      withLine(proof, formula.value, proof.scope.slice(0, -1), { kind: 'fantasy', premise, conclusion }),
    )
  }

  const formula = resultOf(proof, move)
  if (!formula.ok) return formula

  const checked = wellFormed(formula.value)
  if (!checked.ok) return checked

  return ok(withLine(proof, checked.value, proof.scope, move))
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
  readonly move: LineMove
  /** The line the move would add, written out. */
  readonly result: string
}

const REWRITE_RULES: readonly RewriteRule[] = [
  'double-tilde',
  'contrapositive',
  'de-morgan',
  'switcheroo',
  'interchange',
]
const DIRECTIONS: readonly Direction[] = ['forward', 'backward']

/** The name of the rule a move uses. */
export function ruleOf(move: LineMove): RuleName {
  return move.kind === 'rewrite' ? move.rule : move.kind
}

/**
 * Everything that can be done with one line of a derivation, from where the
 * derivation is now, that doesn't need anything more to be chosen.
 *
 * Specification is listed only in its plainest form, stripping the
 * quantifier and leaving the variable as it is. Putting in some other
 * term, and the rule of existence, both need choices made first.
 */
export function optionsFor(proof: Proof, index: number): Option[] {
  const line = proof.lines[index]
  if (!line) return []

  if (canCarryOver(proof, index)) {
    return [{ move: { kind: 'carry-over', line: index }, result: line.text }]
  }
  if (!isUsable(proof, index)) return []

  const candidates: LineMove[] = [
    { kind: 'symmetry', line: index },
    { kind: 'add-s', line: index },
    { kind: 'drop-s', line: index },
    { kind: 'separation', line: index, side: 'left' },
    { kind: 'separation', line: index, side: 'right' },
  ]

  if (line.formula.kind === 'forall') {
    candidates.push({ kind: 'specification', line: index, term: variable(line.formula.variable) })
  }
  for (const name of freeVariables(line.formula)) {
    candidates.push({ kind: 'generalization', line: index, variable: name })
  }

  proof.lines.forEach((_, other) => {
    if (!isUsable(proof, other)) return

    candidates.push({ kind: 'transitivity', first: index, second: other })
    candidates.push({ kind: 'detachment', premise: index, implication: other })
    candidates.push({ kind: 'induction', step: index, base: other })

    if (other !== index) {
      candidates.push({ kind: 'transitivity', first: other, second: index })
      candidates.push({ kind: 'detachment', premise: other, implication: index })
      candidates.push({ kind: 'induction', step: other, base: index })
    }
  })

  for (const rule of REWRITE_RULES) {
    for (const direction of DIRECTIONS) {
      for (const path of pathsOf(line.formula)) {
        candidates.push({ kind: 'rewrite', rule, direction, line: index, path })
      }
    }
  }

  // Joining goes last. Any two lines can be joined, so there's a lot of it,
  // and it's rarely the thing being looked for.
  proof.lines.forEach((_, other) => {
    if (!isUsable(proof, other)) return
    candidates.push({ kind: 'joining', left: index, right: other })
    if (other !== index) candidates.push({ kind: 'joining', left: other, right: index })
  })

  const options: Option[] = []
  const seen = new Set<string>()

  for (const move of candidates) {
    const formula = resultOf(proof, move)
    if (!formula.ok || formationProblem(formula.value)) continue

    const result = format(formula.value)
    const key = `${ruleOf(move)} ${result}`
    if (seen.has(key)) continue

    seen.add(key)
    options.push({ move, result })
  }

  return options
}

/** The variables that could be brought in by the rule of existence: ones the line doesn't use. */
export function unusedVariables(formula: Formula, howMany = 5): string[] {
  const used = new Set(allVariables(formula))
  const unused: string[] = []

  for (let primes = 0; unused.length < howMany; primes += 1) {
    for (const letter of ['a', 'b', 'c', 'd', 'e']) {
      const name = letter + '′'.repeat(primes)
      if (!used.has(name) && unused.length < howMany) unused.push(name)
    }
  }
  return unused
}
