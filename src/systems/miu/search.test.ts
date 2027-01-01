import { describe, expect, it } from 'vitest'
import { applyRule } from './rules'
import { DEFAULT_SEARCH_LIMITS, reachableStrings, searchFor } from './search'
import { AXIOM, type MiuString } from './strings'

const miu = (text: string) => text as MiuString

describe('searchFor', () => {
  it('finds the axiom without making a move', () => {
    expect(searchFor(AXIOM)).toEqual({ kind: 'found', derivation: [], explored: 1 })
  })

  it('finds a shortest derivation of a theorem', () => {
    const result = searchFor(miu('MUI'))
    expect(result.kind).toBe('found')
    if (result.kind === 'found') {
      expect(result.derivation.map((step) => step.result)).toEqual(['MII', 'MIIII', 'MUI'])
    }
  })

  it('returns a derivation whose every step is a legal move', () => {
    const result = searchFor(miu('MUIIU'))
    expect(result.kind).toBe('found')
    if (result.kind !== 'found') return

    let current = AXIOM
    for (const step of result.derivation) {
      const outcome = applyRule(current, step)
      expect(outcome).toEqual({ ok: true, value: step.result })
      current = step.result
    }
    expect(current).toBe('MUIIU')
  })

  it('never finds MU, it just runs out of places to look', () => {
    const result = searchFor(miu('MU'))
    expect(result.kind).toBe('exhausted')
  })

  it('gives up when it runs out of budget', () => {
    const result = searchFor(miu('MU'), { maxLength: 40, maxDepth: 40, maxStrings: 500 })
    expect(result).toEqual({ kind: 'gave-up', explored: 500 })
  })

  it('cannot find a theorem whose derivation needs more room than it has', () => {
    const cramped = searchFor(miu('MUI'), { ...DEFAULT_SEARCH_LIMITS, maxLength: 4 })
    expect(cramped.kind).toBe('exhausted')
  })

  it('cannot find a theorem whose derivation needs more steps than it has', () => {
    const rushed = searchFor(miu('MUI'), { ...DEFAULT_SEARCH_LIMITS, maxDepth: 2 })
    expect(rushed.kind).toBe('exhausted')
  })
})

describe('reachableStrings', () => {
  it('lists everything derivable inside tight limits', () => {
    const reachable = reachableStrings({ maxLength: 3, maxDepth: 10, maxStrings: 100 })
    expect([...reachable.strings].sort()).toEqual(['MI', 'MII', 'MIU'])
    expect(reachable.complete).toBe(true)
  })

  it('says so when it had to stop early', () => {
    const reachable = reachableStrings({ maxLength: 40, maxDepth: 40, maxStrings: 50 })
    expect(reachable.strings.size).toBe(50)
    expect(reachable.complete).toBe(false)
  })
})
