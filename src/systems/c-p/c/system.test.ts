import { describe, expect, it } from 'vitest'
import { tqSystem, type TqString } from '../../pq-tq/tq'
import {
  analyzeC,
  applyCRule,
  cString,
  decideC,
  isComposite,
  parseCString,
  readC,
  type CString,
} from './system'

const c = (text: string) => text as CString
const tq = (text: string) => text as TqString

describe('parseCString', () => {
  it('accepts a string made only of C and hyphens', () => {
    expect(parseCString('C------')).toEqual({ ok: true, value: 'C------' })
  })

  it('forgives whitespace, lowercase letters, and fancy dashes', () => {
    expect(parseCString(' c \u2013\u2014 - ')).toEqual({ ok: true, value: 'C---' })
  })

  it('explains that there is nothing to check in an empty box', () => {
    const result = parseCString('   ')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('empty')
  })

  it('names the symbol that does not belong, and where it is', () => {
    const result = parseCString('C--x-')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatchObject({ kind: 'illegal-symbol', symbol: 'X', position: 3 })
    }
  })

  it('points a tq string back at the tq-system', () => {
    const result = parseCString('--t--q----')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.message).toContain('belong to the tq-system')
  })
})

describe('analyzeC', () => {
  it('counts the hyphens after the C', () => {
    expect(analyzeC(c('C------'))).toEqual({ ok: true, value: 6 })
  })

  it.each([
    ['---', 'no-c'],
    ['C--C-', 'extra-c'],
    ['--C-', 'c-not-first'],
    ['C', 'no-hyphens'],
  ])('rejects %s as %s', (text, kind) => {
    const result = analyzeC(c(text))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(kind)
  })
})

describe('applyCRule', () => {
  it('turns a tq theorem with two or more hyphens in both groups into a C string', () => {
    expect(applyCRule(tq('--t---q------'))).toEqual({ ok: true, value: 'C------' })
  })

  it('refuses a string with a single hyphen before the t', () => {
    const result = applyCRule(tq('-t-----q-----'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatchObject({ kind: 'group-too-short', group: 'x' })
      expect(result.error.message).toContain('before the t')
    }
  })

  it('refuses a string with a single hyphen between the t and the q', () => {
    const result = applyCRule(tq('-----t-q-----'))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatchObject({ kind: 'group-too-short', group: 'y' })
  })

  it('refuses a string that is not well-formed', () => {
    const result = applyCRule(tq('--t--t--q----'))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('not-well-formed')
  })

  it('cares only about shape, so a tq non-theorem still goes through', () => {
    expect(applyCRule(tq('--t--q-----'))).toEqual({ ok: true, value: 'C-----' })
  })
})

describe('decideC', () => {
  it('finds the tq derivation behind a theorem', () => {
    expect(decideC(c('C------'))).toEqual({
      kind: 'theorem',
      z: 6,
      derivation: ['--t-q--', '--t--q----', '--t---q------'],
    })
  })

  it('moves on to the next family when the first one steps over', () => {
    expect(decideC(c('C---------'))).toEqual({
      kind: 'theorem',
      z: 9,
      derivation: ['---t-q---', '---t--q------', '---t---q---------'],
    })
  })

  it('shows where each family went past a non-theorem', () => {
    const verdict = decideC(c('C-----'))
    expect(verdict).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'no-tq-theorem',
      z: 5,
      attempts: [
        { x: 2, overshoot: '--t---q------' },
        { x: 3, overshoot: '---t--q------' },
      ],
    })
  })

  it('says no to C- and C--, which nothing is short enough to reach', () => {
    for (const text of ['C-', 'C--', 'C---']) {
      const verdict = decideC(c(text))
      expect(verdict.kind).toBe('not-a-theorem')
      if (verdict.kind === 'not-a-theorem' && verdict.reason === 'no-tq-theorem') {
        expect(verdict.attempts).toEqual([{ x: 2, overshoot: '--t--q----' }])
        expect(verdict.explanation).toContain('Even the shortest one that qualifies is already too long')
      }
    }
  })

  it('says a malformed string is not a theorem, and why', () => {
    expect(decideC(c('--C-'))).toMatchObject({
      kind: 'not-a-theorem',
      reason: 'not-well-formed',
      formError: { kind: 'c-not-first' },
    })
  })

  it('only ever builds its derivations out of real tq theorems', () => {
    for (let z = 1; z <= 60; z += 1) {
      const verdict = decideC(cString(z))
      if (verdict.kind !== 'theorem') continue

      const last = verdict.derivation.at(-1) as TqString
      expect(tqSystem.isAxiom(verdict.derivation[0] as TqString)).toBe(true)
      verdict.derivation.slice(1).forEach((string, index) => {
        expect(tqSystem.applyRule(verdict.derivation[index] as TqString)).toEqual({
          ok: true,
          value: string,
        })
      })
      expect(applyCRule(last)).toEqual({ ok: true, value: cString(z) })
    }
  })

  it('agrees with arithmetic about which numbers are composite', () => {
    for (let z = 1; z <= 200; z += 1) {
      expect(decideC(cString(z)).kind === 'theorem', `C with ${z} hyphens`).toBe(isComposite(z))
    }
  })
})

describe('readC', () => {
  it('reads a C string as a claim that a number is composite', () => {
    expect(readC(c('C------'))).toBe('6 is composite')
  })

  it('has nothing to say about a malformed string', () => {
    expect(readC(c('--C'))).toBeNull()
  })
})
