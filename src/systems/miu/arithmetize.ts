import { err, ok, type Result } from '../shared/result'
import type { RuleNumber } from './rules'
import type { MiuString } from './strings'

/**
 * The MIU-system, retold as arithmetic.
 *
 * Write 3 for M, 1 for I, and 0 for U, and every string becomes a number
 * written in decimal. Every rule then becomes an operation on numbers. The
 * second half is the important one, and the rules in this file do it
 * honestly: they take numbers apart with division and remainders and put
 * them back together with multiplication and addition. Nothing here looks
 * at a symbol.
 *
 * The numbers are bigints, because rule 2 roughly squares them.
 */

const DIGIT_FOR: Readonly<Record<string, bigint>> = { M: 3n, I: 1n, U: 0n }
const SYMBOL_FOR: Readonly<Record<string, string>> = { '3': 'M', '1': 'I', '0': 'U' }

/** The number you get by writing 3 for M, 1 for I, and 0 for U. So MI is 31, and MU is 30. */
export function toNumber(string: MiuString): bigint {
  let number = 0n
  for (const symbol of string) {
    number = number * 10n + (DIGIT_FOR[symbol] ?? 0n)
  }
  return number
}

export type FromNumberError =
  | { readonly kind: 'negative'; readonly message: string }
  | { readonly kind: 'foreign-digit'; readonly digit: string; readonly message: string }

/**
 * The string a number spells, if it spells one. Only the digits 3, 1, and
 * 0 stand for symbols.
 *
 * A string that starts with U can't be recovered this way, since a number
 * doesn't keep its leading zeros. No theorem starts with U, so nothing
 * that matters is lost.
 */
export function toMiuString(number: bigint): Result<MiuString, FromNumberError> {
  if (number < 0n) {
    return err({ kind: 'negative', message: 'Only whole numbers from zero up spell strings.' })
  }

  const digits = number.toString()
  const foreign = [...digits].find((digit) => !(digit in SYMBOL_FOR))

  if (foreign !== undefined) {
    return err({
      kind: 'foreign-digit',
      digit: foreign,
      message: `Only the digits 3, 1, and 0 stand for symbols (M, I, and U). ${digits} has a ${foreign} in it, so it doesn't spell a string.`,
    })
  }

  return ok([...digits].map((digit) => SYMBOL_FOR[digit]).join('') as MiuString)
}

export interface ArithmeticRuleDescription {
  readonly rule: RuleNumber
  /** The rule as the book states it, in terms of numbers that have been made. */
  readonly pattern: string
  /** Any condition on the letters in the pattern. */
  readonly condition: string | null
  readonly summary: string
}

export const ARITHMETIC_RULES: readonly ArithmeticRuleDescription[] = [
  {
    rule: 1,
    pattern: '10m + 1 → 10 × (10m + 1)',
    condition: null,
    summary: 'If a number ends in 1, you can multiply it by 10.',
  },
  {
    rule: 2,
    pattern: '3 × 10ᵐ + n → 10ᵐ × (3 × 10ᵐ + n) + n',
    condition: 'n is less than 10ᵐ',
    summary: 'If a number starts with 3, you can shift it left by the length of the rest, and add the rest back on.',
  },
  {
    rule: 3,
    pattern: 'k × 10ᵐ⁺³ + 111 × 10ᵐ + n → k × 10ᵐ⁺¹ + n',
    condition: 'n is less than 10ᵐ',
    summary: 'Wherever 111 sits in a number, you can take it out and leave a single 0 in its place.',
  },
  {
    rule: 4,
    pattern: 'k × 10ᵐ⁺² + n → k × 10ᵐ + n',
    condition: 'n is less than 10ᵐ',
    summary: 'Wherever 00 sits in a number, you can close the gap.',
  },
]

/**
 * One way of applying an arithmetical rule to a number, with the values
 * the rule's letters take. The letters are the ones in `ARITHMETIC_RULES`.
 */
export type ArithmeticMove =
  | { readonly rule: 1; readonly m: bigint }
  | { readonly rule: 2; readonly m: number; readonly n: bigint }
  | { readonly rule: 3; readonly k: bigint; readonly m: number; readonly n: bigint }
  | { readonly rule: 4; readonly k: bigint; readonly m: number; readonly n: bigint }

export type ArithmeticApplication = ArithmeticMove & {
  /** The number it started from, written the way the rule sees it. */
  readonly before: string
  /** The number it makes, written the way the rule builds it. */
  readonly after: string
  readonly result: bigint
}

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** 10 raised to a power, written out with a superscript. */
export function powerOfTen(exponent: number): string {
  const raised = [...String(exponent)].map((digit) => SUPERSCRIPTS[Number(digit)]).join('')
  return `10${raised}`
}

