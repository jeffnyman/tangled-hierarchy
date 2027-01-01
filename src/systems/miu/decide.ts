import { iCount, type MiuString } from './strings'

export type Verdict =
  | {
      readonly kind: 'theorem'
      readonly iCount: number
      /** The I-count mod 3. For a theorem it's always 1 or 2. */
      readonly remainder: 1 | 2
    }
  | {
      readonly kind: 'not-a-theorem'
      readonly reason: 'does-not-start-with-m' | 'm-after-the-start' | 'i-count-divisible-by-three'
      readonly iCount: number
      readonly explanation: string
    }

/**
 * Decides whether a string is a theorem of the MIU-system, without deriving
 * anything.
 *
 * This is reasoning *about* the system rather than inside it. Three facts do
 * all the work:
 *
 * 1. Every theorem starts with M, and no rule ever adds, moves, or removes an
 *    M. So a theorem is an M followed by nothing but I's and U's.
 * 2. The axiom MI has one I. Rule 2 doubles the I-count, rule 3 lowers it by
 *    three, and rules 1 and 4 leave it alone. None of those can turn a number
 *    that isn't divisible by 3 into one that is.
 * 3. Going the other way, every M-string whose I-count isn't divisible by 3
 *    really can be derived.
 *
 * So the answer is always available instantly, which is exactly what the
 * search can't offer.
 */
export function decide(string: MiuString): Verdict {
  const count = iCount(string)

  if (!string.startsWith('M')) {
    return {
      kind: 'not-a-theorem',
      reason: 'does-not-start-with-m',
      iCount: count,
      explanation: `Every theorem starts with M. The axiom does, and no rule ever removes or moves that M. ${string} starts with ${string.charAt(0)}.`,
    }
  }

  if (string.includes('M', 1)) {
    return {
      kind: 'not-a-theorem',
      reason: 'm-after-the-start',
      iCount: count,
      explanation: `No rule ever creates a new M, so a theorem has exactly one, right at the front. ${string} has another M further along.`,
    }
  }

  const remainder = count % 3

  if (remainder === 0) {
    return {
      kind: 'not-a-theorem',
      reason: 'i-count-divisible-by-three',
      iCount: count,
      explanation: `${string} has ${describeCount(count)}, and ${count} is divisible by 3. The axiom starts you off with one I, and no rule can ever get you from an I-count that isn't divisible by 3 to one that is.`,
    }
  }

  return { kind: 'theorem', iCount: count, remainder: remainder === 1 ? 1 : 2 }
}

function describeCount(count: number): string {
  if (count === 0) return "no I's at all"
  if (count === 1) return 'one I'
  return `${count} I's`
}
