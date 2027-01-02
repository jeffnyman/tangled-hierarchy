import { err, ok, type Result } from '../../shared/result'
import { hyphenCount, parseSymbols, type ParseError } from '../core/input'

declare const pBrand: unique symbol

/**
 * A string made of nothing but the P-system's symbols: P, D, N, F, and the
 * hyphen. Whether it's well-formed, let alone a theorem, is a separate
 * question.
 */
export type PString = string & { readonly [pBrand]: true }

/**
 * The three shapes a well-formed string can have. Every count is a number of
 * hyphens, and is at least one.
 *
 * - `dnd`: x hyphens, DND, y hyphens
 * - `df`: z hyphens, DF, x hyphens
 * - `prime`: P, then z hyphens
 */
export type PForm =
  | { readonly kind: 'dnd'; readonly x: number; readonly y: number }
  | { readonly kind: 'df'; readonly z: number; readonly x: number }
  | { readonly kind: 'prime'; readonly z: number }

export type PFormError =
  | { readonly kind: 'empty-group'; readonly message: string }
  | { readonly kind: 'no-such-shape'; readonly message: string }

export type RuleNumber = 1 | 2 | 3 | 4

/** The two axiom schemas and four rules, as patterns and in plain words. */
export const P_AXIOMS = [
  {
    pattern: 'xyDNDx',
    summary: 'Any two runs of hyphens, then DND, then the first run again.',
  },
  { pattern: 'P--', summary: 'Just this one string.' },
] as const

export const P_RULES: Readonly<
  Record<RuleNumber, { readonly pattern: string; readonly summary: string }>
> = {
  1: {
    pattern: 'xDNDy → xDNDxy',
    summary: 'Put a copy of the run before DND onto the front of the run after it.',
  },
  2: {
    pattern: '--DNDz → zDF--',
    summary: 'From a DND string that starts with exactly two hyphens, start a DF string.',
  },
  3: {
    pattern: 'zDFx and x-DNDz → zDFx-',
    summary: 'Add one hyphen to the end of a DF string, if you have the DND string that licenses it.',
  },
  4: {
    pattern: 'z-DFz → Pz-',
    summary: 'When the run before DF is exactly one hyphen longer than the run after it, write P.',
  },
}

/**
 * One way of adding a line to a derivation. Lines are referred to by their
 * position, counting from zero.
 */
export type Move =
  | {
      readonly kind: 'dnd-axiom'
      /** The run that appears on both sides of the DND. */
      readonly x: number
      /** The extra run that makes the left side longer. */
      readonly y: number
    }
  | { readonly kind: 'prime-axiom' }
  | { readonly kind: 'rule-1'; readonly from: number }
  | { readonly kind: 'rule-2'; readonly from: number }
  | { readonly kind: 'rule-3'; readonly df: number; readonly dnd: number }
  | { readonly kind: 'rule-4'; readonly from: number }

/** One line of a derivation: a string, and the move that put it there. */
export interface ProofLine {
  readonly string: PString
  readonly form: PForm
  readonly move: Move
}

/**
 * A derivation in the P-system.
 *
 * In the MIU, pq, and tq systems every string comes from exactly one earlier
 * string, so a derivation is a path. Here rule 3 needs two earlier strings
 * at once. A derivation is a list of lines, each one pointing back at the
 * line or lines it was made from.
 */
export type Proof = readonly ProofLine[]

export type MoveError =
  | { readonly kind: 'no-such-line'; readonly message: string }
  | { readonly kind: 'wrong-shape'; readonly rule: RuleNumber; readonly message: string }
  | { readonly kind: 'already-there'; readonly line: number; readonly message: string }

export type PVerdict =
  | { readonly kind: 'theorem'; readonly form: PForm }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'not-well-formed'
      readonly formError: PFormError
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'no-derivation'
      readonly form: PForm
      readonly explanation: string
    }

const SHAPES =
  'A well-formed string has one of three shapes: hyphens, DND, hyphens; or hyphens, DF, hyphens; or a P followed by hyphens.'

/**
 * Turns whatever someone typed into a string of the P-system, if it is one.
 * Whitespace, lowercase letters, and fancy dashes are all forgiven.
 */
export function parsePString(input: string): Result<PString, ParseError> {
  return parseSymbols<PString>(
    input,
    ['P', 'D', 'N', 'F', '-'],
    'There is nothing here yet. A P-system string needs at least one symbol.',
    (symbol, position) =>
      `The P-system has five symbols: P, D, N, F, and the hyphen. "${symbol}" (symbol ${position + 1}) isn't one of them.`,
  )
}

