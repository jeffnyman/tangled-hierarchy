import { describe, expect, it } from 'vitest'
import {
  arithmeticApplicationsOf,
  decideNumber,
  powerOfTen,
  toMiuString,
  toNumber,
} from './arithmetize'
import { decide } from './decide'
import { applicationsOf } from './rules'
import { reachableStrings } from './search'
import type { MiuString } from './strings'

const miu = (text: string) => text as MiuString

/** Every string of a given length that is an M followed by I's and U's. */
function wellFormed(length: number): MiuString[] {
  let tails = ['']
  for (let i = 1; i < length; i += 1) tails = tails.flatMap((tail) => [`${tail}I`, `${tail}U`])
  return tails.map((tail) => miu(`M${tail}`))
}

describe('toNumber and toMiuString', () => {
  it.each([
    ['MI', 31n],
    ['MU', 30n],
    ['MIU', 310n],
    ['MUIIU', 30110n],
  ])('writes %s as %d, and reads it back', (text, number) => {
    expect(toNumber(miu(text))).toBe(number)
    expect(toMiuString(number)).toEqual({ ok: true, value: text })
  })

  it('handles numbers far too big for an ordinary number', () => {
    const long = miu(`M${'IU'.repeat(40)}`)
    const number = toNumber(long)
    expect(number.toString()).toHaveLength(81)
    expect(toMiuString(number)).toEqual({ ok: true, value: long })
  })

  it('says which digit does not stand for a symbol', () => {
    expect(toMiuString(3120n)).toEqual({
      ok: false,
      error: {
        kind: 'foreign-digit',
        digit: '2',
        message:
          "Only the digits 3, 1, and 0 stand for symbols (M, I, and U). 3120 has a 2 in it, so it doesn't spell a string.",
      },
    })
  })

  it('has no string for a negative number', () => {
    expect(toMiuString(-31n)).toMatchObject({ ok: false, error: { kind: 'negative' } })
  })
})

describe('powerOfTen', () => {
  it('writes the exponent as a superscript', () => {
    expect([0, 3, 12].map(powerOfTen)).toEqual(['10⁰', '10³', '10¹²'])
  })
})

describe('arithmeticApplicationsOf', () => {
  it('multiplies a number ending in 1 by ten', () => {
    expect(arithmeticApplicationsOf(31n)[0]).toEqual({
      rule: 1,
      m: 3n,
      before: '10 × 3 + 1',
      after: '10 × (10 × 3 + 1)',
      result: 310n,
    })
  })

  it('doubles everything after a leading 3', () => {
    expect(arithmeticApplicationsOf(310n)).toEqual([
      {
        rule: 2,
        m: 2,
        n: 10n,
        before: '3 × 10² + 10',
        after: '10² × (3 × 10² + 10) + 10',
        result: 31010n,
      },
    ])
  })

  it('takes out a 111 and leaves a 0, wherever one sits', () => {
    const rule3 = arithmeticApplicationsOf(31111n).filter((application) => application.rule === 3)
    expect(rule3).toEqual([
      { rule: 3, k: 3n, m: 1, n: 1n, before: '3 × 10⁴ + 111 × 10¹ + 1', after: '3 × 10² + 1', result: 301n },
      { rule: 3, k: 31n, m: 0, n: 0n, before: '31 × 10³ + 111 × 10⁰ + 0', after: '31 × 10¹ + 0', result: 310n },
    ])
  })

  it('closes up a 00', () => {
    const rule4 = arithmeticApplicationsOf(30010n).filter((application) => application.rule === 4)
    expect(rule4).toEqual([
      { rule: 4, k: 3n, m: 2, n: 10n, before: '3 × 10⁴ + 10', after: '3 × 10² + 10', result: 310n },
    ])
  })

  it('has nothing to do to a number no rule fits', () => {
    expect(arithmeticApplicationsOf(52n)).toEqual([])
    expect(arithmeticApplicationsOf(0n)).toEqual([])
  })

  it('does not count closing a gap that has nothing to its left', () => {
    expect(arithmeticApplicationsOf(7n)).toEqual([])
  })

  it('makes exactly the moves the string rules make, in the same order', () => {
    const { strings } = reachableStrings({ maxLength: 12, maxDepth: 40, maxStrings: 5000 })
    expect(strings.size).toBeGreaterThan(200)

    for (const string of strings) {
      const typographical = applicationsOf(string)
      const arithmetical = arithmeticApplicationsOf(toNumber(string))

      expect(arithmetical.map((application) => application.rule), string).toEqual(
        typographical.map((application) => application.rule),
      )
      expect(arithmetical.map((application) => application.result), string).toEqual(
        typographical.map((application) => toNumber(application.result)),
      )
    }
  })

  it('takes each number apart into pieces that really do add back up to it', () => {
    const { strings } = reachableStrings({ maxLength: 10, maxDepth: 40, maxStrings: 5000 })

    for (const string of strings) {
      const number = toNumber(string)

      for (const move of arithmeticApplicationsOf(number)) {
        const ten = (exponent: number) => 10n ** BigInt(exponent)
        const rebuilt =
          move.rule === 1
            ? 10n * move.m + 1n
            : move.rule === 2
              ? 3n * ten(move.m) + move.n
              : move.rule === 3
                ? move.k * ten(move.m + 3) + 111n * ten(move.m) + move.n
                : move.k * ten(move.m + 2) + move.n

        expect(rebuilt, `${string}, rule ${move.rule}`).toBe(number)
        if (move.rule !== 1) expect(move.n < ten(move.m), string).toBe(true)
      }
    }
  })
})

describe('decideNumber', () => {
  it('says 31 is producible and 30 is not', () => {
    expect(decideNumber(31n)).toEqual({ kind: 'producible', remainder: 1 })
    expect(decideNumber(30n)).toEqual({ kind: 'not-producible', reason: 'multiple-of-three' })
  })

  it.each([
    [52n, 'has a 2 in it'],
    [13n, 'The only 3'],
    [51n, 'starts with a 5'],
    [11n, 'starts with a 1'],
    [331n, 'The only 3'],
    [3120n, 'has a 2 in it'],
    [0n, 'none of them is this small'],
    [-31n, 'none of them is this small'],
  ])('says %d has the wrong shape', (number, reason) => {
    const verdict = decideNumber(number)
    expect(verdict).toMatchObject({ kind: 'not-producible', reason: 'wrong-shape' })
    if (verdict.kind === 'not-producible' && verdict.reason === 'wrong-shape') {
      expect(verdict.explanation).toContain(reason)
    }
  })

  it('agrees with the string decision procedure on every short string', () => {
    for (let length = 1; length <= 12; length += 1) {
      for (const string of wellFormed(length)) {
        const producible = decideNumber(toNumber(string)).kind === 'producible'
        expect(producible, string).toBe(decide(string).kind === 'theorem')
      }
    }
  })

  it('agrees with an actual search from 31', () => {
    const { strings } = reachableStrings({ maxLength: 10, maxDepth: 40, maxStrings: 5000 })
    for (const string of strings) {
      expect(decideNumber(toNumber(string)).kind, string).toBe('producible')
    }
  })
})