const tenTo = (exponent: number) => 10n ** BigInt(exponent)

/** How many decimal digits a positive number has. */
function digitCount(number: bigint): number {
  let count = 0
  for (let rest = number; rest > 0n; rest /= 10n) count += 1
  return count
}

/**
 * Every way the four arithmetical rules apply to a number.
 *
 * They come out in the same order that `applicationsOf` lists the moves on
 * the matching string: rule 1, rule 2, then rules 3 and 4 working from the
 * most significant digits down, which is left to right in the string.
 *
 * The rules are about numbers in general, and will happily apply to one
 * that doesn't spell an MIU string. Starting from 31, that never comes up.
 */
export function arithmeticApplicationsOf(number: bigint): ArithmeticApplication[] {
  if (number <= 0n) return []

  const applications: ArithmeticApplication[] = []
  const digits = digitCount(number)

  if (number % 10n === 1n) {
    const m = number / 10n
    applications.push({
      rule: 1,
      m,
      before: `10 × ${m} + 1`,
      after: `10 × (10 × ${m} + 1)`,
      result: 10n * (10n * m + 1n),
    })
  }

  {
    const m = digits - 1
    if (number / tenTo(m) === 3n) {
      const n = number % tenTo(m)
      const whole = `3 × ${powerOfTen(m)} + ${n}`
      applications.push({
        rule: 2,
        m,
        n,
        before: whole,
        after: `${powerOfTen(m)} × (${whole}) + ${n}`,
        result: tenTo(m) * (3n * tenTo(m) + n) + n,
      })
    }
  }

  for (let m = digits - 3; m >= 0; m -= 1) {
    if ((number / tenTo(m)) % 1000n !== 111n) continue
    const k = number / tenTo(m + 3)
    const n = number % tenTo(m)
    applications.push({
      rule: 3,
      k,
      m,
      n,
      before: `${k} × ${powerOfTen(m + 3)} + 111 × ${powerOfTen(m)} + ${n}`,
      after: `${k} × ${powerOfTen(m + 1)} + ${n}`,
      result: k * tenTo(m + 1) + n,
    })
  }

  // With nothing to the left of the two zeros (k = 0) the rule would hand
  // back the number it started with, so those cases are left out.
  for (let m = digits - 3; m >= 0; m -= 1) {
    if ((number / tenTo(m)) % 100n !== 0n) continue
    const k = number / tenTo(m + 2)
    const n = number % tenTo(m)
    applications.push({
      rule: 4,
      k,
      m,
      n,
      before: `${k} × ${powerOfTen(m + 2)} + ${n}`,
      after: `${k} × ${powerOfTen(m)} + ${n}`,
      result: k * tenTo(m) + n,
    })
  }

  return applications
}

export type NumberVerdict =
  | {
      readonly kind: 'producible'
      /** What's left over when the number is divided by 3. */
      readonly remainder: 1 | 2
    }
  | {
      readonly kind: 'not-producible'
      readonly reason: 'wrong-shape'
      readonly explanation: string
    }
  | { readonly kind: 'not-producible'; readonly reason: 'multiple-of-three' }

/**
 * Decides whether a number is MIU-producible: whether it can be reached
 * from 31 with the four arithmetical rules.
 *
 * This is the MIU-system's decision procedure, said in numbers. A
 * producible number is a 3 followed by nothing but 1s and 0s, and it isn't
 * a multiple of 3.
 *
 * The second part is the count of I's in disguise. A number leaves the
 * same remainder on division by 3 as the sum of its digits does, and with
 * only a 3, some 1s, and some 0s to add up, that sum is 3 plus the number
 * of 1s.
 */
export function decideNumber(number: bigint): NumberVerdict {
  const wrongShape = (explanation: string): NumberVerdict => ({
    kind: 'not-producible',
    reason: 'wrong-shape',
    explanation,
  })

  if (number <= 0n) {
    return wrongShape('Every producible number starts with a 3, so none of them is this small.')
  }

  let rest = number

  for (; rest >= 10n; rest /= 10n) {
    const digit = rest % 10n
    if (digit !== 0n && digit !== 1n) {
      return wrongShape(
        digit === 3n
          ? 'The only 3 in a producible number is the one at the front. None of the four rules can make another.'
          : `The four rules only ever produce the digits 3, 1, and 0, and this has a ${digit} in it.`,
      )
    }
  }

  if (rest !== 3n) {
    return wrongShape(
      `Every producible number starts with a 3. The rules start from 31 and none of them touches the leading digit. This one starts with a ${rest}.`,
    )
  }

  const remainder = number % 3n
  if (remainder === 0n) return { kind: 'not-producible', reason: 'multiple-of-three' }

  return { kind: 'producible', remainder: remainder === 1n ? 1 : 2 }
}