/** Checks whether a string is well-formed and, if so, reports its shape. */
export function analyze(string: PString): Result<PForm, PFormError> {
  const infix = /^(-*)(DND|DF)(-*)$/.exec(string)

  if (infix) {
    const [, left = '', operator = '', right = ''] = infix

    if (left.length === 0 || right.length === 0) {
      return err({
        kind: 'empty-group',
        message: `A well-formed string has at least one hyphen on each side of the ${operator}. There's nothing ${left.length === 0 ? 'before' : 'after'} it.`,
      })
    }

    return ok(
      operator === 'DND'
        ? { kind: 'dnd', x: left.length, y: right.length }
        : { kind: 'df', z: left.length, x: right.length },
    )
  }

  const prime = /^P(-*)$/.exec(string)

  if (prime) {
    const hyphens = prime[1] ?? ''

    if (hyphens.length === 0) {
      return err({
        kind: 'empty-group',
        message: 'A well-formed string has at least one hyphen after the P.',
      })
    }

    return ok({ kind: 'prime', z: hyphens.length })
  }

  return err({ kind: 'no-such-shape', message: `${SHAPES} This one doesn't match any of them.` })
}

/** Builds the string with a given shape. The counts must be whole numbers of at least one. */
export function formString(form: PForm): PString {
  const run = (count: number) => {
    if (!Number.isInteger(count) || count < 1) {
      throw new RangeError('Every run of hyphens in a well-formed string has at least one hyphen.')
    }
    return '-'.repeat(count)
  }

  switch (form.kind) {
    case 'dnd':
      return `${run(form.x)}DND${run(form.y)}` as PString
    case 'df':
      return `${run(form.z)}DF${run(form.x)}` as PString
    case 'prime':
      return `P${run(form.z)}` as PString
  }
}

/** The shape a move would produce, or why the move isn't legal. */
function resultOf(proof: Proof, move: Move): Result<PForm, MoveError> {
  switch (move.kind) {
    case 'dnd-axiom':
      return ok({ kind: 'dnd', x: move.x + move.y, y: move.x })

    case 'prime-axiom':
      return ok({ kind: 'prime', z: 2 })

    case 'rule-1': {
      const line = lineAt(proof, move.from)
      if (!line.ok) return line

      if (line.value.form.kind !== 'dnd') {
        return err(
          wrongShape(1, `Rule 1 works on a string with DND in it. ${line.value.string} isn't one.`),
        )
      }

      const { x, y } = line.value.form
      return ok({ kind: 'dnd', x, y: x + y })
    }

    case 'rule-2': {
      const line = lineAt(proof, move.from)
      if (!line.ok) return line

      if (line.value.form.kind !== 'dnd') {
        return err(
          wrongShape(2, `Rule 2 works on a string with DND in it. ${line.value.string} isn't one.`),
        )
      }
      if (line.value.form.x !== 2) {
        return err(
          wrongShape(
            2,
            `Rule 2 needs exactly two hyphens before the DND. ${line.value.string} has ${line.value.form.x}.`,
          ),
        )
      }

      return ok({ kind: 'df', z: line.value.form.y, x: 2 })
    }

    case 'rule-3': {
      const df = lineAt(proof, move.df)
      if (!df.ok) return df
      const dnd = lineAt(proof, move.dnd)
      if (!dnd.ok) return dnd

      if (df.value.form.kind !== 'df' || dnd.value.form.kind !== 'dnd') {
        return err(
          wrongShape(
            3,
            `Rule 3 needs two strings: one with DF in it and one with DND in it. It was given ${df.value.string} and ${dnd.value.string}.`,
          ),
        )
      }

      const { z, x } = df.value.form
      const needed = formString({ kind: 'dnd', x: x + 1, y: z })

      if (dnd.value.string !== needed) {
        return err(
          wrongShape(
            3,
            `To add a hyphen to the end of ${df.value.string}, rule 3 needs ${needed}: one more hyphen than ${df.value.string} has after its DF, then DND, then the run ${df.value.string} starts with. ${dnd.value.string} isn't that.`,
          ),
        )
      }

      return ok({ kind: 'df', z, x: x + 1 })
    }

    case 'rule-4': {
      const line = lineAt(proof, move.from)
      if (!line.ok) return line

      if (line.value.form.kind !== 'df') {
        return err(
          wrongShape(4, `Rule 4 works on a string with DF in it. ${line.value.string} isn't one.`),
        )
      }

      const { z, x } = line.value.form

      if (z !== x + 1) {
        return err(
          wrongShape(
            4,
            `Rule 4 needs the run before the DF to be exactly one hyphen longer than the run after it. In ${line.value.string} there ${z === 1 ? 'is' : 'are'} ${z} before and ${x} after.`,
          ),
        )
      }

      return ok({ kind: 'prime', z })
    }
  }
}

