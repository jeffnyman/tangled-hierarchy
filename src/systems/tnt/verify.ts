import { err, ok, type Result } from '../shared/result'
import { format, sameFormula, substitute, termSize, type Formula, type Term } from './formula'
import { decode, encode } from './godel'
import { parseFormula } from './parser'
import { canCarryOver, EMPTY_PROOF, isUsable, optionsFor, play, type AxiomNumber, type Move, type Proof } from './proof'

/*
 * Checking a derivation that arrives as nothing but its lines.
 *
 * The derivation builder is told which rule each line came from. Here
 * nobody says. For each line, every rule is tried against the lines
 * before it until one is found that produces it, or none does.
 *
 * That takes a bounded amount of work for a derivation of a given length.
 * It's the reason "is this a proof of that?" is a question with a
 * guaranteed answer, even though "is there a proof of that?" isn't.
 */

/** The term that a variable in a pattern lines up with in a formula shaped like it, if there is one. */
function termOpposite(pattern: Formula, name: string, target: Formula): Term | null {
  const inTerm = (one: Term, other: Term): Term | null => {
    if (one.kind === 'variable') return one.name === name ? other : null
    if (one.kind === 'zero') return null
    if (one.kind === 'successor') return other.kind === 'successor' ? inTerm(one.of, other.of) : null
    return other.kind === one.kind ? (inTerm(one.left, other.left) ?? inTerm(one.right, other.right)) : null
  }

  switch (pattern.kind) {
    case 'equals':
      return target.kind === 'equals'
        ? (inTerm(pattern.left, target.left) ?? inTerm(pattern.right, target.right))
        : null
    case 'not':
      return target.kind === 'not' ? termOpposite(pattern.operand, name, target.operand) : null
    case 'forall':
    case 'exists':
      return target.kind === pattern.kind && pattern.variable !== name
        ? termOpposite(pattern.body, name, target.body)
        : null
    default:
      return target.kind === pattern.kind
        ? (termOpposite(pattern.left, name, target.left) ?? termOpposite(pattern.right, name, target.right))
        : null
  }
}

/** The term that, put in for a variable throughout a pattern, gives exactly the target. */
function termPutIn(pattern: Formula, name: string, target: Formula): Term | null {
  const term = termOpposite(pattern, name, target)
  return term && sameFormula(substitute(pattern, name, term), target) ? term : null
}

/** Where a variable appears in a formula, numbered as the terms would be once a bigger term stood in each place. */
function placesOf(formula: Formula, name: string, size: number): number[] {
  const places: number[] = []
  let next = 0

  const inTerm = (term: Term) => {
    if (term.kind === 'variable' && term.name === name) {
      places.push(next)
      next += size
      return
    }
    next += 1
    if (term.kind === 'successor') inTerm(term.of)
    if (term.kind === 'sum' || term.kind === 'product') {
      inTerm(term.left)
      inTerm(term.right)
    }
  }

  const inFormula = (part: Formula) => {
    switch (part.kind) {
      case 'equals':
        inTerm(part.left)
        inTerm(part.right)
        return
      case 'not':
        inFormula(part.operand)
        return
      case 'forall':
      case 'exists':
        inFormula(part.body)
        return
      default:
        inFormula(part.left)
        inFormula(part.right)
    }
  }

  inFormula(formula)
  return places
}

/** A move that adds the given formula to a derivation, if any rule allows one. */
export function justify(proof: Proof, formula: Formula): Move | null {
  const text = format(formula)
  const gives = (move: Move) => {
    const played = play(proof, move)
    return played.ok && played.value.lines.at(-1)?.text === text
  }

  for (const axiom of [1, 2, 3, 4, 5] as const satisfies readonly AxiomNumber[]) {
    for (const move of [{ kind: 'axiom', axiom }, { kind: 'axiom', axiom, austere: true }] as const) {
      if (gives(move)) return move
    }
  }

  for (const [index, line] of proof.lines.entries()) {
    if (canCarryOver(proof, index) && line.text === text) return { kind: 'carry-over', line: index }
    if (!isUsable(proof, index)) continue

    const option = optionsFor(proof, index).find((candidate) => candidate.result === text)
    if (option) return option.move

    if (line.formula.kind === 'forall') {
      const term = termPutIn(line.formula.body, line.formula.variable, formula)
      const move: Move | null = term && { kind: 'specification', line: index, term }
      if (move && gives(move)) return move
    }

    if (formula.kind === 'exists') {
      const term = termPutIn(formula.body, formula.variable, line.formula)
      const move: Move | null = term && {
        kind: 'existence',
        line: index,
        occurrences: placesOf(formula.body, formula.variable, termSize(term)),
        variable: formula.variable,
      }
      if (move && gives(move)) return move
    }
  }

  return null
}

