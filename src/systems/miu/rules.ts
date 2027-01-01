import { err, ok, type Result } from '../shared/result'
import type { MiuString } from './strings'

export type RuleNumber = 1 | 2 | 3 | 4

export interface RuleDescription {
  readonly rule: RuleNumber
  /** The rule as a pattern, e.g. "xI → xIU". */
  readonly pattern: string
  readonly summary: string
}

export const RULES: readonly RuleDescription[] = [
  {
    rule: 1,
    pattern: 'xI → xIU',
    summary: 'If a string ends in I, you can add a U to the end.',
  },
  {
    rule: 2,
    pattern: 'Mx → Mxx',
    summary: 'If a string starts with M, you can double everything after the M.',
  },
  {
    rule: 3,
    pattern: 'xIIIy → xUy',
    summary: "Anywhere three I's sit in a row, you can replace them with a single U.",
  },
  {
    rule: 4,
    pattern: 'xUUy → xy',
    summary: "Anywhere two U's sit in a row, you can drop them.",
  },
]

/**
 * A move someone wants to make. Rules 1 and 2 act on the whole string. Rules 3
 * and 4 can apply in more than one place, so they need to say where.
 */
export type Move =
  | { readonly rule: 1 }
  | { readonly rule: 2 }
  | { readonly rule: 3; readonly position: number }
  | { readonly rule: 4; readonly position: number }

/** A move that was legal, along with the string it produced. */
export type RuleApplication = Move & { readonly result: MiuString }

export type RuleErrorKind =
  | 'does-not-end-in-i'
  | 'does-not-start-with-m'
  | 'no-iii-here'
  | 'no-uu-here'
  | 'position-out-of-range'

export interface RuleError {
  readonly kind: RuleErrorKind
  readonly rule: RuleNumber
  readonly message: string
}

/** Applies one rule to one string, or explains why it can't be applied. */
export function applyRule(string: MiuString, move: Move): Result<MiuString, RuleError> {
  switch (move.rule) {
    case 1: {
      if (!string.endsWith('I')) {
        return err({
          kind: 'does-not-end-in-i',
          rule: 1,
          message: `Rule 1 only works on a string that ends in I. ${string} ends in ${string.at(-1)}, so there's no final I to put a U after.`,
        })
      }
      return ok(`${string}U` as MiuString)
    }

    case 2: {
      if (!string.startsWith('M')) {
        return err({
          kind: 'does-not-start-with-m',
          rule: 2,
          message: `Rule 2 doubles whatever comes after a leading M. ${string} doesn't start with M, so there's nothing for the rule to grab onto.`,
        })
      }
      const rest = string.slice(1)
      return ok(`M${rest}${rest}` as MiuString)
    }

    case 3:
      return replaceAt(string, move.position, 'III', 'U', {
        kind: 'no-iii-here',
        rule: 3,
        need: "three consecutive I's (III) to replace with a U",
      })

    case 4:
      return replaceAt(string, move.position, 'UU', '', {
        kind: 'no-uu-here',
        rule: 4,
        need: "two consecutive U's (UU) to drop",
      })
  }
}

function replaceAt(
  string: MiuString,
  position: number,
  target: string,
  replacement: string,
  failure: { kind: RuleErrorKind; rule: RuleNumber; need: string },
): Result<MiuString, RuleError> {
  const lastStart = string.length - target.length

  if (!Number.isInteger(position) || position < 0 || position > lastStart) {
    return err({
      kind: 'position-out-of-range',
      rule: failure.rule,
      message: `Rule ${failure.rule} requires ${failure.need}. ${string} has ${string.length} symbols, so there's no room for that starting at symbol ${position + 1}.`,
    })
  }

  const found = string.slice(position, position + target.length)

  if (found !== target) {
    return err({
      kind: failure.kind,
      rule: failure.rule,
      message: `Rule ${failure.rule} requires ${failure.need}. Starting at symbol ${position + 1}, ${string} has ${found} instead.`,
    })
  }

  const before = string.slice(0, position)
  const after = string.slice(position + target.length)
  return ok(`${before}${replacement}${after}` as MiuString)
}

/**
 * Every legal move from a string, in rule order and then left to right.
 *
 * Two different moves can land on the same string (dropping either pair of
 * U's from MUUU gives MU). Both are listed, because they're different moves.
 */
export function applicationsOf(string: MiuString): RuleApplication[] {
  const moves: Move[] = [{ rule: 1 }, { rule: 2 }]

  for (let position = 0; position <= string.length - 3; position += 1) {
    if (string.startsWith('III', position)) moves.push({ rule: 3, position })
  }

  for (let position = 0; position <= string.length - 2; position += 1) {
    if (string.startsWith('UU', position)) moves.push({ rule: 4, position })
  }

  const applications: RuleApplication[] = []

  for (const move of moves) {
    const outcome = applyRule(string, move)
    if (outcome.ok) applications.push({ ...move, result: outcome.value })
  }

  return applications
}