function lineAt(proof: Proof, index: number): Result<ProofLine, MoveError> {
  const line = proof[index]
  return line
    ? ok(line)
    : err({ kind: 'no-such-line', message: `There is no line ${index + 1} in this derivation.` })
}

function wrongShape(rule: RuleNumber, message: string): MoveError {
  return { kind: 'wrong-shape', rule, message }
}

/**
 * Adds a line to a derivation, if the move is legal. The derivation passed
 * in is left alone, and a longer one comes back.
 *
 * A string that's already in the derivation isn't added a second time.
 */
export function addLine(proof: Proof, move: Move): Result<Proof, MoveError> {
  if (move.kind === 'dnd-axiom') {
    for (const count of [move.x, move.y]) {
      if (!Number.isInteger(count) || count < 1) {
        throw new RangeError('Both runs in the axiom schema xyDNDx have at least one hyphen.')
      }
    }
  }

  const form = resultOf(proof, move)
  if (!form.ok) return form

  const string = formString(form.value)
  const existing = proof.findIndex((line) => line.string === string)

  if (existing !== -1) {
    return err({
      kind: 'already-there',
      line: existing,
      message: `You already have ${string}. It's line ${existing + 1}.`,
    })
  }

  return ok([...proof, { string, form: form.value, move }])
}

/**
 * Every way a rule can be applied to the lines of a derivation to get a
 * string that isn't in it yet. Axioms aren't listed. There are infinitely
 * many of those, and they're always available.
 */
export function applicableMoves(
  proof: Proof,
): { readonly move: Move; readonly result: PString }[] {
  const candidates: Move[] = []

  proof.forEach((line, index) => {
    if (line.form.kind === 'dnd') {
      candidates.push({ kind: 'rule-1', from: index })
      candidates.push({ kind: 'rule-2', from: index })
    } else if (line.form.kind === 'df') {
      proof.forEach((other, otherIndex) => {
        if (other.form.kind === 'dnd') candidates.push({ kind: 'rule-3', df: index, dnd: otherIndex })
      })
      candidates.push({ kind: 'rule-4', from: index })
    }
  })

  const moves: { move: Move; result: PString }[] = []
  const seen = new Set(proof.map((line) => line.string))

  for (const move of candidates) {
    const form = resultOf(proof, move)
    if (!form.ok) continue

    const result = formString(form.value)
    if (seen.has(result)) continue

    seen.add(result)
    moves.push({ move, result })
  }

  return moves
}

/**
 * Why a well-formed string has no derivation, or null if it has one.
 *
 * This reasons the way the pq and tq checkers do, from the rules themselves.
 * Each rule only ever makes strings longer, so it can be run backward until
 * it stops, and each kind of string can only have come from one place.
 */
function whyNot(form: PForm): string | null {
  const string = formString(form)

  switch (form.kind) {
    case 'dnd': {
      const { x, y } = form
      let remaining = y
      let undone = 0

      while (remaining > x) {
        remaining -= x
        undone += 1
      }

      // An axiom's right-hand run is strictly shorter than its left-hand one.
      if (remaining < x) return null

      const sameLength =
        "That isn't an axiom. In an axiom the run after the DND is shorter than the run before it, and here the two are the same length."

      if (undone === 0) {
        return `Rule 1 always leaves more hyphens after the DND than before it, so it can't have produced ${string}. ${sameLength}`
      }

      const bottom = formString({ kind: 'dnd', x, y: remaining })
      return `Undo rule 1 ${undone === 1 ? 'once' : `${undone} times`} and you reach ${bottom}, where it can't be undone any further. ${sameLength}`
    }

    case 'df': {
      const { z, x } = form

      if (x === 1) {
        return 'Every DF theorem has at least two hyphens after the DF. Rule 2 puts two there, and rule 3 only ever adds more.'
      }

      for (let d = 2; d <= x; d += 1) {
        const needed: PForm = { kind: 'dnd', x: d, y: z }
        const reason = whyNot(needed)

        if (reason) {
          const source =
            d === 2
              ? `Every DF string with ${hyphenCount(z)} before the DF starts out from rule 2, which needs ${formString(needed)}`
              : `Getting as far as ${hyphenCount(d)} after the DF takes rule 3, which needs ${formString(needed)}`
          return `${source}. That one isn't a theorem. ${reason}`
        }
      }

      return null
    }

    case 'prime': {
      const { z } = form

      if (z === 2) return null

      if (z === 1) {
        return "The only axiom with a P in it is P--, and rule 4 always produces a P with at least three hyphens after it. There's no way to arrive at a single hyphen."
      }

      const needed: PForm = { kind: 'df', z, x: z - 1 }
      const reason = whyNot(needed)

      return reason
        ? `The only way to get ${string} is rule 4, which needs ${formString(needed)}. That one isn't a theorem. ${reason}`
        : null
    }
  }
}

