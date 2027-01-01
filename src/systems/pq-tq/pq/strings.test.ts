import { describe, expect, it } from 'vitest'
import { analyze, formString, parsePqString, tokenize, type PqString } from './system'

const pq = (text: string) => text as PqString

describe('parsePqString', () => {
  it('accepts a string made only of p, q, and hyphens', () => {
    expect(parsePqString('--p---q-----')).toEqual({ ok: true, value: '--p---q-----' })
  })

  it('forgives whitespace and capital letters', () => {
    expect(parsePqString(' -- P - Q --- ')).toEqual({ ok: true, value: '--p-q---' })
  })

  it('treats the dashes a phone substitutes as hyphens', () => {
    expect(parsePqString('\u2013p\u2014q\u2212\u2010')).toEqual({ ok: true, value: '-p-q--' })
  })

  it('accepts strings that are not well-formed', () => {
    expect(parsePqString('qq-p')).toEqual({ ok: true, value: 'qq-p' })
  })

  it('rejects an empty string', () => {
    const result = parsePqString('  ')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe('empty')
  })

  it('points at the first symbol that does not belong', () => {
    const result = parsePqString('--p+q')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatchObject({ kind: 'illegal-symbol', symbol: '+', position: 3 })
      expect(result.error.message).toContain('"+" (symbol 4)')
    }
  })
})

describe('tokenize', () => {
  it('groups runs of hyphens', () => {
    expect(tokenize(pq('--p---q-----'))).toEqual([
      { kind: 'hyphens', count: 2 },
      { kind: 'p' },
      { kind: 'hyphens', count: 3 },
      { kind: 'q' },
      { kind: 'hyphens', count: 5 },
    ])
  })

  it('handles strings with no particular shape', () => {
    expect(tokenize(pq('pp-q'))).toEqual([
      { kind: 'p' },
      { kind: 'p' },
      { kind: 'hyphens', count: 1 },
      { kind: 'q' },
    ])
  })
})

describe('analyze', () => {
  it('reports the shape of a well-formed string', () => {
    expect(analyze(pq('--p---q-----'))).toEqual({ ok: true, value: { x: 2, y: 3, z: 5 } })
  })

  it('calls a string well-formed even when it is not a theorem', () => {
    expect(analyze(pq('--p--q-'))).toEqual({ ok: true, value: { x: 2, y: 2, z: 1 } })
  })

  it.each([
    ['---q--', 'no-operator', 'This one has none'],
    ['--p--p--q------', 'extra-operator', 'This one has 2'],
    ['--p---', 'no-q', 'This one has none'],
    ['-p-q-q-', 'extra-q', 'This one has 2'],
    ['-q-p-', 'q-before-operator', 'the q is ahead of the p'],
    ['p-q-', 'empty-group', 'nothing before the p'],
    ['-pq-', 'empty-group', 'nothing between the p and the q'],
    ['-p-q', 'empty-group', 'nothing after the q'],
  ])('explains what is wrong with %s', (string, kind, fragment) => {
    const result = analyze(pq(string))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe(kind)
      expect(result.error.message).toContain(fragment)
    }
  })
})

describe('formString', () => {
  it('builds the string for a shape', () => {
    expect(formString({ x: 1, y: 2, z: 3 })).toBe('-p--q---')
  })

  it('round-trips through analyze', () => {
    const form = { x: 4, y: 1, z: 7 }
    expect(analyze(formString(form))).toEqual({ ok: true, value: form })
  })

  it('refuses a shape with an empty group', () => {
    expect(() => formString({ x: 0, y: 1, z: 1 })).toThrow(RangeError)
  })
})
