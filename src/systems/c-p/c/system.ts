import { tqSystem, type TqString } from '../../pq-tq/tq'
import { err, ok, type Result } from '../../shared/result'
import { hyphenCount, parseSymbols, type ParseError } from '../core/input'

declare const cBrand: unique symbol

/**
 * A string made of nothing but C and hyphens.
 *
 * The C-system is the tq-system with one symbol and one rule added. It keeps
 * every tq theorem as it is. The strings it adds are these.
 */
export type CString = string & { readonly [cBrand]: true }

/** The rule as a pattern. The hyphens after x and y are part of it, and they matter. */
export const C_RULE_PATTERN = 'x-ty-qz → Cz'

export const C_RULE_SUMMARY =
  'Take a tq theorem with at least two hyphens in each of its first two groups. Write C, then its third group.'

export type CFormErrorKind = 'no-c' | 'extra-c' | 'c-not-first' | 'no-hyphens'

export interface CFormError {
  readonly kind: CFormErrorKind
  readonly message: string
}

export type CRuleError =
  | { readonly kind: 'not-well-formed'; readonly message: string }
  | {
      readonly kind: 'group-too-short'
      /** Which of the tq string's groups has only one hyphen. */
      readonly group: 'x' | 'y'
      readonly message: string
    }

/**
 * One family of tq theorems, followed until it stepped past the length being
 * looked for. A family is an axiom and everything the tq rule makes from it.
 */
export interface Attempt {
  /** How many hyphens the family has before its t. */
  readonly x: number
  /** The first theorem in the family that comes out too long. */
  readonly overshoot: TqString
}

export type CVerdict =
  | {
      readonly kind: 'theorem'
      readonly z: number
      /** A tq derivation, axiom first, ending at a theorem the C rule turns into this string. */
      readonly derivation: readonly TqString[]
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'not-well-formed'
      readonly formError: CFormError
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'no-tq-theorem'
      readonly z: number
      /** Every family that could have led here, and where each one went past. */
      readonly attempts: readonly Attempt[]
      readonly explanation: string
    }

/**
 * Turns whatever someone typed into a C string, if it is one. Whitespace,
 * lowercase letters, and fancy dashes are all forgiven.
 */
export function parseCString(input: string): Result<CString, ParseError> {
  return parseSymbols<CString>(
    input,
    ['C', '-'],
    'There is nothing here yet. Type a C followed by some hyphens.',
    (symbol, position) => {
      const base = `The strings the C-system adds are made of just two symbols: C and the hyphen. "${symbol}" (symbol ${position + 1}) isn't one of them.`
      return symbol === 'T' || symbol === 'Q'
        ? `${base} Strings with t and q in them belong to the tq-system, and the C-system takes those theorems over unchanged.`
        : base
    },
  )
}

/** Checks that a string is a C followed by hyphens, and reports how many hyphens. */
export function analyzeC(string: CString): Result<number, CFormError> {
  const cCount = string.split('C').length - 1

  if (cCount === 0) {
    return err({ kind: 'no-c', message: 'A well-formed string starts with a C. This one has none.' })
  }
  if (cCount > 1) {
    return err({
      kind: 'extra-c',
      message: `A well-formed string has exactly one C. This one has ${cCount}.`,
    })
  }
  if (!string.startsWith('C')) {
    return err({
      kind: 'c-not-first',
      message: 'In a well-formed string the C comes first, with every hyphen after it.',
    })
  }
  if (string.length === 1) {
    return err({
      kind: 'no-hyphens',
      message: 'A well-formed string has at least one hyphen after the C.',
    })
  }

  return ok(string.length - 1)
}

/** The string C followed by z hyphens. */
export function cString(z: number): CString {
  if (!Number.isInteger(z) || z < 1) {
    throw new RangeError('A C string has at least one hyphen after the C.')
  }
  return `C${'-'.repeat(z)}` as CString
}

/**
 * Applies the C-system's one rule to a tq string.
 *
 * Like the tq rule, it cares only about shape. Hand it a well-formed tq
 * string that isn't a theorem and it will produce a C string that isn't one
 * either.
 */
export function applyCRule(string: TqString): Result<CString, CRuleError> {
  const form = tqSystem.analyze(string)

  if (!form.ok) {
    return err({
      kind: 'not-well-formed',
      message: `The rule only applies to a string with the shape x-ty-qz. ${form.error.message}`,
    })
  }

  const { x, y, z } = form.value

  if (x < 2) {
    return err({
      kind: 'group-too-short',
      group: 'x',
      message:
        "The rule needs the shape x-ty-qz. That's an x and then one more hyphen before the t, so at least two hyphens. Here there's only one.",
    })
  }
  if (y < 2) {
    return err({
      kind: 'group-too-short',
      group: 'y',
      message:
        "The rule needs the shape x-ty-qz. That's a y and then one more hyphen between the t and the q, so at least two hyphens. Here there's only one.",
    })
  }

  return ok(cString(z))
}

/**
 * Decides whether a C string is a theorem, by looking for a tq theorem the
 * C rule could have made it from.
 *
 * That sounds like a search that might never end, but it can't run away. The
 * tq rule only ever makes strings longer, so each family of tq theorems
 * either lands on the length being looked for or steps past it, and only so
 * many families start out short enough to matter. Nothing here divides, or
 * knows what a factor is.
 */
export function decideC(string: CString): CVerdict {
  const analyzed = analyzeC(string)

  if (!analyzed.ok) {
    return { kind: 'not-a-theorem', reason: 'not-well-formed', formError: analyzed.error }
  }

  const z = analyzed.value
  const attempts: Attempt[] = []

  for (let x = 2; ; x += 1) {
    const derivation: TqString[] = [tqSystem.axiom(x)]
    let current = step(derivation[0] as TqString)
    derivation.push(current)

    while (thirdGroup(current) < z) {
      current = step(current)
      derivation.push(current)
    }

    if (thirdGroup(current) === z) {
      return { kind: 'theorem', z, derivation }
    }

    attempts.push({ x, overshoot: current })

    // This family went past on its very first step, and every later family
    // starts out longer still.
    if (derivation.length === 2) break
  }

  const families =
    attempts.length === 1
      ? 'Even the shortest one that qualifies is already too long'
      : `Each family of them steps right over that length, and there are only ${attempts.length} families that start out short enough to matter`

  return {
    kind: 'not-a-theorem',
    reason: 'no-tq-theorem',
    z,
    attempts,
    explanation: `The rule would need a tq theorem with at least two hyphens in each of its first two groups and exactly ${hyphenCount(z)} in its third. ${families}.`,
  }
}

function step(string: TqString): TqString {
  const next = tqSystem.applyRule(string)
  if (!next.ok) throw new Error('The tq rule always applies to a tq theorem.')
  return next.value
}

function thirdGroup(string: TqString): number {
  const form = tqSystem.analyze(string)
  if (!form.ok) throw new Error('Every tq theorem is well-formed.')
  return form.value.z
}

/** What a C string says when hyphens are read as numbers. Null if it isn't well-formed. */
export function readC(string: CString): string | null {
  const analyzed = analyzeC(string)
  return analyzed.ok ? `${analyzed.value} is composite` : null
}

/**
 * The fact the C-system is built to capture, seen from outside: a number is
 * composite when it's the product of two numbers that are both at least two.
 *
 * This always agrees with `decideC`, but the system never computes it.
 */
export function isComposite(z: number): boolean {
  for (let factor = 2; factor * factor <= z; factor += 1) {
    if (z % factor === 0) return true
  }
  return false
}