export interface VerifyError {
  /** Which of the strings the trouble is at, counted from zero. */
  readonly index: number
  readonly message: string
}

/**
 * Checks a derivation given as its strings in order: formulas, with a [
 * by itself for each push and a ] by itself for each pop. Hands back the
 * derivation with a rule found for every line, or the first line that
 * doesn't follow.
 */
export function verify(strings: readonly string[]): Result<Proof, VerifyError> {
  let proof = EMPTY_PROOF
  const fail = (index: number, message: string) => err<VerifyError>({ index, message })

  for (let index = 0; index < strings.length; index += 1) {
    const text = strings[index] ?? ''

    if (text === '[' || text === ']') {
      const following = strings[index + 1]

      if (following === undefined || following === '[' || following === ']') {
        return fail(
          index,
          text === '['
            ? 'A [ has to be followed by a formula: the premise of the fantasy being pushed into.'
            : 'A ] has to be followed by a formula: the <x⊃y> that the fantasy produced.',
        )
      }

      const formula = parseFormula(following)
      if (!formula.ok) return fail(index + 1, `This isn't a well-formed formula. ${formula.error.message}`)

      const next = play(proof, text === '[' ? { kind: 'push', premise: formula.value } : { kind: 'pop' })
      if (!next.ok) return fail(index, next.error.message)

      const produced = next.value.lines.at(-1)?.text
      if (produced !== format(formula.value)) {
        return fail(
          index + 1,
          `Popping out of this fantasy gives ${produced ?? 'nothing'}: its premise, a ⊃, and its last line. That's the only thing that can come after the ].`,
        )
      }

      proof = next.value
      index += 1
      continue
    }

    const formula = parseFormula(text)
    if (!formula.ok) return fail(index, `This isn't a well-formed formula. ${formula.error.message}`)

    const move = justify(proof, formula.value)
    if (!move) {
      return fail(
        index,
        `${format(formula.value)} isn't an axiom, and no rule gets it from the lines before it.`,
      )
    }

    const next = play(proof, move)
    if (!next.ok) return fail(index, next.error.message)
    proof = next.value
  }

  return ok(proof)
}

export type ProofPairVerdict =
  | { readonly isPair: true; readonly proof: Proof }
  | { readonly isPair: false; readonly reason: string; readonly line?: number }

/**
 * Whether two numbers form a proof-pair: the first is the Gödel number of
 * a derivation, and the second is the Gödel number of that derivation's
 * last line.
 *
 * This always gives an answer, and the amount of work is bounded by the
 * size of the first number.
 */
export function proofPair(derivation: string | bigint, theorem: string | bigint): ProofPairVerdict {
  const decoded = decode(derivation)
  if (!decoded.ok) return { isPair: false, reason: decoded.error.message }

  const checked = verify(decoded.value.lines)
  if (!checked.ok) {
    return { isPair: false, line: checked.error.index, reason: checked.error.message }
  }

  const last = checked.value.lines.at(-1)
  if (!last) return { isPair: false, reason: 'There are no lines in this derivation.' }

  if (checked.value.scope.length > 0) {
    return {
      isPair: false,
      reason: 'The derivation stops inside a fantasy, so its last line is only a supposition and not a theorem.',
    }
  }

  const claimed = typeof theorem === 'bigint' ? theorem.toString() : theorem.replace(/[\s,_]/g, '')
  const actual = encode(last.text)

  if (!actual.ok || actual.value.digits !== claimed) {
    return {
      isPair: false,
      reason: `The derivation is a good one, but it ends with ${last.text}, and that isn't the string the second number stands for.`,
    }
  }

  return { isPair: true, proof: checked.value }
}
