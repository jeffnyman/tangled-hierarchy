import { describe, expect, it } from 'vitest'
import { applyRule, axiom, isAxiom, undoRule } from './rules'
import type { PqString } from './strings'

const pq = (text: string) => text as PqString

describe('axiom', () => {
  it('builds xp-qx- for a given x', () => {
    expect(axiom(1)).toBe('-p-q--')
    expect(axiom(2)).toBe('--p-q---')
    expect(axiom(5)).toBe('-----p-q------')
  })

  it('needs at least one hyphen', () => {
    expect(() => axiom(0)).toThrow(RangeError)
    expect(() => axiom(1.5)).toThrow(RangeError)
  })
})

describe('isAxiom', () => {
  it('recognizes axioms', () => {
    expect(isAxiom(pq('---p-q----'))).toBe(true)
  })

  it('rejects theorems that are not axioms', () => {
    expect(isAxiom(pq('--p--q----'))).toBe(false)
  })

  it('rejects strings that only look close', () => {
    expect(isAxiom(pq('--p-q--'))).toBe(false)
    expect(isAxiom(pq('p-q-'))).toBe(false)
  })
})

describe('applyRule', () => {
  it('adds a hyphen before the q and one at the end', () => {
    expect(applyRule(pq('--p-q---'))).toEqual({ ok: true, value: '--p--q----' })
  })

  it('works on a well-formed string that is not a theorem', () => {
    expect(applyRule(pq('-p-q-'))).toEqual({ ok: true, value: '-p--q--' })
  })

  it('explains why it cannot apply to a string with the wrong shape', () => {
    const result = applyRule(pq('--p--p--q------'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('not-well-formed')
      expect(result.error.message).toBe(
        'The rule only applies to a string with the shape x p y q z. A well-formed string has exactly one p. This one has 2.',
      )
    }
  })
})

describe('undoRule', () => {
  it('is the reverse of applyRule', () => {
    expect(undoRule(pq('--p--q----'))).toEqual({ ok: true, value: '--p-q---' })
  })

  it('cannot shorten past a single hyphen in the middle', () => {
    const result = undoRule(pq('--p-q---'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('nothing-to-remove')
      expect(result.error.message).toContain('between the p and the q')
    }
  })

  it('cannot shorten past a single hyphen at the end', () => {
    const result = undoRule(pq('--p---q-'))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.message).toContain('after the q')
  })
})
