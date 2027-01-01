import { describe, expect, it } from 'vitest'
import { decide } from './decide'
import { reachableStrings } from './search'
import type { MiuString } from './strings'

const miu = (text: string) => text as MiuString

/** Every string of I's and U's up to a given length, with an M in front. */
function mStringsUpTo(length: number): MiuString[] {
  let tails = ['']
  const all: string[] = ['M']
  for (let size = 1; size < length; size += 1) {
    tails = tails.flatMap((tail) => [`${tail}I`, `${tail}U`])
    all.push(...tails.map((tail) => `M${tail}`))
  }
  return all.map(miu)
}

describe('decide', () => {
  it('says the axiom is a theorem', () => {
    expect(decide(miu('MI'))).toEqual({ kind: 'theorem', iCount: 1, remainder: 1 })
  })

  it('says MU is not a theorem, and why', () => {
    const verdict = decide(miu('MU'))
    expect(verdict).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'i-count-divisible-by-three',
      iCount: 0,
    })
    if (verdict.kind === 'not-a-theorem') {
      expect(verdict.explanation).toContain("MU has no I's at all, and 0 is divisible by 3")
    }
  })

  it("rejects three I's", () => {
    expect(decide(miu('MIII'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'i-count-divisible-by-three',
      iCount: 3,
    })
  })

  it('reports the remainder for a theorem', () => {
    expect(decide(miu('MIIUIII'))).toEqual({ kind: 'theorem', iCount: 5, remainder: 2 })
  })

  it('rejects a string that does not start with M', () => {
    expect(decide(miu('IM'))).toMatchObject({ reason: 'does-not-start-with-m' })
  })

  it('rejects a string with a second M', () => {
    expect(decide(miu('MIMI'))).toMatchObject({ reason: 'm-after-the-start' })
  })

  it('agrees with an actual search on every short string', () => {
    // Short theorems can need long detours. MIUUUI is six symbols, but every
    // derivation of it passes through a string of at least thirteen.
    const reachable = reachableStrings({ maxLength: 18, maxDepth: 40, maxStrings: 1_000_000 })
    expect(reachable.complete).toBe(true)

    for (const string of mStringsUpTo(6)) {
      const isTheorem = decide(string).kind === 'theorem'
      expect(reachable.strings.has(string), `${string} derivable`).toBe(isTheorem)
    }
  })

  it('never calls a derived string a non-theorem', () => {
    const reachable = reachableStrings({ maxLength: 14, maxDepth: 40, maxStrings: 1_000_000 })

    for (const string of reachable.strings) {
      expect(decide(string).kind, string).toBe('theorem')
    }
  })
})