/** Decides whether a string is a theorem, and says why not when it isn't. */
export function decide(string: PString): PVerdict {
  const form = analyze(string)

  if (!form.ok) {
    return { kind: 'not-a-theorem', reason: 'not-well-formed', formError: form.error }
  }

  const explanation = whyNot(form.value)

  return explanation
    ? { kind: 'not-a-theorem', reason: 'no-derivation', form: form.value, explanation }
    : { kind: 'theorem', form: form.value }
}

/**
 * A complete derivation ending in the string with a given shape, or null if
 * that string isn't a theorem. Every line is added through `addLine`, so the
 * derivation is checked as it's built.
 *
 * These get long. A derivation of the P string for a number n takes roughly
 * n times the logarithm of n lines.
 */
export function proofOf(form: PForm): Proof | null {
  if (whyNot(form)) return null

  let proof: Proof = []

  const add = (move: Move): number => {
    const next = addLine(proof, move)
    if (!next.ok) throw new Error(next.error.message)
    proof = next.value
    return proof.length - 1
  }

  /** Derives xDNDy and returns the line it ends up on. */
  const deriveDnd = (x: number, y: number): number => {
    const remainder = y % x
    let line = add({ kind: 'dnd-axiom', x: remainder, y: x - remainder })
    for (let length = remainder; length < y; length += x) {
      line = add({ kind: 'rule-1', from: line })
    }
    return line
  }

  /** Derives zDFx and returns the line it ends up on. */
  const deriveDf = (z: number, x: number): number => {
    let line = add({ kind: 'rule-2', from: deriveDnd(2, z) })
    for (let d = 3; d <= x; d += 1) {
      line = add({ kind: 'rule-3', df: line, dnd: deriveDnd(d, z) })
    }
    return line
  }

  switch (form.kind) {
    case 'dnd':
      deriveDnd(form.x, form.y)
      break
    case 'df':
      deriveDf(form.z, form.x)
      break
    case 'prime':
      if (form.z === 2) add({ kind: 'prime-axiom' })
      else add({ kind: 'rule-4', from: deriveDf(form.z, form.z - 1) })
      break
  }

  return proof
}

/** What a well-formed string says when runs of hyphens are read as numbers. */
export function readForm(form: PForm): string {
  switch (form.kind) {
    case 'dnd':
      return `${form.x} does not divide ${form.y}`
    case 'df':
      return `${form.z} is divisor-free up to ${form.x}`
    case 'prime':
      return `${form.z} is prime`
  }
}

/**
 * Whether a string's reading is a true statement about numbers. This is
 * plain arithmetic, done from outside. It always agrees with `decide`, but
 * the system never computes it.
 *
 * "Divisor-free up to x" means that nothing from 2 through x divides the
 * number. With x at 1 there's nothing to check, and the system has no
 * theorems of that shape, so the reading gives out there and this returns
 * null.
 */
export function readingIsTrue(form: PForm): boolean | null {
  const divisorFree = (z: number, upTo: number) => {
    for (let d = 2; d <= upTo; d += 1) {
      if (z % d === 0) return false
    }
    return true
  }

  switch (form.kind) {
    case 'dnd':
      return form.y % form.x !== 0
    case 'df':
      return form.x === 1 ? null : divisorFree(form.z, form.x)
    case 'prime':
      return form.z >= 2 && divisorFree(form.z, form.z - 1)
  }
}
