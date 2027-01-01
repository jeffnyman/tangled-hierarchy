import { describe, expect, it } from 'vitest'
import { applicationsOf, applyRule } from './rules'
import type { MiuString } from './strings'

const miu = (text: string) => text as MiuString

describe('rule 1', () => {
  it('adds a U to a string ending in I', () => {
    expect(applyRule(miu('MI'), { rule: 1 })).toEqual({ ok: true, value: 'MIU' })
  })

  it('explains itself when the string does not end in I', () => {
    const result = applyRule(miu('MIU'), { rule: 1 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('does-not-end-in-i')
      expect(result.error.message).toContain('MIU ends in U')
    }
  })
})

describe('rule 2', () => {
  it('doubles everything after the M', () => {
    expect(applyRule(miu('MIU'), { rule: 2 })).toEqual({ ok: true, value: 'MIUIU' })
  })

  it('leaves a lone M alone', () => {
    expect(applyRule(miu('M'), { rule: 2 })).toEqual({ ok: true, value: 'M' })
  })

  it('explains itself when the string does not start with M', () => {
    const result = applyRule(miu('IU'), { rule: 2 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('does-not-start-with-m')
  })
})

describe('rule 3', () => {
  it("replaces three I's with a U at the given position", () => {
    expect(applyRule(miu('MIIII'), { rule: 3, position: 1 })).toEqual({ ok: true, value: 'MUI' })
    expect(applyRule(miu('MIIII'), { rule: 3, position: 2 })).toEqual({ ok: true, value: 'MIU' })
  })

  it("says what it found when there aren't three I's there", () => {
    const result = applyRule(miu('MIIU'), { rule: 3, position: 1 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('no-iii-here')
      expect(result.error.message).toBe(
        "Rule 3 requires three consecutive I's (III) to replace with a U. Starting at symbol 2, MIIU has IIU instead.",
      )
    }
  })

  it('rejects a position that runs off the end', () => {
    const result = applyRule(miu('MIII'), { rule: 3, position: 2 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('position-out-of-range')
  })

  it('rejects a negative or fractional position', () => {
    for (const position of [-1, 1.5]) {
      const result = applyRule(miu('MIII'), { rule: 3, position })
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error.kind).toBe('position-out-of-range')
    }
  })
})

describe('rule 4', () => {
  it("drops two U's at the given position", () => {
    expect(applyRule(miu('MUUI'), { rule: 4, position: 1 })).toEqual({ ok: true, value: 'MI' })
  })

  it("says what it found when there aren't two U's there", () => {
    const result = applyRule(miu('MUIU'), { rule: 4, position: 1 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('no-uu-here')
      expect(result.error.message).toContain('MUIU has UI instead')
    }
  })
})

describe('applicationsOf', () => {
  it('lists both moves available from the axiom', () => {
    expect(applicationsOf(miu('MI'))).toEqual([
      { rule: 1, result: 'MIU' },
      { rule: 2, result: 'MII' },
    ])
  })

  it('finds overlapping places to apply rule 3', () => {
    const results = applicationsOf(miu('MIIII')).filter((move) => move.rule === 3)
    expect(results).toEqual([
      { rule: 3, position: 1, result: 'MUI' },
      { rule: 3, position: 2, result: 'MIU' },
    ])
  })

  it('keeps different moves that land on the same string', () => {
    const results = applicationsOf(miu('MUUU')).filter((move) => move.rule === 4)
    expect(results).toEqual([
      { rule: 4, position: 1, result: 'MU' },
      { rule: 4, position: 2, result: 'MU' },
    ])
  })

  it('always offers rule 2 for a string that starts with M', () => {
    expect(applicationsOf(miu('MU'))).toEqual([{ rule: 2, result: 'MUU' }])
  })
})
